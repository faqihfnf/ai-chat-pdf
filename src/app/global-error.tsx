"use client";

import { useEffect } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import ErrorMessage from "@/components/layout/ErrorMessage";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-jetbrains" });

// The theme the visitor picked, as next-themes stores it, falling back to the OS setting.
function prefersDark() {
  try {
    const stored = localStorage.getItem("theme");
    if (stored === "dark" || stored === "light") return stored === "dark";
  } catch {
    // Storage can be blocked; the OS setting still applies.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

// Errors in the root layout itself. This replaces the whole document, so it brings its own
// html, styles, font and theme, and has no navbar.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefersDark());
  }, []);

  return (
    <html lang="id" className={`${jakarta.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body>
        <title>Terjadi kesalahan | Pedeef</title>
        <main>
          <ErrorMessage error={error} retry={retry} />
        </main>
      </body>
    </html>
  );
}
