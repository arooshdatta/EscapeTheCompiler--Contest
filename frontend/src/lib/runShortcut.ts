export interface RunShortcutEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
}

export function handleRunShortcut(
  event: RunShortcutEvent,
  run: () => void,
  canRun: () => boolean,
): boolean {
  if (event.key !== "Enter" || (!event.ctrlKey && !event.metaKey)) return false;

  event.preventDefault();
  event.stopPropagation();
  if (canRun()) run();
  return true;
}
