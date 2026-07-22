from flask import Flask, request, Response, jsonify
from google.cloud import texttospeech, speech

from agents import Agent, Runner
from dotenv import load_dotenv

import os
import asyncio
import time
import base64



app = Flask(__name__)

client = texttospeech.TextToSpeechClient()


def transcribe_streaming(audio_chunks) -> str:
    """Streams transcription of the given audio chunks using Google Cloud Speech-to-Text API."""
    client = speech.SpeechClient()

    # Create a generator to yield chunks of audio data
    def request_generator():
        for chunk in audio_chunks:
            yield speech.StreamingRecognizeRequest(audio_content=chunk)

    config = speech.RecognitionConfig(
        encoding=speech.RecognitionConfig.AudioEncoding.WEBM_OPUS,
        sample_rate_hertz=16000,
        language_code="en-US",
    )

    streaming_config = speech.StreamingRecognitionConfig(config=config)

    # streaming_recognize returns a generator.
    responses = client.streaming_recognize(
        config=streaming_config,
        requests=request_generator(),
    )

    # Collect the transcription from the responses
    transcription = ""
    for response in responses:
        for result in response.results:
            if result.is_final:
                transcription += result.alternatives[0].transcript
    return transcription


@app.route("/conversation", methods=["POST"])
def conversation():
    # Handles streaming audio input and returns transcription
    def audio_chunk_generator():
        while True:
            chunk = request.stream.read(4096)  # Read 4 KB chunks
            if not chunk:
                break
            yield chunk

    transcription_start_time = time.time()
    transcription = transcribe_streaming(audio_chunk_generator())
    transcription_end_time = time.time()
    print(f"Transcription time: {transcription_end_time - transcription_start_time:.2f} seconds")
    print(f"Transcription: {transcription}")

    # Pass the transcription to GPT
    agent = Agent(
        name="Assistant",
        instructions="You are efficient, concise, and insightful. Always respond in plain, unformatted text—no Markdown, no bold, no bullets, no special formatting of any kind.",
        model="gpt-4.1-nano",
    )

    gpt_start_time = time.time()
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    result = Runner.run_sync(agent, transcription)
    gpt_response = result.final_output
    gpt_end_time = time.time()
    print(f"GPT response time: {gpt_end_time - gpt_start_time:.2f} seconds")
    print(f"GPT Response: {gpt_response}")

    # Convert GPT response to speech
    """ tts_start_time = time.time()
    input_text = texttospeech.SynthesisInput(text=gpt_response)

    voice = texttospeech.VoiceSelectionParams(
        language_code="en-GB", name="en-GB-Chirp3-HD-Enceladus"
    )

    audio_config = texttospeech.AudioConfig(
        audio_encoding=texttospeech.AudioEncoding.LINEAR16,
        effects_profile_id="medium-bluetooth-speaker-class-device",
    )

    response = client.synthesize_speech(
        input=input_text, voice=voice, audio_config=audio_config
    )

    tts_end_time = time.time()
    print(f"Text-to-speech synthesis time: {tts_end_time - tts_start_time:.2f} seconds")

    # Save the synthesized speech to a file
    output_audio_path = "output.mp3"
    with open(output_audio_path, "wb") as out:
        out.write(response.audio_content)

    # Encode the MP3 file as base64
    with open(output_audio_path, "rb") as audio_file:
        mp3_base64 = base64.b64encode(audio_file.read()).decode("utf-8") """

    # Return the GPT response as JSON
    return jsonify({ "gpt_response": gpt_response })  # , "audio": mp3_base64 })


@app.route("/tts", methods=["POST"])
def tts():
    """Synthesizes speech from a stream of input text and streams audio back to the client."""
    from google.cloud import texttospeech

    client = texttospeech.TextToSpeechClient()

    # Parse the input JSON payload
    data = request.get_json()
    if not data or "text" not in data:
        return {"error": "Invalid request. 'text' field is required."}, 400

    # Split the input text into chunks (if needed)
    text_chunks = data["text"].split(". ")  # Split by sentences or another delimiter

    # Configure the voice and audio settings
    streaming_config = texttospeech.StreamingSynthesizeConfig(
        voice=texttospeech.VoiceSelectionParams(
            name="en-GB-Chirp3-HD-Enceladus",
            language_code="en-GB",
        ),
        streaming_audio_config=texttospeech.StreamingAudioConfig(
            audio_encoding=texttospeech.AudioEncoding.OGG_OPUS,
            speaking_rate=1.0,  # Adjust speaking rate if needed
        ),
    )

    # The first request must contain the config
    config_request = texttospeech.StreamingSynthesizeRequest(
        streaming_config=streaming_config
    )

    # Request generator
    def request_generator():
        yield config_request
        for chunk in text_chunks:
            yield texttospeech.StreamingSynthesizeRequest(
                input=texttospeech.StreamingSynthesisInput(text=chunk)
            )

    # Stream audio responses
    def generate_audio_stream():
        streaming_responses = client.streaming_synthesize(request_generator())
        for response in streaming_responses:
            if response.audio_content:
                yield response.audio_content  # Send audio content as chunks

    # Return a streaming response
    return Response(
        generate_audio_stream(),
        content_type="audio/ogg",  
    )


if __name__ == "__main__":
    app.run(debug=True, ssl_context=("cert.pem", "key.pem"))