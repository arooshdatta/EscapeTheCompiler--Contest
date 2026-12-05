import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProctoringNotice } from "@/components/game/ProctoringNotice";
import { createProctoringState, proctoringReducer, requestFullscreen } from "@/lib/proctoring";

const noop = () => undefined;

describe("game proctoring", () => {
  it("blocks after a fullscreen exit or tab switch until fullscreen returns", () => {
    let state = createProctoringState(true, true);
    state = proctoringReducer(state, { type: "fullscreen-exited" });
    expect(state.blocked).toBe(true);
    expect(state.violations).toBe(1);
    state = proctoringReducer(state, { type: "fullscreen-entered" });
    expect(state.blocked).toBe(false);
    expect(state.warningVisible).toBe(true);
  });

  it("renders the blocking fullscreen overlay and return warning", () => {
    const blockedMarkup = renderToStaticMarkup(createElement(ProctoringNotice, {
      blocked: true,
      violations: 1,
      warningVisible: true,
      fullscreenError: null,
      isRequesting: false,
      onEnterFullscreen: noop,
      onDismissWarning: noop,
    }));
    expect(blockedMarkup).toContain("Enter Fullscreen to Continue");
    expect(blockedMarkup).toContain("1 proctoring violation recorded.");
    const warningMarkup = renderToStaticMarkup(createElement(ProctoringNotice, {
      blocked: false,
      violations: 1,
      warningVisible: true,
      fullscreenError: null,
      isRequesting: false,
      onEnterFullscreen: noop,
      onDismissWarning: noop,
    }));
    expect(warningMarkup).toContain("Proctoring warning");
  });

  it("handles missing or rejected fullscreen APIs without throwing", async () => {
    expect(await requestFullscreen({})).toBe("unsupported");
    expect(await requestFullscreen({ requestFullscreen: async () => { throw new Error("denied"); } })).toBe("denied");
  });
});
