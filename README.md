# Jarvis

Local, voice-first AI desktop assistant inspired by J.A.R.V.I.S.

This monorepo contains the Electron + React UI and the Python WebSocket backend. The two apps talk over WebSockets for realtime transcription, LLM responses, and streaming TTS.

## Structure

```text
jarvis/
├─ apps/
│  ├─ wrapper/   # Electron + React + TypeScript desktop UI
│  └─ server/    # Python (Quart/Hypercorn) WebSocket backend
└─ README.md
```

## Quick start

### Server

```bash
cd apps/server
poetry install
poetry run python app.py
```

### Desktop UI

```bash
cd apps/wrapper
npm install
npm start
```

## Docs

- [Desktop app (`apps/wrapper`)](./apps/wrapper/readme.md)
- [Backend (`apps/server`)](./apps/server/README.md)

## License

MIT
