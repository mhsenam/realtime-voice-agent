import { openai } from "@ai-sdk/openai";
import { generateText, tool } from "ai";
import { z } from "zod";
import { getCurrentTime, getWeather } from "./tools";

/**
 * Real agent mode, via the Vercel AI SDK (`ai` + `@ai-sdk/openai`).
 * Used by server.ts only when OPENAI_API_KEY is set; otherwise the app
 * runs the mock agent in src/lib/mock-agent.ts.
 *
 * The same two tools as the mock agent are registered here, so a tool call
 * shows up identically in the live panel in either mode.
 */
export async function realReply(userText: string): Promise<{
  toolCall: { name: string; args: Record<string, unknown>; result: string; durationMs: number } | null;
  reply: string;
}> {
  const started = Date.now();
  const { text, toolResults } = await generateText({
    model: openai(process.env.OPENAI_MODEL ?? "gpt-4o-mini"),
    system:
      "You are a friendly realtime voice agent. Keep replies to 1-3 short sentences, " +
      "suitable for speaking aloud. Use the get_time or get_weather tool when asked.",
    prompt: userText,
    tools: {
      get_time: tool({
        description: "Get the current time in a timezone.",
        inputSchema: z.object({ timezone: z.string().default("Europe/Istanbul") }),
        execute: async ({ timezone }) => getCurrentTime(timezone),
      }),
      get_weather: tool({
        description: "Get demo weather for a city.",
        inputSchema: z.object({ city: z.string() }),
        execute: async ({ city }) => getWeather(city),
      }),
    },
  });

  const result = toolResults[0];
  const toolCall = result
    ? {
        name: result.toolName,
        args: (result.input ?? {}) as Record<string, unknown>,
        result: String(result.output ?? ""),
        durationMs: Date.now() - started,
      }
    : null;
  return { toolCall, reply: text || "(no reply)" };
}
