// Smoke test: assumes the production server is already running on PORT
// (default 3000). Fetches / and does one mock text turn over the WebSocket,
// asserting a transcript + latency come back. No ws dependency: uses the
// global WebSocket shipped with Node 20+.
const port = process.env.PORT ?? 3000;
const base = `http://localhost:${port}`;

const page = await fetch(base);
const html = await page.text();
if (!page.ok || !html.includes("Realtime Voice Agent")) {
  console.error("FAIL: main page did not render");
  process.exit(1);
}
console.log("OK: main page renders");

const ws = new WebSocket(`ws://localhost:${port}/api/voice`);
const got = { transcript: 0, latency: false, agentText: "" };
const done = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout waiting for WS turn")), 15000);
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "hello") {
      ws.send(JSON.stringify({ type: "text", text: "What's the weather in Istanbul?", clientSentAt: Date.now() }));
    }
    if (msg.type === "transcript") {
      got.transcript += 1;
      if (msg.entry.role === "agent") got.agentText += msg.entry.text;
    }
    if (msg.type === "latency" && msg.roundTripMs !== null) {
      got.latency = true;
      clearTimeout(timer);
      resolve();
    }
    if (msg.type === "error") console.log("server note:", msg.message);
  };
  ws.onerror = (e) => reject(new Error(`WS error: ${e.message ?? "unknown"}`));
});
await done;
ws.close();
console.log("OK: mock WS turn returned transcript frames:", got.transcript, "| agent text:", JSON.stringify(got.agentText.slice(0, 80)), "| latency:", got.latency);
if (got.transcript < 2 || !got.agentText || !got.latency) {
  console.error("FAIL: incomplete turn", got);
  process.exit(1);
}
console.log("SMOKE OK");
