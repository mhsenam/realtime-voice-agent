export type Role = "user" | "agent";

export interface TranscriptEntry {
  id: string;
  role: Role;
  text: string;
  /** Epoch ms when the entry was created (client clock). */
  at: number;
  /** True while the agent entry is still streaming in. */
  streaming?: boolean;
}

export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result: string;
  at: number;
  /** ms the tool took on the server. */
  durationMs: number;
}

export interface LatencyStats {
  /** ms from sending the user turn to the first agent token. */
  timeToFirstTokenMs: number | null;
  /** ms from sending the user turn to the completed agent reply. */
  roundTripMs: number | null;
  /** ms the last tool call took. */
  lastToolMs: number | null;
  /** Turn counter (1-based). */
  turns: number;
}

export type AgentMode = "mock" | "real";
