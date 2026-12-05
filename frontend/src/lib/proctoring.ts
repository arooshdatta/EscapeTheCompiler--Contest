export interface ProctoringState {
  blocked: boolean;
  violations: number;
  warningVisible: boolean;
}

export type ProctoringAction =
  | { type: "activity-changed"; active: boolean; fullscreen: boolean }
  | { type: "tab-hidden" }
  | { type: "fullscreen-exited" }
  | { type: "fullscreen-entered" }
  | { type: "dismiss-warning" };

export function createProctoringState(active: boolean, fullscreen: boolean): ProctoringState {
  return { blocked: active && !fullscreen, violations: 0, warningVisible: false };
}

export function proctoringReducer(state: ProctoringState, action: ProctoringAction): ProctoringState {
  switch (action.type) {
    case "activity-changed":
      return action.active
        ? { ...state, blocked: !action.fullscreen }
        : createProctoringState(false, action.fullscreen);
    case "tab-hidden":
    case "fullscreen-exited":
      return {
        blocked: true,
        violations: state.violations + 1,
        warningVisible: true,
      };
    case "fullscreen-entered":
      return { ...state, blocked: false };
    case "dismiss-warning":
      return { ...state, warningVisible: false };
  }
}

export type FullscreenRequestResult = "entered" | "unsupported" | "denied";

export async function requestFullscreen(element: {
  requestFullscreen?: () => Promise<void>;
}): Promise<FullscreenRequestResult> {
  if (typeof element.requestFullscreen !== "function") return "unsupported";
  try {
    await element.requestFullscreen();
    return "entered";
  } catch {
    return "denied";
  }
}
