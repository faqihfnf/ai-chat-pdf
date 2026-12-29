import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// The preview card for shared links (WhatsApp, X, Facebook, Slack). Rendered once at build time.
// Colors are the light theme tokens from globals.css; the font is the site's Plus Jakarta Sans.

export const alt = "Pedeef: tanya jawab dengan PDF lengkap dengan sitasi halaman, plus alat PDF gratis";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#18181b";
const INK_2 = "#57534e";
const CANVAS = "#faf8f5";
const LINE = "#e7e4df";
const BRAND = "#ea580c";
const BRAND_INK = "#c2410c";
const BRAND_SOFT = "#fff7ed";
const BRAND_LINE = "#fed7aa";
// Same two tints as the citation marks in the viewer: the passage, then the cited sentence.
const PASSAGE = "rgba(249, 115, 22, 0.1)";
const CITED = "rgba(249, 115, 22, 0.4)";

const read = (path: string) => readFile(join(process.cwd(), path));

// Widths of the text lines on the sample page, as a share of the line box.
const BEFORE = [100, 94, 97, 62];
const PASSAGE_LINES: { width: number; cited: boolean }[] = [
  { width: 100, cited: false },
  { width: 88, cited: true },
  { width: 100, cited: true },
  { width: 71, cited: false },
];
const AFTER = [96, 100, 54];

function Line({ width, background }: { width: number; background: string }) {
  return <div style={{ width: `${width}%`, height: 12, borderRadius: 3, background }} />;
}

// The renderer skips the font's kerning, which leaves a gap before "," and "." at this size.
function Tight({ children }: { children: string }) {
  return <span style={{ marginLeft: -7 }}>{children}</span>;
}

export default async function Image() {
  const [extraBold, medium, logo] = await Promise.all([
    read("assets/og/PlusJakartaSans-ExtraBold.ttf"),
    read("assets/og/PlusJakartaSans-Medium.ttf"),
    read("public/logo.png"),
  ]);
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: CANVAS, padding: "64px 72px", fontFamily: "Jakarta", color: INK }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 610 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse only renders plain img */}
            <img src={logoSrc} width={64} height={64} alt="" />
            <div style={{ fontSize: 38, fontWeight: 800 }}>Pedeef</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {/* One row per line: letting the renderer wrap spans leaves stray spaces at line starts. */}
            <div style={{ display: "flex", flexDirection: "column", fontSize: 58, fontWeight: 800, lineHeight: 1.1 }}>
              <div style={{ display: "flex" }}>
                Pahami dokumen&nbsp;<span style={{ color: BRAND }}>PDF</span>
              </div>
              <div style={{ display: "flex" }}>
                lebih cepat<Tight>,</Tight>&nbsp;olah
              </div>
              <div style={{ display: "flex" }}>
                tanpa ribet<Tight>.</Tight>
              </div>
            </div>
            <div style={{ fontSize: 25, fontWeight: 500, lineHeight: 1.4, color: INK_2 }}>
              Tanya AI lengkap dengan sitasi halaman, plus alat PDF gratis yang berjalan di browser.
            </div>
          </div>

          <div style={{ fontSize: 24, fontWeight: 500, color: BRAND_INK }}>pedeef.my.id</div>
        </div>

        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 360,
              height: 470,
              padding: "40px 34px",
              gap: 14,
              background: "#ffffff",
              border: `1px solid ${LINE}`,
              borderRadius: 14,
              // The page is the one raised element, so it reads as a document lying on the canvas.
              boxShadow: "0 18px 40px rgba(24, 24, 27, 0.08)",
            }}
          >
            <Line width={58} background="#d6d3cd" />
            <div style={{ height: 8 }} />
            {BEFORE.map((width, i) => (
              <Line key={`b${i}`} width={width} background={LINE} />
            ))}
            <div style={{ display: "flex", flexDirection: "column", gap: 14, margin: "0 -8px", padding: "8px", borderRadius: 6, background: PASSAGE }}>
              {PASSAGE_LINES.map(({ width, cited }, i) => (
                <Line key={`p${i}`} width={width} background={cited ? CITED : LINE} />
              ))}
            </div>
            {AFTER.map((width, i) => (
              <Line key={`a${i}`} width={width} background={LINE} />
            ))}
            <div style={{ display: "flex", marginTop: "auto" }}>
              <div
                style={{
                  display: "flex",
                  padding: "6px 14px",
                  borderRadius: 8,
                  border: `1px solid ${BRAND_LINE}`,
                  background: BRAND_SOFT,
                  color: BRAND_INK,
                  fontSize: 20,
                  fontWeight: 500,
                }}
              >
                hlm. 2
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Jakarta", data: extraBold, weight: 800, style: "normal" },
        { name: "Jakarta", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
