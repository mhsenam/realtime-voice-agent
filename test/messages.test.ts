import { describe, expect, it } from "vitest";
import { parseClientMessage } from "../src/lib/messages";

describe("WebSocket message handling", () => {
  it("accepts a valid text message", () => {
    const r = parseClientMessage(JSON.stringify({ type: "text", text: "hello", clientSentAt: 123 }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.message).toEqual({ type: "text", text: "hello", clientSentAt: 123 });
  });

  it("accepts a valid audio chunk message", () => {
    const r = parseClientMessage(
      JSON.stringify({ type: "audio", mimeType: "audio/webm", dataBase64: "AAAA", clientSentAt: 123 }),
    );
    expect(r.ok).toBe(true);
  });

  it("rejects non-JSON, empty text, and unknown types", () => {
    expect(parseClientMessage("not json").ok).toBe(false);
    expect(parseClientMessage(JSON.stringify({ type: "text", text: "", clientSentAt: 1 })).ok).toBe(false);
    expect(parseClientMessage(JSON.stringify({ type: "shout", text: "hi" })).ok).toBe(false);
    expect(parseClientMessage(42 as unknown as string).ok).toBe(false);
  });

  it("rejects over-long text", () => {
    const r = parseClientMessage(JSON.stringify({ type: "text", text: "x".repeat(2001), clientSentAt: 1 }));
    expect(r.ok).toBe(false);
  });
});
