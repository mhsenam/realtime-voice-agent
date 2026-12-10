import type { TranscriptEntry } from "./types";

export type TranscriptAction =
  | { type: "add"; entry: TranscriptEntry }
  | { type: "append"; id: string; text: string }
  | { type: "finish"; id: string }
  | { type: "clear" };

/**
 * Pure reducer for the live transcript. Streaming agent entries grow via
 * `append` and are marked done with `finish`; user entries are added whole.
 */
export function transcriptReducer(
  state: TranscriptEntry[],
  action: TranscriptAction,
): TranscriptEntry[] {
  switch (action.type) {
    case "add":
      return [...state, action.entry];
    case "append":
      return state.map((e) =>
        e.id === action.id ? { ...e, text: e.text + action.text } : e,
      );
    case "finish":
      return state.map((e) =>
        e.id === action.id ? { ...e, streaming: false } : e,
      );
    case "clear":
      return [];
  }
}

export function newEntry(role: TranscriptEntry["role"], text: string): TranscriptEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    text,
    at: Date.now(),
  };
}
