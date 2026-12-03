import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TestResults } from "./TestResults";
import type { RunResult } from "@/types/api";

const result = (overrides: Partial<RunResult>): RunResult => ({
  fatal: null,
  passed: 0,
  total: 0,
  cases: [],
  state: {} as RunResult["state"],
  ...overrides,
});

describe("TestResults", () => {
  it("shows only the blind diagnostic count for Debug Room", () => {
    const markup = renderToStaticMarkup(
      createElement(TestResults, {
        roomId: "debug",
        result: result({
          fatal: null,
          passed: null,
          total: null,
          remaining_errors: 3,
          summary_message: "3 errors still persist.",
          cases: [],
        }),
      }),
    );

    expect(markup).toContain("DIAGNOSTIC STATUS");
    expect(markup).toContain(">3</p>");
    expect(markup).toContain("3 errors still persist.");
    expect(markup).not.toContain("Traceback");
    expect(markup).not.toContain("SyntaxError");
    expect(markup).not.toContain("Input");
    expect(markup).not.toContain("Expected");
    expect(markup).not.toContain("Actual");
  });

  it("shows the revealed input and outputs for a failed hidden case", () => {
    const markup = renderToStaticMarkup(
      createElement(TestResults, {
        roomId: "stack",
        result: result({
          passed: 2,
          total: 4,
          cases: [
            { index: 3, passed: false, got: "7", actual: 7, input: ["2", "3", "+"], expected: 5, error: null, revealed_on_fail: true },
          ],
        }),
      }),
    );

    expect(markup).toContain("Hidden Case Failed — Revealed");
    expect(markup).toContain("Input");
    expect(markup).toContain("Expected");
    expect(markup).toContain("Actual");
    expect(markup).toContain("[&quot;2&quot;,&quot;3&quot;,&quot;+&quot;]");
  });
});
