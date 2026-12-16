"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

const subscribeNoop = () => () => {};

export default function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // false during SSR and hydration, true once running on the client
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const isDark = mounted && resolvedTheme === "dark";
  const label = isDark ? "Pakai mode terang" : "Pakai mode gelap";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className="flex size-11 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition-colors hover:border-brand-ink hover:text-ink sm:size-9"
    >
      {/* Same size before mount so the header does not shift. */}
      {mounted ? isDark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" /> : <span className="size-4" />}
    </button>
  );
}
