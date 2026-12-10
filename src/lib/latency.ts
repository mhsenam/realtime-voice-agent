/** Latency math for one voice/text turn. All inputs are epoch ms. */
export function timeToFirstToken(sentAt: number, firstTokenAt: number): number {
  return Math.max(0, firstTokenAt - sentAt);
}

export function roundTrip(sentAt: number, doneAt: number): number {
  return Math.max(0, doneAt - sentAt);
}

/** Format ms for the live panel: "342 ms" or "1.2 s" above 1s. */
export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

/** Simulated first-token latency for mock mode, so the panel moves realistically. */
export function simulatedLatency(): { ttftMs: number; totalMs: number } {
  const ttftMs = 180 + Math.random() * 320; // 180–500 ms
  const totalMs = ttftMs + 400 + Math.random() * 900; // +0.4–1.3 s of streaming
  return { ttftMs, totalMs };
}
