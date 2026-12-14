"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "motion/react";
import Image from "next/image";

const subscribeNoop = () => () => {};

export default function ModeToggle() {
  const { theme, setTheme } = useTheme();
  // false during SSR and hydration, true once running on the client
  const mounted = React.useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  if (!mounted) {
    // sebelum mounted jangan render icon (supaya tidak mismatch)
    return <div className="h-6 w-6" />;
  }

  const isDark = theme === "dark";

  return (
    <button onClick={() => setTheme(isDark ? "light" : "dark")} className="relative flex items-center justify-center p-1 cursor-pointer">
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.div key="moon" initial={{ rotate: -90, scale: 0, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0, opacity: 0 }} transition={{ duration: 0.3, ease: "easeInOut" }}>
            <Image src="/moon.svg" alt="moon" width={30} height={30} />
          </motion.div>
        ) : (
          <motion.div key="sun" initial={{ rotate: 90, scale: 0, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: -90, scale: 0, opacity: 0 }} transition={{ duration: 0.3, ease: "easeInOut" }}>
            <Image src="/sun.svg" alt="sun" width={35} height={35} />
          </motion.div>
        )}
      </AnimatePresence>
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}
