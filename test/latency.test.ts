import { describe, expect, it } from "vitest";
import { formatMs, roundTrip, simulatedLatency, timeToFirstToken } from "../src/lib/latency";

describe("latency math", () => {
  it("computes time-to-first-token and round-trip", () => {
    expect(timeToFirstToken(1000, 1342)).toBe(342);
    expect(roundTrip(1000, 2100)).toBe(1100);
  });

  it("never returns negative latency", () => {
    expect(timeToFirstToken(2000, 1000)).toBe(0);
    expect(roundTrip(2000, 1000)).toBe(0);
  });

  it("formats ms for the panel", () => {
    expect(formatMs(342)).toBe("342 ms");
    expect(formatMs(1500)).toBe("1.5 s");
    expect(formatMs(null)).toBe("—");
    expect(formatMs(undefined)).toBe("—");
  });

  it("simulated latency stays in a realistic range", () => {
    for (let i = 0; i < 20; i++) {
      const { ttftMs, totalMs } = simulatedLatency();
      expect(ttftMs).toBeGreaterThanOrEqual(180);
      expect(ttftMs).toBeLessThanOrEqual(500);
      expect(totalMs).toBeGreaterThan(ttftMs);
    }
  });
});
