// Fork: Forma has no theme library, so no theme supplies its own syntax palette. This keeps
// upstream's highlighting call sites unchanged.
import type { ThemeSyntax } from "@t3tools/shared/themePalettes";

export type ThemeAppearance = "light" | "dark";

const themeSyntaxListeners = new Set<() => void>();

export function getAppliedThemeSyntax(_appearance: ThemeAppearance): ThemeSyntax | undefined {
  return undefined;
}

export function subscribeToThemeSyntax(listener: () => void): () => void {
  themeSyntaxListeners.add(listener);
  return () => themeSyntaxListeners.delete(listener);
}

export function notifyThemeSyntaxListeners(): void {
  for (const listener of themeSyntaxListeners) listener();
}
