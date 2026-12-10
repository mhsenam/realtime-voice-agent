import { describe, expect, it } from "vitest";
import { newEntry, transcriptReducer } from "../src/lib/transcript";

describe("transcriptReducer", () => {
  it("adds user entries and streams agent entries", () => {
    let state = transcriptReducer([], { type: "add", entry: newEntry("user", "hello") });
    expect(state).toHaveLength(1);
    const agent = newEntry("agent", "");
    state = transcriptReducer(state, { type: "add", entry: { ...agent, streaming: true } });
    state = transcriptReducer(state, { type: "append", id: agent.id, text: "Hi " });
    state = transcriptReducer(state, { type: "append", id: agent.id, text: "there." });
    expect(state[1].text).toBe("Hi there.");
    expect(state[1].streaming).toBe(true);
    state = transcriptReducer(state, { type: "finish", id: agent.id });
    expect(state[1].streaming).toBe(false);
  });

  it("append to an unknown id is a no-op", () => {
    const state = transcriptReducer([], { type: "append", id: "nope", text: "x" });
    expect(state).toEqual([]);
  });

  it("clear empties the transcript", () => {
    const state = transcriptReducer(
      [{ id: "1", role: "user", text: "hi", at: 1 }],
      { type: "clear" },
    );
    expect(state).toEqual([]);
  });
});
