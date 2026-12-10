Talk to an AI agent out loud and see the transcript, tools, and latency update live.

`realtime-voice-agent` is a one-week-sized Next.js (App Router) app: a browser voice UI
captures your mic with Web Audio / MediaRecorder, streams audio or text over a WebSocket
to a Node server, and shows the live transcript (you + agent), every tool call the agent
makes, and latency — time-to-first-token and round-trip — updating as each turn streams in.

> **Demo mode:** with no API key set, the app runs fully offline on a mock agent:
> scripted, context-aware replies, real tool calls (clock + demo weather), streamed
> transcript, and simulated latency. Nothing to sign up for, nothing to pay for.

## How it works / architecture

```
Browser (app/page.tsx)                    Node server (server.ts)
  Mic → MediaRecorder / Web Audio           Next.js App Router (HTTP)
    │  audio chunks (base64 JSON)           + WebSocketServer on /api/voice
    │  or text from the fallback box         │
    └──────── WebSocket ────────────────────►│
        transcript / tool_call / latency     │  mock agent (no key) or
        frames stream back ◄─────────────────┤  real agent via Vercel AI SDK
                                              │  tools: get_time, get_weather
                                              └─ src/lib/tools.ts (demo weather data)
```

- `app/page.tsx` — client UI: mic capture + level meter, text fallback, transcript
  panel (reducer in `src/lib/transcript.ts`), tool-call panel, live latency panel,
  reconnecting WebSocket client.
- `server.ts` — custom Next server + `ws` WebSocket server. One user turn: echo the
  user text, run a tool if asked, stream the agent reply in chunks, report latency.
- `src/lib/mock-agent.ts` — scripted, context-aware mock agent (greetings, time,
  weather, latency questions, echo fallback).
- `src/lib/real-agent.ts` — real agent via the Vercel AI SDK (`ai` + `@ai-sdk/openai`,
  `generateText` + the same two tools). Used only when `OPENAI_API_KEY` is set.
- `src/lib/messages.ts` — Zod-validated WebSocket protocol (client ↔ server frames).
- `src/lib/latency.ts` — TTFT / round-trip math, formatting, simulated mock latency.
- `src/lib/tools.ts` — `get_time` (real server clock) and `get_weather` (local demo data).

## Setup

```bash
npm install
cp .env.example .env.local   # optional — demo mode needs no keys at all
```

Environment variables (see `.env.example`):

| Variable | Required? | What it does |
| --- | --- | --- |
| `PORT` | No (default `3000`) | Port the server listens on |
| `OPENAI_API_KEY` | No | Enables the real LLM agent; without it, mock mode runs |
| `OPENAI_MODEL` | No (default `gpt-4o-mini`) | Model for real mode |
| `REALTIME_API_URL` / `REALTIME_API_KEY` | No | Placeholder for a realtime voice provider (see below) |

## How to run it

```bash
npm run dev     # dev server at http://localhost:3000 (demo mode, no key needed)
npm run build && npm start   # production build + server
npm test        # vitest: transcript reducer, latency math, WS messages, mock agent
npm run smoke   # with the prod server running: fetches / + one mock WS text turn
```

Demo mode: open http://localhost:3000, type “What's the weather in Istanbul?” (or
press the mic and talk) and watch the transcript stream in, the `get_weather` tool
call appear, and the latency numbers update. No key, no network calls.

Text fallback: the input box under the transcript sends over the same WebSocket to
the same agent — the full experience works with no microphone at all.

## Browser mic permissions

Browsers only allow microphone access on `localhost` or HTTPS, and only after you
grant permission in the prompt. If you deny it (or you're on plain HTTP), the app
shows a clear error and the text box keeps working. Chrome/Edge/Firefox all support
`MediaRecorder`; Safari supports it from 14.1+.

## Real voice-to-voice

Real voice-to-voice needs an API key and a realtime provider — this repo does not
bundle one, and demo mode deliberately has no speech-to-text (audio chunks get a
clear server message saying so). To wire it in:

1. **Text agent (done, just add a key):** set `OPENAI_API_KEY` in `.env.local` —
   `src/lib/real-agent.ts` then answers via the Vercel AI SDK.
2. **Speech-to-text:** in `server.ts`, transcribe incoming `audio` frames with a
   provider (e.g. OpenAI Whisper / Realtime API, Deepgram, AssemblyAI), then call
   the same turn handler with the transcript.
3. **Full realtime voice:** point the WebSocket at a realtime endpoint such as the
   OpenAI Realtime API (`wss://api.openai.com/v1/realtime`, model `gpt-4o-realtime-preview`)
   — either proxy it through `server.ts` or connect the browser directly with an
   ephemeral key minted server-side (never ship a long-lived key to the browser).
   Set `REALTIME_API_URL` / `REALTIME_API_KEY` in `.env.local` when you add this.

## Demo note

The demo is the mock agent: it echoes and riffs on your words, answers greetings,
tells the time from the server clock, and gives weather from local demo data for
Istanbul, London, Tehran, Berlin, Dubai and New York. Latency in demo mode is
simulated (180–500 ms TTFT) so the panel behaves like the real thing. It is a
working product demo, not a recording of one — run it with `npm run dev`.
