import { describe, expect, it } from "vitest";
import { chunkReply, mockReply } from "../src/lib/mock-agent";
import { detectTool, getWeather } from "../src/lib/tools";

describe("mock agent", () => {
  it("calls the clock tool when asked the time", async () => {
    const turn = await mockReply("What's the time?");
    expect(turn.toolCall?.name).toBe("get_time");
    expect(turn.reply).toContain("time");
  });

  it("calls the weather tool for a known city", async () => {
    const turn = await mockReply("What's the weather in Istanbul?");
    expect(turn.toolCall?.name).toBe("get_weather");
    expect(turn.reply).toContain("Istanbul");
  });

  it("answers greetings without a tool", async () => {
    const turn = await mockReply("hello there");
    expect(turn.toolCall).toBeNull();
    expect(turn.reply.length).toBeGreaterThan(10);
  });

  it("weather lookup is demo data and says so for unknown cities", () => {
    expect(getWeather("Istanbul")).toContain("14°C");
    expect(getWeather("Atlantis")).toContain("don't have demo weather");
  });

  it("detectTool returns null for plain chat", () => {
    expect(detectTool("tell me a joke")).toBeNull();
  });

  it("chunks a reply into pieces that rejoin exactly", () => {
    const reply = "Hello world, this is a streamed reply.";
    expect(chunkReply(reply).join("")).toBe(reply);
  });
});
