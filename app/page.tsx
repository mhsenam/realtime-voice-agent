"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { formatMs } from "@/lib/latency";
import type { ServerMessage } from "@/lib/messages";
import { transcriptReducer, type TranscriptAction } from "@/lib/transcript";
import type { AgentMode, LatencyStats, ToolCall } from "@/lib/types";

type ConnState = "connecting" | "connected" | "disconnected";

export default function Home() {
  const [conn, setConn] = useState<ConnState>("connecting");
  const [mode, setMode] = useState<AgentMode>("mock");
  const [transcript, dispatch] = useReducer(transcriptReducer, []);
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  const [tools, setTools] = useState<ToolCall[]>([]);
  const [latency, setLatency] = useState<LatencyStats>({ timeToFirstTokenMs: null, roundTripMs: null, lastToolMs: null, turns: 0 });
  const [error, setError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [input, setInput] = useState("");
  const [level, setLevel] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectDelay = useRef(1000);

  const applyServerMessage = useCallback((msg: ServerMessage) => {
    switch (msg.type) {
      case "hello":
        setMode(msg.mode);
        break;
      case "transcript": {
        const e = msg.entry;
        if (e.streaming === false) {
          dispatchRef.current({ type: "finish", id: e.id } as TranscriptAction);
        } else if (e.text === "" && e.streaming) {
          dispatchRef.current({ type: "add", entry: { ...e, streaming: true } } as TranscriptAction);
          setThinking(true);
        } else {
          dispatchRef.current({ type: "append", id: e.id, text: e.text } as TranscriptAction);
        }
        break;
      }
      case "tool_call":
        setTools((prev) => [msg.tool, ...prev].slice(0, 10));
        break;
      case "latency":
        setLatency(msg);
        setThinking(false);
        break;
      case "error":
        setError(msg.message);
        setThinking(false);
        break;
    }
  }, []);

  const connect = useCallback(() => {
    if (typeof window === "undefined") return;
    setConn("connecting");
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${window.location.host}/api/voice`);
    wsRef.current = ws;
    ws.onopen = () => {
      setConn("connected");
      setError(null);
      reconnectDelay.current = 1000;
    };
    ws.onmessage = (ev) => {
      try {
        applyServerMessage(JSON.parse(ev.data) as ServerMessage);
      } catch {
        setError("Received an unreadable message from the server.");
      }
    };
    ws.onclose = () => {
      setConn("disconnected");
      setThinking(false);
      // Auto-reconnect with backoff (max 10s) until the server is back.
      reconnectTimer.current = setTimeout(connect, reconnectDelay.current);
      reconnectDelay.current = Math.min(reconnectDelay.current * 2, 10000);
    };
    ws.onerror = () => ws.close();
  }, [applyServerMessage]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      void audioCtxRef.current?.close();
    };
  }, [connect]);

  const sendText = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed || wsRef.current?.readyState !== WebSocket.OPEN) return;
    setError(null);
    setThinking(true);
    wsRef.current.send(JSON.stringify({ type: "text", text: trimmed, clientSentAt: Date.now() }));
    setInput("");
  }, []);

  const startRecording = useCallback(async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      // Web Audio: live mic level meter.
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!mediaRef.current || mediaRef.current.state !== "recording") return;
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        setLevel(peak);
        requestAnimationFrame(tick);
      };
      const recorder = new MediaRecorder(stream);
      mediaRef.current = recorder;
      recorder.ondataavailable = async (ev) => {
        if (ev.data.size === 0 || wsRef.current?.readyState !== WebSocket.OPEN) return;
        const buf = await ev.data.arrayBuffer();
        const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
        wsRef.current.send(JSON.stringify({ type: "audio", mimeType: ev.data.type || "audio/webm", dataBase64: b64, clientSentAt: Date.now() }));
      };
      recorder.start(500);
      setRecording(true);
      tick();
    } catch (err) {
      setMicError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone access was denied. Allow mic access in the browser address bar, or use the text box below instead."
          : "Could not access the microphone. Use the text box below instead.",
      );
    }
  }, []);

  const stopRecording = useCallback(() => {
    mediaRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setRecording(false);
    setLevel(0);
  }, []);

  return (
    <main>
      <h1>Realtime Voice Agent</h1>
      <p className="sub">
        Talk to an AI agent out loud and see the transcript, tools, and latency update live.{" "}
        {mode === "mock" ? "Running in demo (mock) mode — no API key needed." : "Running with the real LLM agent."}
      </p>

      <div className="grid">
        <section className="card">
          <h2>Conversation</h2>
          <span className={`status ${conn === "connected" ? "connected" : "disconnected"}`}>
            {conn === "connected" ? "● Connected" : conn === "connecting" ? "○ Connecting…" : "○ Disconnected — reconnecting…"}
          </span>
          {recording && <span className="status recording"> ● Recording — mic level {Math.round(level * 100)}%</span>}

          <div className="transcript" aria-live="polite">
            {transcript.length === 0 && !thinking && (
              <div className="empty">
                No transcript yet. Press the mic and talk, or type a message below.
                <br />Try: “What&apos;s the time?” or “What&apos;s the weather in Istanbul?”
              </div>
            )}
            {transcript.map((e) => (
              <div key={e.id} className={`bubble ${e.role}`}>
                <span className="who">{e.role === "user" ? "You" : "Agent"}{e.streaming ? " · typing…" : ""}</span>
                {e.text}
              </div>
            ))}
            {thinking && transcript[transcript.length - 1]?.streaming !== true && (
              <div className="thinking">Agent is thinking…</div>
            )}
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            {recording ? (
              <button className="danger" onClick={stopRecording}>■ Stop recording</button>
            ) : (
              <button onClick={startRecording} disabled={conn !== "connected"}>🎙 Start talking</button>
            )}
            <button className="secondary" onClick={() => dispatch({ type: "clear" })}>Clear transcript</button>
          </div>
          {micError && <div className="error">{micError}</div>}
          {error && <div className="error">{error}</div>}

          <form className="textbox" onSubmit={(e) => { e.preventDefault(); sendText(input); }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message instead of speaking…"
              aria-label="Type a message"
              disabled={conn !== "connected"}
            />
            <button type="submit" disabled={conn !== "connected" || !input.trim()}>Send</button>
          </form>
          <p className="hint">
            Mic note: browsers only allow microphone access on localhost or HTTPS, and only after
            you grant permission. If mic access is denied, the text box above works exactly the same
            way — it goes over the same WebSocket to the same agent.
          </p>
        </section>

        <div>
          <section className="card" style={{ marginBottom: 16 }}>
            <h2>Latency — live</h2>
            <div className="stat-grid">
              <div>
                <div className="meter-label">Time to first token</div>
                <div className="meter">{formatMs(latency.timeToFirstTokenMs)}</div>
              </div>
              <div>
                <div className="meter-label">Round-trip</div>
                <div className="meter">{formatMs(latency.roundTripMs)}</div>
              </div>
              <div>
                <div className="meter-label">Last tool call</div>
                <div className="meter">{formatMs(latency.lastToolMs)}</div>
              </div>
              <div>
                <div className="meter-label">Turns</div>
                <div className="meter">{latency.turns}</div>
              </div>
            </div>
            <p className="hint">In demo mode these numbers are simulated; in real mode they are measured from the live stream.</p>
          </section>

          <section className="card">
            <h2>Tool calls</h2>
            {tools.length === 0 && <div className="empty" style={{ padding: 20 }}>No tool calls yet. Ask for the time or the weather.</div>}
            {tools.map((t) => (
              <div key={t.id} className="tool">
                <code>{t.name}</code> ({t.durationMs} ms)
                <div>Args: <code>{JSON.stringify(t.args)}</code></div>
                <div>{t.result}</div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
