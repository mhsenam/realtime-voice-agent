/**
 * Tools the agent can call. Both are real (clock reads the server clock)
 * except weather, which reads local demo data — no weather API key needed.
 * The same tool names/shapes are registered with the Vercel AI SDK in
 * src/lib/real-agent.ts so real mode calls the same tools.
 */

export function getCurrentTime(timezone = "UTC"): string {
  const now = new Date();
  return `It is ${now.toLocaleTimeString("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit" })} (${timezone}) on ${now.toLocaleDateString("en-GB", { timeZone: timezone })}.`;
}

const DEMO_WEATHER: Record<string, { condition: string; tempC: number }> = {
  istanbul: { condition: "partly cloudy", tempC: 14 },
  london: { condition: "light rain", tempC: 9 },
  tehran: { condition: "sunny", tempC: 18 },
  berlin: { condition: "overcast", tempC: 7 },
  dubai: { condition: "sunny", tempC: 28 },
  "new york": { condition: "clear", tempC: 11 },
};

export function getWeather(city: string): string {
  const key = city.trim().toLowerCase();
  const hit = DEMO_WEATHER[key];
  if (!hit) {
    const known = Object.keys(DEMO_WEATHER).join(", ");
    return `I don't have demo weather for "${city}". Try one of: ${known}.`;
  }
  return `Demo weather for ${city}: ${hit.condition}, ${hit.tempC}°C. (Demo data — wire a real weather API for live data.)`;
}

/** Detect which tool, if any, a user turn is asking for. */
export function detectTool(text: string): { name: "get_time" | "get_weather"; args: Record<string, unknown> } | null {
  const lower = text.toLowerCase();
  if (/\b(time|clock|what time)\b/.test(lower)) {
    return { name: "get_time", args: { timezone: "Europe/Istanbul" } };
  }
  const weatherMatch = text.match(/weather (?:in|for|at) ([a-z][a-z ]+)/i);
  if (weatherMatch) {
    return { name: "get_weather", args: { city: weatherMatch[1].trim() } };
  }
  if (lower.includes("weather")) {
    return { name: "get_weather", args: { city: "Istanbul" } };
  }
  return null;
}

export async function runTool(
  name: "get_time" | "get_weather",
  args: Record<string, unknown>,
): Promise<{ result: string; durationMs: number }> {
  const started = Date.now();
  const result =
    name === "get_time"
      ? getCurrentTime(typeof args.timezone === "string" ? args.timezone : "UTC")
      : getWeather(typeof args.city === "string" ? args.city : "Istanbul");
  return { result, durationMs: Date.now() - started };
}
