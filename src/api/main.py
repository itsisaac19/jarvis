import asyncio
import os
import json

from quart import Quart, websocket, jsonify, request, Response
from quart_cors import cors
from dotenv import load_dotenv
from google.cloud import speech
from openai import OpenAI

app = Quart(__name__)
app = cors(app, allow_origin="http://localhost:3000")

load_dotenv()  # Load variables from .env file
openai_api_key = os.getenv("OPENAI_API_KEY")

client = OpenAI(api_key=openai_api_key)

@app.websocket('/ws/audio')
async def audio_transcription():
    await websocket.accept()
    print("Audio WebSocket opened")

    queue = asyncio.Queue()

    async def generator():
        # Send the config as the first request
        yield speech.StreamingRecognizeRequest(streaming_config=streaming_config)

        # yield audio chunks from queue to Google API
        while True:
            chunk = await queue.get()
            if chunk is None:
                print("Generator received end signal.")
                break
            yield speech.StreamingRecognizeRequest(audio_content=chunk)

    # Read first audio chunk to start
    first_data = await websocket.receive()
    if not isinstance(first_data, bytes) or len(first_data) == 0:
        await websocket.send("No audio received.")
        print("No audio — closing.")
        return

    print(f"Received first chunk: {len(first_data)} bytes")
    await queue.put(first_data)

    # Start Google Cloud Async Client
    client = speech.SpeechAsyncClient()

    config = speech.RecognitionConfig(
        encoding=speech.RecognitionConfig.AudioEncoding.WEBM_OPUS,
        sample_rate_hertz=16000,
        language_code="en-US",
    )
    streaming_config = speech.StreamingRecognitionConfig(
        config=config,
        interim_results=True,
        single_utterance=False
    )

    # Start streaming recognition in background
    async def transcribe():
        try:
            responses = await client.streaming_recognize(
                requests=generator()
            )

            async for response in responses:
                for result in response.results:
                    # Send interim results (partial transcriptions)
                    if result.is_final or result.stability > 0.5:
                        transcript = result.alternatives[0].transcript
                        if result.is_final:
                            # Send the final transcript with a flag
                            print("Final Transcript:", transcript)
                            await websocket.send(json.dumps({
                                "transcript": transcript,
                                "is_final": True
                            }))
                        else:
                            # Send interim results
                            print("Interim Transcript:", transcript)
                            await websocket.send(json.dumps({
                                "transcript": transcript,
                                "is_final": False
                            }))
        except Exception as e:
            print("Error during transcription:", e)
            await websocket.send(f"Error: {e}")

    transcriber = asyncio.create_task(transcribe())

    # Receive additional audio and push to queue
    try:
        while True:
            data = await websocket.receive()
            if isinstance(data, str):
                # Handle control messages (e.g., stop signal)
                message = json.loads(data)
                if message.get("action") == "stop":
                    print("Stop signal received. Closing transcription.")
                    break
            else:
                # Handle audio data
                await queue.put(data)
    except Exception as e:
        print("WebSocket receive error:", e)
    finally:
        print("Closing WebSocket")
        await queue.put(None)  # Signal generator to stop
        await transcriber
        await websocket.close(code=1000)  # Normal Closure


        
@app.websocket('/ws/transcript')
async def model_response():
    await websocket.accept()
    print("Transcript WebSocket opened")

    data = await websocket.receive()
    if not isinstance(data, str):
        await websocket.send("No transcript received.")
        print("No transcript — closing.")
        return
    

    message_data = json.loads(data)
    print(f"Received data: {message_data}")
    
    # Pass the transcription to GPT
    stream = client.responses.create(
        prompt={
            "id": "pmpt_6881c7ebc9508193aef2b709a6616d58095a5ea3254567a5",
            "version": "6"
        },
        input=message_data,
        stream=True,
    )

    for responseEvent in stream:
        if responseEvent.type == "response.output_text.delta":
            # Extract the text from the first choice
            text = responseEvent.delta
            if text:
                print("GPT response:", text)
                await websocket.send(json.dumps({
                    "text": text,
                    "is_final": False
                }))
            else:
                print("No text in GPT response.")
        elif responseEvent.type == "response.output_text.done":
            # Final response from GPT
            final_text = responseEvent.text
            print("Final GPT response:", final_text)
            await websocket.send(json.dumps({
                "text": final_text,
                "is_final": True
            }))

    print("Closing WebSocket")
    await websocket.close(code=1000)  # Normal Closure


from TTS.tts.configs.xtts_config import XttsConfig
from TTS.tts.models.xtts import Xtts
from TTS.utils.generic_utils import get_user_data_dir
from TTS.utils.manage import ModelManager

import torch
import os
import io
from scipy.io import wavfile
import numpy as np


# Global model instance
jarvis_model = None

# Load the model once when server starts
def load_model():
    global jarvis_model

    
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model_name = "tts_models/multilingual/multi-dataset/xtts_v2"
    ModelManager().download_model(model_name)
    model_path = os.path.join(
        get_user_data_dir("tts"), model_name.replace("/", "--")
    )
    
    config = XttsConfig()
    config.load_json(os.path.join(model_path, "config.json"))

    model = Xtts.init_from_config(config)
    model.load_checkpoint(config, checkpoint_dir=model_path, eval=True)
    model = model.to(device)

    reference_wav_path = "C:/Users/isaac/Master/VS Code/jarvis-server/reference_wav/caged_intro_2.wav"

    # Get conditioning latents directly from the model's method
    # This ensures we get the correct format expected by inference_stream
    gpt_cond_latent, speaker_embedding = model.get_conditioning_latents(reference_wav_path, load_sr=22050)
    
    # Print shapes for debugging
    print(f"gpt_cond_latent shape: {gpt_cond_latent.shape}")
    print(f"speaker_embedding shape: {speaker_embedding.shape}")
    
    # Move tensors to the correct device
    gpt_cond_latent = gpt_cond_latent.to(device)
    speaker_embedding = speaker_embedding.to(device)


    # --- Optimization 2: Apply torch.compile (PyTorch 2.0+ only) ---
    try:
        compiled_model = torch.compile(model)
        print("✅ Applied torch.compile()")
        model = compiled_model
    except Exception as e:
        print(f"⚠️ torch.compile failed: {e}")

    jarvis_model = {
        'model': model,
        'device': device,
        'gpt_cond_latent': gpt_cond_latent,
        'speaker_embedding': speaker_embedding,
    }
    
    print(f"JARVIS model loaded on {jarvis_model['device']}")

@app.before_serving
async def startup():
    """Load the model before the server starts handling requests."""
    load_model()

def wav_postprocess(wav):
        """Post process the output waveform"""
        if isinstance(wav, list):
            wav = torch.cat(wav, dim=0)
        wav = wav.clone().detach().cpu().numpy()
        wav = np.clip(wav, -1, 1)
        wav = (wav * 32767).astype(np.int16)
        return wav

@app.route('/generate', methods=['POST'])
async def generate_speech():
    """Generate speech from text"""
    try:
        data = await request.get_json()
        print("Received data:", data)
        
        text = data.get('text', '')

        if not text:
            return jsonify({'error': 'No text provided'}), 400
        
        model: Xtts = jarvis_model['model']
        chunk_size = 20 # Ensure chunk_size is an integer
        language = "en"  # Assuming English for this example

        
        async def audio_stream():
            streamer = model.inference_stream(
                text,
                language,
                gpt_cond_latent=jarvis_model['gpt_cond_latent'],
                speaker_embedding=jarvis_model['speaker_embedding'],
                stream_chunk_size=chunk_size,
                enable_text_splitting=True,
                temperature=0.2,
                overlap_wav_len=512,
                length_penalty=2.0
            )

            for chunk in streamer:
                processed_chunk = wav_postprocess(chunk)
                yield processed_chunk.tobytes()

        
        return Response(audio_stream(), content_type='audio/x-wav')
    
    except Exception as e:
        print(f"Error in generate_speech: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500