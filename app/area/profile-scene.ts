export function hasPersonalScene(account: unknown, sessionUserId: string): boolean {
  if (!sessionUserId || typeof account !== "object" || account === null) return false;
  const user = account as { id?: unknown; email_confirmed_at?: unknown; app_metadata?: { nutrifit360_scene?: unknown } };
  return user.id === sessionUserId
    && typeof user.email_confirmed_at === "string"
    && user.email_confirmed_at.length > 0
    && user.app_metadata?.nutrifit360_scene === "custom_01";
}
