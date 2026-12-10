import { detectTool, runTool } from "./tools";

/** One streamed chunk of a mock reply, with the tool call (if any) up front. */
export interface MockTurn {
  toolCall: { name: string; args: Record<string, unknown>; result: string; durationMs: number } | null;
  reply: string;
}

/**
 * Scripted, context-aware mock agent. No LLM, no network: it answers from
 * the user's words, calls a real tool when asked, and otherwise replies
 * conversationally so the transcript / tools / latency panels all move.
 */
export async function mockReply(userText: string): Promise<MockTurn> {
  const tool = detectTool(userText);
  if (tool) {
    const { result, durationMs } = await runTool(tool.name, tool.args);
    const reply =
      tool.name === "get_time"
        ? `Here's the time — ${result}`
        : `Here's what I found — ${result}`;
    return { toolCall: { name: tool.name, args: tool.args, result, durationMs }, reply };
  }

  const lower = userText.toLowerCase();
  if (/\b(hi|hello|hey|selam|merhaba)\b/.test(lower)) {
    return {
      toolCall: null,
      reply: "Hello! I'm the demo voice agent. Talk to me, or try asking \"What's the time?\" or \"What's the weather in Istanbul?\" — I'll call a tool and show it live.",
    };
  }
  if (lower.includes("who are you") || lower.includes("your name")) {
    return {
      toolCall: null,
      reply: "I'm a demo realtime voice agent built with Next.js, WebSockets and the Vercel AI SDK. In demo mode I answer from scripted replies; with an OpenAI API key I become a real LLM agent.",
    };
  }
  if (lower.includes("latency") || lower.includes("fast")) {
    return {
      toolCall: null,
      reply: "Watch the latency panel on the right — it shows time-to-first-token and round-trip for every turn. In demo mode the numbers are simulated; in real mode they're measured from the live stream.",
    };
  }
  return {
    toolCall: null,
    reply: `You said: "${userText}". In demo mode I echo and riff on your words — ask me the time or the weather in a city and I'll call a tool. With a real API key, I'd answer properly.`,
  };
}

/** Split a reply into word-ish chunks so the client can stream it in. */
export function chunkReply(reply: string, chunkWords = 3): string[] {
  const words = reply.split(/(?<=\s)/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkWords) {
    chunks.push(words.slice(i, i + chunkWords).join(""));
  }
  return chunks.filter(Boolean);
}
