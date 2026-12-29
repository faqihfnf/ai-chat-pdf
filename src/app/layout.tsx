import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import QueryProvider from "@/components/layout/QueryProvider";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { SITE_URL } from "@/lib/site";

// Plus Jakarta Sans, from the Jakarta foundry Tokotype, for every piece of text.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

// Only for the small code-style labels (page numbers, step labels).
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
});

// openGraph and twitter leave out title and description, so every page's shared card takes
// that page's own title and description. The image comes from app/opengraph-image.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Pedeef",
  description: "Tanya jawab dengan PDF lengkap dengan sitasi halaman, plus alat PDF gratis yang berjalan di browser.",
  openGraph: { siteName: "Pedeef", locale: "id_ID", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <QueryProvider>
      <html lang="id" className={`${jakarta.variable} ${jetbrains.variable}`} suppressHydrationWarning>
        <body>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <Navbar />
            <main className="min-h-[calc(100dvh-3.5rem)] overflow-x-hidden">{children}</main>
            <Toaster position="bottom-right" />
            <Footer />
          </ThemeProvider>
        </body>
      </html>
    </QueryProvider>
  );
}
