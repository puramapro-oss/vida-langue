/** Same `profiles.language_native` column the web journey already reads. */
export function profileNativeCode(profile: unknown, fallback = 'fr'): string {
  if (!profile || typeof profile !== 'object') return fallback;
  const value = (profile as { language_native?: unknown }).language_native;
  if (typeof value !== 'string') return fallback;
  const code = value.trim().toLowerCase();
  return /^[a-z]{2}$/.test(code) ? code : fallback;
}
