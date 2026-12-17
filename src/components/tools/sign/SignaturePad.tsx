"use client";

import { useCallback, useRef, useState, type PointerEvent } from "react";
import { Dancing_Script } from "next/font/google";
import { Eraser, ImageUp } from "lucide-react";
import { toast } from "sonner";
import { choiceClass, Field, inputClass, RunButton } from "@/components/tools/ToolWorkspace";
import type { SignatureImage } from "@/lib/pdf-tools/sign";
import { cn } from "@/lib/utils";

// A handwriting face for typed signatures. Loaded with the page so the canvas can draw it.
const script = Dancing_Script({ subsets: ["latin"], weight: "600" });

type Mode = "draw" | "type" | "upload";
export type Signature = SignatureImage & { preview: string };

const MODES: { id: Mode; label: string }[] = [
  { id: "draw", label: "Gambar" },
  { id: "type", label: "Ketik" },
  { id: "upload", label: "Unggah" },
];

const INKS = [
  { id: "black", label: "Hitam", color: "#18181b" },
  { id: "blue", label: "Biru", color: "#1e3a8a" },
] as const;

const PAD_HEIGHT = 150;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_SIDE = 1200;
// Pixels lighter than this on every channel count as paper when the white background is removed.
const PAPER_LEVEL = 225;
const TRIM_PADDING = 6;

// Crops a canvas to its non-transparent pixels and returns it as a PNG signature.
async function trimToSignature(source: HTMLCanvasElement): Promise<Signature | null> {
  const context = source.getContext("2d");
  if (!context) return null;
  const { width, height } = source;
  const { data } = context.getImageData(0, 0, width, height);
  let [top, left, right, bottom] = [height, width, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  if (right < 0) return null;
  left = Math.max(0, left - TRIM_PADDING);
  top = Math.max(0, top - TRIM_PADDING);
  const w = Math.min(width, right + TRIM_PADDING + 1) - left;
  const h = Math.min(height, bottom + TRIM_PADDING + 1) - top;

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.getContext("2d")!.drawImage(source, left, top, w, h, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return { png: new Uint8Array(await blob.arrayBuffer()), width: w, height: h, preview: out.toDataURL("image/png") };
}

function DrawPad({ ink, onReady }: { ink: string; onReady: (signature: Signature | null) => void }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);

  // Sized once to the element's width at device resolution, so strokes stay sharp.
  const attach = useCallback((element: HTMLCanvasElement | null) => {
    canvas.current = element;
    if (!element) return;
    const ratio = window.devicePixelRatio || 1;
    element.width = Math.round(element.clientWidth * ratio);
    element.height = Math.round(PAD_HEIGHT * ratio);
  }, []);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = event.currentTarget.width / rect.width;
    return { x: (event.clientX - rect.left) * ratio, y: (event.clientY - rect.top) * ratio };
  }

  function stroke(from: { x: number; y: number }, to: { x: number; y: number }) {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.strokeStyle = ink;
    context.lineWidth = 2.6 * (window.devicePixelRatio || 1);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }

  function clear() {
    const element = canvas.current;
    element?.getContext("2d")?.clearRect(0, 0, element.width, element.height);
    setEmpty(true);
    onReady(null);
  }

  return (
    <div>
      <canvas
        ref={attach}
        aria-label="Area menggambar tanda tangan. Gambar dengan mouse, jari, atau stylus."
        role="img"
        style={{ height: PAD_HEIGHT, touchAction: "none" }}
        className="w-full cursor-crosshair rounded-lg border border-dashed border-line-strong bg-white"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = point(event);
          stroke(last.current, { x: last.current.x + 0.1, y: last.current.y });
        }}
        onPointerMove={(event) => {
          if (!last.current) return;
          const next = point(event);
          stroke(last.current, next);
          last.current = next;
        }}
        onPointerUp={async () => {
          last.current = null;
          setEmpty(false);
          if (canvas.current) onReady(await trimToSignature(canvas.current));
        }}
      />
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className="text-[11px] text-ink-3">{empty ? "Gambar tanda tanganmu di kotak putih." : "Tanda tangan siap. Gambar lagi untuk menambah coretan."}</p>
        <button type="button" onClick={clear} disabled={empty} className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-2 hover:bg-subtle hover:text-ink disabled:opacity-40 sm:h-8">
          <Eraser className="size-3.5" aria-hidden="true" />
          Hapus
        </button>
      </div>
    </div>
  );
}

async function renderTyped(name: string, ink: string) {
  const fontSize = 96;
  const font = `600 ${fontSize}px ${script.style.fontFamily}`;
  await document.fonts.load(font, name);
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const width = Math.ceil(probe.measureText(name).width) + 40;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(fontSize * 1.6);
  const context = canvas.getContext("2d")!;
  context.font = font;
  context.fillStyle = ink;
  context.textBaseline = "middle";
  context.fillText(name, 20, canvas.height / 2);
  return trimToSignature(canvas);
}

async function readUpload(file: File, removePaper: boolean) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_UPLOAD_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (removePaper) {
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = image;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > PAPER_LEVEL && data[i + 1] > PAPER_LEVEL && data[i + 2] > PAPER_LEVEL) data[i + 3] = 0;
    }
    context.putImageData(image, 0, 0);
  }
  return trimToSignature(canvas);
}

/** Makes a signature image by drawing, typing a name, or uploading a picture. */
export default function SignaturePad({ onUse }: { onUse: (signature: Signature) => void }) {
  const [mode, setMode] = useState<Mode>("draw");
  const [ink, setInk] = useState<string>(INKS[0].color);
  const [drawn, setDrawn] = useState<Signature | null>(null);
  const [name, setName] = useState("");
  const [upload, setUpload] = useState<File | null>(null);
  const [removePaper, setRemovePaper] = useState(true);
  const [busy, setBusy] = useState(false);

  async function use() {
    setBusy(true);
    try {
      const signature = mode === "draw" ? drawn : mode === "type" ? await renderTyped(name.trim(), ink) : upload ? await readUpload(upload, removePaper) : null;
      if (!signature) {
        toast.error(mode === "upload" ? "Gambar ini kosong setelah latar putihnya dihapus. Matikan opsi latar transparan lalu coba lagi." : "Tanda tangan masih kosong.");
        return;
      }
      onUse(signature);
    } catch {
      toast.error("Tanda tangan gagal dibuat. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const ready = mode === "draw" ? Boolean(drawn) : mode === "type" ? name.trim().length > 0 : Boolean(upload);

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Cara membuat tanda tangan" className="grid grid-cols-3 gap-1.5">
        {MODES.map((item) => (
          <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => setMode(item.id)} className={choiceClass(mode === item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {mode !== "upload" && (
        <div role="group" aria-label="Warna tinta" className="flex items-center gap-1.5">
          <span className="mr-1 text-xs text-ink-2">Tinta</span>
          {INKS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={ink === item.color}
              onClick={() => {
                setInk(item.color);
                setDrawn(null);
              }} className={cn(choiceClass(ink === item.color), "inline-flex items-center gap-1.5 px-2.5")}>
              <span aria-hidden="true" className="size-3 rounded-full" style={{ background: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Keyed by ink: a colour change starts a clean pad (and drops the old drawing) instead of mixing colours. */}
      {mode === "draw" && <DrawPad key={ink} ink={ink} onReady={setDrawn} />}

      {mode === "type" && (
        <div>
          <Field id="sign-name" label="Nama">
            <input id="sign-name" type="text" value={name} maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="Nama lengkap" className={inputClass} />
          </Field>
          <p aria-hidden="true" className={cn(script.className, "mt-2 min-h-14 truncate rounded-lg border border-dashed border-line-strong bg-white px-3 py-2 text-3xl")} style={{ color: ink }}>
            {name.trim()}
          </p>
        </div>
      )}

      {mode === "upload" && (
        <div className="space-y-2">
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong bg-canvas px-3 py-3 text-xs font-medium text-ink-2 transition-colors hover:border-brand-ink hover:text-ink">
            <ImageUp className="size-4" aria-hidden="true" />
            <span className="truncate">{upload ? upload.name : "Pilih foto atau gambar tanda tangan (PNG/JPG)"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={(event) => {
                const picked = event.target.files?.[0] ?? null;
                event.target.value = "";
                if (picked && picked.size > MAX_UPLOAD_BYTES) {
                  toast.error("Gambar maksimal 5 MB.");
                  return;
                }
                setUpload(picked);
              }}
            />
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-ink-2 sm:min-h-0">
            <input type="checkbox" checked={removePaper} onChange={(event) => setRemovePaper(event.target.checked)} className="size-4 cursor-pointer accent-brand-ink" />
            Jadikan latar putih transparan (untuk foto tanda tangan di kertas)
          </label>
        </div>
      )}

      <RunButton disabled={!ready || busy} onClick={use}>
        {busy ? "Menyiapkan…" : "Pakai Tanda Tangan Ini"}
      </RunButton>
    </div>
  );
}
