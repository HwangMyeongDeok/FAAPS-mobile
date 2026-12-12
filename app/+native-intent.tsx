/**
 * `faaps://auth/callback` belongs to the Google sign-in browser session
 * (see `src/modules/auth/google.ts`), which reads it itself. It is not a
 * screen: keep the current screen, or open the app's start screen when the
 * link launched the app.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    if (/^(faaps:\/\/|\/)?auth\/callback(\?|$)/.test(path)) {
      return initial ? "/" : null;
    }
  } catch {
    // Never crash on an odd link: fall through to the normal routing.
  }
  return path;
}
