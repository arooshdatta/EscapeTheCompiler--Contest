import type { RoomState, SupportedLanguage } from "@/types/api";

export function getStarterCode(room: RoomState | undefined, language: SupportedLanguage): string {
  const starter = room?.starter_codes?.[language];
  return typeof starter === "string" ? starter : "";
}

export function resolveEditorCode(
  room: RoomState | undefined,
  language: SupportedLanguage,
  savedDraft: unknown,
): string {
  if (typeof savedDraft === "string" && savedDraft.trim().length > 0) return savedDraft;
  return getStarterCode(room, language);
}
