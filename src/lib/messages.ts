import { z } from "zod";

/**
 * WebSocket protocol between the browser and server.ts.
 * Client -> server: { type: "text", text, clientSentAt } or
 * { type: "audio", mimeType, dataBase64, clientSentAt } (MediaRecorder chunk).
 * Server -> client: transcript / tool_call / latency / error / hello frames.
 */
export const ClientTextMessage = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(2000),
  clientSentAt: z.number().int().positive(),
});

export const ClientAudioMessage = z.object({
  type: z.literal("audio"),
  mimeType: z.string().min(1).max(100),
  dataBase64: z.string().min(1).max(2_000_000),
  clientSentAt: z.number().int().positive(),
});

export const ClientMessage = z.discriminatedUnion("type", [
  ClientTextMessage,
  ClientAudioMessage,
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

export const ServerMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hello"), mode: z.enum(["mock", "real"]) }),
  z.object({
    type: z.literal("transcript"),
    entry: z.object({
      id: z.string(),
      role: z.enum(["user", "agent"]),
      text: z.string(),
      at: z.number(),
      streaming: z.boolean().optional(),
    }),
  }),
  z.object({
    type: z.literal("tool_call"),
    tool: z.object({
      id: z.string(),
      name: z.string(),
      args: z.record(z.string(), z.unknown()),
      result: z.string(),
      at: z.number(),
      durationMs: z.number(),
    }),
  }),
  z.object({
    type: z.literal("latency"),
    timeToFirstTokenMs: z.number().nullable(),
    roundTripMs: z.number().nullable(),
    lastToolMs: z.number().nullable(),
    turns: z.number(),
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;

/** Parse one raw WebSocket frame; returns null (with a reason) when invalid. */
export function parseClientMessage(raw: unknown): {
  ok: true;
  message: ClientMessage;
} | { ok: false; error: string } {
  if (typeof raw !== "string") return { ok: false, error: "Message must be text JSON." };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Message is not valid JSON." };
  }
  const result = ClientMessage.safeParse(parsed);
  if (!result.success) {
    return { ok: false, error: `Invalid message: ${result.error.issues[0]?.message ?? "unknown"}` };
  }
  return { ok: true, message: result.data };
}
