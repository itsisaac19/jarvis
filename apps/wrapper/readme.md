# Jarvis Wrapper React

Jarvis Wrapper React is a desktop assistant inspired by J.A.R.V.I.S. from Iron Man.

It is built as an Electron app with a React + TypeScript front‑end and a [Python backend](https://github.com/itsisaac19/jarvis-server).

The two processes communicate over WebSockets to deliver real‑time voice interaction, LLM responses, and high‑quality streaming text‑to‑speech.

The goal of the project is to provide a **local, voice‑first AI assistant** that feels responsive, conversational, and a bit cinematic, while still being hackable and developer‑friendly.

---

## Table of Contents

- [Core Capabilities](#core-capabilities)
- [Architecture Overview](#architecture-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [How It Works (High Level Flow)](#how-it-works-high-level-flow)
- [Known Limitations / Roadmap](#known-limitations--roadmap)
- [License](#license)

---

## Core Capabilities

**Hands‑free wake word**

- Uses [Porcupine](https://github.com/Picovoice/porcupine-react) for always‑on wake word detection (“Jarvis”).
- Runs via `@picovoice/porcupine-react` and `@picovoice/web-voice-processor` in the Electron renderer.
- Designed to keep CPU usage low and resist false positives.

**Realtime transcription**

- Continuously streams audio to a Python backend which uses **Google Speech‑to‑Text** for transcription.
- Low‑latency partial results allow the UI to update in near real‑time while the user speaks.
- Final transcripts are fed directly into the LLM pipeline.

**Conversational AI (GPT‑5 Nano)**

- Integrates with [GPT‑5 Nano](https://platform.openai.com/docs/models/gpt-5-nano) for dialogue that mimics J.A.R.V.I.S.:
  - Context‑aware responses
  - System prompts tuned toward an efficient, concise, but slightly “personality‑driven” assistant
- Electron front‑end manages session state / history, while the backend handles API calls and streaming responses.

**Voice cloning & streaming TTS**

- Uses [XttsV2](https://github.com/coqui-ai/TTS) to:
  - Clone a Jarvis‑style voice from reference audio
  - Generate **streaming** TTS audio so the assistant starts talking before the full response is finished
- Audio playback in the renderer is handled by `howler` for simple and reliable audio control.

**Ambient information / weather**

- Integrates with [Open‑Meteo](https://open-meteo.com/) for weather data.
- Designed so that additional data sources (calendar, email, news) can be added in the same pattern.
- Includes `google-news-scraper` for potential news briefings.

**Keyboard controls & power‑user UX**

- Uses `react-hotkeys-hook` and `@floating-ui/react` / Radix UI primitives to build keyboard‑driven, layered UI over Electron.
- Designed for quick toggling of listening, muting TTS, and opening debug / developer panels.

---

## Architecture Overview

At a high level, the system is composed of three main pieces:

1. **Electron Main Process (TypeScript)**
   - Application lifecycle (launch, quit, auto‑updates where configured)
   - Window creation and configuration
   - Main/renderer IPC bridges and integration with the Python backend
   - Uses Webpack (via `@electron-forge/plugin-webpack`) for bundling.

2. **React Renderer (TypeScript + JSX)**
   - The actual UI/UX for Jarvis:
     - Wake‑word status
     - Live transcription view
     - Chat / conversation panel
     - Settings, debugging, and developer tools
   - Built with React 19, `zustand` for state, `gsap`/`animejs` for motion, and Radix UI primitives.

3. **Python Backend (not in this repo snippet)**
   - WebSocket server for:
     - Audio ingestion from Electron
     - Streaming transcription via Google Speech‑to‑Text
     - LLM calls to GPT‑5 Nano
     - Streaming TTS with XttsV2
   - Exposes a structured API that the Electron client can consume in real time.

The Electron app and Python backend communicate via JSON messages over WebSockets so that both sides can be developed and deployed independently.

---

## Tech Stack

**Frontend / Desktop**

- [Electron 37](https://www.electronjs.org/) + [electron-forge](https://github.com/electron/forge)
- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- State management: [zustand](https://github.com/pmndrs/zustand)
- Layout & UI:
  - [Radix UI](https://www.radix-ui.com/) (`@radix-ui/react-popover`, `@radix-ui/react-dropdown-menu`)
  - [@floating-ui/react](https://floating-ui.com/)
- Animation:
  - [GSAP](https://greensock.com/gsap/) (`gsap`, `@gsap/react`)
  - [anime.js](https://animejs.com/)
- Audio:
  - [howler.js](https://github.com/goldfire/howler.js) for audio playback
  - `@picovoice/porcupine-react`, `@picovoice/web-voice-processor` for wake word detection

**Backend / Services**

- Google Speech‑to‑Text (via `googleapis`)
- OpenAI GPT‑5 Nano (via OpenAI API)
- XttsV2 TTS engine (Python / Coqui TTS)
- Open‑Meteo weather API
- Google News Scraper for news (optional integrations)

**Tooling**

- Webpack for bundling (`webpack-cli`, `ts-loader`, asset loaders)
- ESLint + TypeScript ESLint plugins for linting
- Electron Forge makers for packaging (Squirrel, ZIP, DEB, RPM)

---

## Project Structure

The exact structure may differ, but at a high level:

```text
jarvis-wrapper-react/
├─ src/
│  ├─ main/           # Electron main-process code (entry: index.ts)
│  ├─ renderer/       # React application
│  │  ├─ components/  # UI components, controls, widgets
│  │  ├─ hooks/       # Custom React hooks (wake word, hotkeys, etc.)
│  │  ├─ store/       # zustand stores (app state, session, settings)
│  │  ├─ styles/      # SCSS / CSS
│  │  └─ utils/       # Helpers, WebSocket client, etc.
│  └─ ...             # Additional shared modules
├─ public/            # Static assets
├─ snapshots/         # UI snapshots / screenshots of the app
├─ webpack.main.config.ts
├─ webpack.rules.ts
├─ package.json
├─ tsconfig.json
└─ readme.md
```

> The **Python backend** lives in a [separate repository.](https://github.com/itsisaac19/jarvis-server)

---

## How It Works (High Level Flow)

1. **Wake Word**
   - `porcupine-react` listens on the microphone locally.
   - When it detects “Jarvis”, it signals the UI and starts capturing a request.

2. **Audio Capture & Transcription**
   - The renderer starts streaming microphone audio to the backend via WebSockets.
   - The backend forwards the stream to Google Speech‑to‑Text and sends partial + final transcripts back.

3. **LLM Response**
   - When the user stops speaking, final text is passed to GPT‑5 Nano with conversation context.
   - The backend streams the LLM’s tokens back to the Electron app.

4. **Rendering & Voice**
   - The React UI shows the response text as it arrives.
   - In parallel, the backend feeds the text through XttsV2, and the resulting audio chunks are streamed back.
   - The renderer plays audio using `howler`, giving a seamless, responsive JARVIS‑like experience.

5. **Additional Data**
   - During or after a response, the system can fetch weather, news, or other data and integrate it into the reply.

---

## Known Limitations / Roadmap

Some known / likely areas for improvement:

- **Latency tuning**  
  Further tuning around:
  - Speech‑to‑Text streaming settings
  - LLM streaming / chunk sizes
  - TTS buffer sizes

- **Resource usage**  
  Continuous wake word detection and TTS can be demanding. Future work could include:
  - Smarter sleep / idle modes
  - Hardware acceleration where available

- **UI & theming**  
  More customization options:
  - Themes (light/dark, “Stark Industries” style, etc.)
  - Layout presets for small vs. large screens

- **Plugin system**  
  A formal plugin API for adding new “skills” (calendar, home automation, etc.) without modifying core code.

---

## Current Snapshot

The `snapshots/` directory contains UI screenshots over time.  
The latest captured snapshot:

![Jarvis Wrapper React Snapshot](./snapshots/snapshot-10-3-2025.png "Latest Snapshot")

---

## License

This project is licensed under the [MIT License](LICENSE).