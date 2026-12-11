# realtime-voice-agent

Talk to an AI agent out loud and watch the transcript, the tool calls, and the latency update live. The browser captures your mic with Web Audio / MediaRecorder, streams audio or text over a WebSocket to a Node server, and you see the whole turn play out: what you said, what the agent said back, every tool it called, and how long each bit took.

![How it works](docs/architecture.svg)

## Demo mode (no API key needed)

With no key set, the app runs fully offline on a mock agent: scripted, context-aware replies, real tool calls (the clock is the real server clock; the weather comes from local demo data), a streamed transcript, and simulated latency. Nothing to sign up for, nothing to pay for.

Open http://localhost:3000, type "What's the weather in Istanbul?" (or press the mic and talk) and watch the transcript stream in, the `get_weather` tool call appear, and the latency numbers update. The demo weather covers Istanbul, London, Tehran, Berlin, Dubai, and New York.

No mic? No problem — the text box under the transcript sends over the same WebSocket to the same agent, so the full experience works with no microphone at all.

## Run it

```bash
npm install
cp .env.example .env.local   # optional — demo mode needs no keys at all
npm run dev                  # http://localhost:3000
npm test                     # 17/17 passing — transcript reducer, latency math, WS messages, mock agent
npm run smoke                # with the prod server running: fetches / + one mock WS text turn
```

| Variable | Required? | What it does |
| --- | --- | --- |
| `OPENAI_API_KEY` | No | Enables the real LLM agent; without it, mock mode runs |
| `OPENAI_MODEL` | No (default `gpt-4o-mini`) | Model for real mode |
| `PORT` | No (default `3000`) | Port the server listens on |

## Mic permissions

Browsers only allow microphone access on `localhost` or HTTPS, and only after you grant permission in the prompt. If you deny it (or you're on plain HTTP), the app shows a clear error and the text box keeps working. Chrome/Edge/Firefox all support `MediaRecorder`; Safari supports it from 14.1+.

## The honest part: real voice-to-voice isn't here yet

This is the bit I don't want to oversell. The app is called realtime-voice-agent, but real voice-to-voice needs a realtime provider, and this repo doesn't bundle one. In demo mode there's deliberately no speech-to-text — audio chunks get a clear server message saying so. What *is* real today: the WebSocket plumbing, the transcript, the tool calls, the latency panels, and the text agent (just add an `OPENAI_API_KEY` and `src/lib/real-agent.ts` answers via the Vercel AI SDK).

To wire the rest in:

1. **Speech-to-text** — in `server.ts`, transcribe incoming `audio` frames with a provider (e.g. OpenAI Whisper / Realtime API, Deepgram, AssemblyAI), then call the same turn handler with the transcript.
2. **Full realtime voice** — point the WebSocket at a realtime endpoint such as the OpenAI Realtime API (`wss://api.openai.com/v1/realtime`, model `gpt-4o-realtime-preview`), either proxied through `server.ts` or connected from the browser with an ephemeral key minted server-side. Never ship a long-lived key to the browser. `REALTIME_API_URL` / `REALTIME_API_KEY` are reserved in `.env.local` for exactly this.
