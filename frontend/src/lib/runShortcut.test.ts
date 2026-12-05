import { describe, expect, it, vi } from "vitest";

import { handleRunShortcut } from "@/lib/runShortcut";

function shortcut(key: string, ctrlKey: boolean, metaKey: boolean) {
  return {
    key,
    ctrlKey,
    metaKey,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  };
}

describe("run shortcut", () => {
  it.each([[true, false], [false, true]])("runs once for Ctrl/Cmd + Enter", (ctrlKey, metaKey) => {
    const run = vi.fn();
    const event = shortcut("Enter", ctrlKey, metaKey);
    expect(handleRunShortcut(event, run, () => true)).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledOnce();
  });

  it("prevents the default while refusing a second run in flight", () => {
    let inFlight = false;
    const run = vi.fn(() => { inFlight = true; });
    const canRun = () => !inFlight;
    const first = shortcut("Enter", true, false);
    const second = shortcut("Enter", true, false);
    handleRunShortcut(first, run, canRun);
    handleRunShortcut(second, run, canRun);
    expect(run).toHaveBeenCalledOnce();
    expect(second.preventDefault).toHaveBeenCalledOnce();
  });
});
