import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer, type WebSocket } from "ws";
import { parseClientMessage, type ServerMessage } from "./src/lib/messages";
import { chunkReply, mockReply } from "./src/lib/mock-agent";
import { realReply } from "./src/lib/real-agent";
import { simulatedLatency } from "./src/lib/latency";

const port = Number(process.env.PORT ?? 3000);
const dev = process.env.NODE_ENV !== "production";
const mode = process.env.OPENAI_API_KEY ? "real" : "mock";
const app = next({ dev });
const handle = app.getRequestHandler();

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One user turn: echo it, optionally call a tool, stream the reply, report latency. */
async function handleTurn(ws: WebSocket, text: string, clientSentAt: number, turns: number) {
  const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const started = Date.now();
  send(ws, { type: "transcript", entry: { id: `user-${turnId}`, role: "user", text, at: started } });

  try {
    const { toolCall, reply } =
      mode === "real" ? await realReply(text) : await mockReply(text);

    if (toolCall) {
      send(ws, {
        type: "tool_call",
        tool: { id: `tool-${turnId}`, name: toolCall.name, args: toolCall.args, result: toolCall.result, at: Date.now(), durationMs: toolCall.durationMs },
      });
    }

    // Stream the reply in chunks so the transcript grows live.
    const agentId = `agent-${turnId}`;
    send(ws, { type: "transcript", entry: { id: agentId, role: "agent", text: "", at: Date.now(), streaming: true } });
    const firstTokenAt = Date.now();
    const { ttftMs, totalMs } =
      mode === "real"
        ? { ttftMs: firstTokenAt - clientSentAt, totalMs: 0 }
        : simulatedLatency();
    // In mock mode the "first token" is simulated; report it immediately.
    if (mode === "mock") {
      send(ws, { type: "latency", timeToFirstTokenMs: Math.round(ttftMs), roundTripMs: null, lastToolMs: toolCall?.durationMs ?? null, turns });
    }
    const chunks = chunkReply(reply);
    const perChunk = chunks.length ? Math.max(30, totalMs / chunks.length || 60) : 0;
    for (const chunk of chunks) {
      send(ws, { type: "transcript", entry: { id: agentId, role: "agent", text: chunk, at: Date.now(), streaming: true } });
      await sleep(mode === "mock" ? perChunk : 40);
    }
    send(ws, { type: "transcript", entry: { id: agentId, role: "agent", text: "", at: Date.now(), streaming: false } });
    const doneAt = Date.now();
    send(ws, {
      type: "latency",
      timeToFirstTokenMs: mode === "real" ? Math.max(0, firstTokenAt - clientSentAt) : Math.round(ttftMs),
      roundTripMs: mode === "real" ? Math.max(0, doneAt - clientSentAt) : Math.round(totalMs),
      lastToolMs: toolCall?.durationMs ?? null,
      turns,
    });
  } catch (err) {
    send(ws, { type: "error", message: err instanceof Error ? err.message : "Agent failed." });
    send(ws, { type: "transcript", entry: { id: `agent-${turnId}`, role: "agent", text: "", at: Date.now(), streaming: false } });
  }
}

await app.prepare();
const server = createServer((req, res) => {
  const parsed = parse(req.url ?? "/", true);
  void handle(req, res, parsed);
});

const wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  if (parse(req.url ?? "").pathname !== "/api/voice") {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

wss.on("connection", (ws) => {
  let turns = 0;
  send(ws, { type: "hello", mode });
  ws.on("message", (data) => {
    const parsed = parseClientMessage(data.toString());
    if (!parsed.ok) {
      send(ws, { type: "error", message: parsed.error });
      return;
    }
    if (parsed.message.type === "text") {
      turns += 1;
      void handleTurn(ws, parsed.message.text, parsed.message.clientSentAt, turns);
    } else {
      // Audio chunk (MediaRecorder): no speech-to-text in demo mode, so the
      // client shows a hint. With a realtime STT provider wired in (see
      // README), transcribe here and call handleTurn with the transcript.
      send(ws, {
        type: "error",
        message:
          "Audio received, but demo mode has no speech-to-text. Type in the text box instead, or wire a realtime STT provider (see README).",
      });
    }
  });
});

server.listen(port, () => {
  console.log(`> realtime-voice-agent ready on http://localhost:${port} (mode: ${mode})`);
  if (mode === "mock") console.log("> Demo mode: no API key needed. Set OPENAI_API_KEY for the real agent.");
});
