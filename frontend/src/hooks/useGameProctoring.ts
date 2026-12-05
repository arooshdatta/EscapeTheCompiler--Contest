import { useCallback, useEffect, useReducer, useState } from "react";

import {
  createProctoringState,
  proctoringReducer,
  requestFullscreen,
} from "@/lib/proctoring";

export function useGameProctoring(active: boolean) {
  const [state, dispatch] = useReducer(
    proctoringReducer,
    undefined,
    () => createProctoringState(active, typeof document !== "undefined" && Boolean(document.fullscreenElement)),
  );
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    const fullscreen = Boolean(document.fullscreenElement);
    dispatch({ type: "activity-changed", active, fullscreen });
    if (!active) return;

    let hadFullscreen = fullscreen;
    let wasHidden = false;
    const onVisibilityChange = () => {
      if (document.hidden && !wasHidden) {
        wasHidden = true;
        dispatch({ type: "tab-hidden" });
      } else if (!document.hidden) {
        wasHidden = false;
      }
    };
    const onFullscreenChange = () => {
      const hasFullscreen = Boolean(document.fullscreenElement);
      if (hadFullscreen && !hasFullscreen && !wasHidden) {
        dispatch({ type: "fullscreen-exited" });
      } else if (!hadFullscreen && hasFullscreen) {
        dispatch({ type: "fullscreen-entered" });
      }
      hadFullscreen = hasFullscreen;
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [active]);

  const enterFullscreen = useCallback(async () => {
    setIsRequesting(true);
    setFullscreenError(null);
    const result = typeof document === "undefined"
      ? "unsupported"
      : await requestFullscreen(document.documentElement);
    setIsRequesting(false);
    if (result === "entered") {
      dispatch({ type: "fullscreen-entered" });
      return;
    }
    setFullscreenError(
      result === "unsupported"
        ? "Fullscreen is not available in this browser. Try a supported browser to continue."
        : "Fullscreen could not be entered. Use the button again and allow the browser request.",
    );
  }, []);

  const dismissWarning = useCallback(() => dispatch({ type: "dismiss-warning" }), []);

  const fullscreen = typeof document !== "undefined" && Boolean(document.fullscreenElement);
  const blocked = active && !fullscreen ? true : state.blocked;
  return { ...state, blocked, fullscreenError, isRequesting, enterFullscreen, dismissWarning };
}
