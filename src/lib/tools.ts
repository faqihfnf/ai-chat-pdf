import { FileMinus2, Image, Layers, Minimize2, RotateCw, Scissors, Stamp, type LucideIcon } from "lucide-react";

export type ToolCategory = "Atur Halaman" | "Optimasi" | "Konversi" | "Keamanan";

export type Tool = {
  slug: string;
  name: string;
  category: ToolCategory;
  icon: LucideIcon;
  desc: string;
  /** Runs on our server (and iLovePDF), so it needs an account. Every other tool runs in the browser. */
  needsSignIn?: boolean;
};

// Only tools that exist. Nothing "coming soon" is listed.
export const TOOLS: Tool[] = [
  { slug: "merge", name: "Merge PDF", category: "Atur Halaman", icon: Layers, desc: "Gabungkan beberapa file PDF menjadi satu dokumen utuh." },
  { slug: "split", name: "Split PDF", category: "Atur Halaman", icon: Scissors, desc: "Pisahkan rentang halaman tertentu menjadi file baru." },
  { slug: "compress", name: "Compress PDF", category: "Optimasi", icon: Minimize2, desc: "Perkecil ukuran file PDF. Perlu masuk.", needsSignIn: true },
  { slug: "rotate", name: "Rotate PDF", category: "Atur Halaman", icon: RotateCw, desc: "Putar orientasi halaman PDF 90°, 180°, atau 270°." },
  { slug: "watermark", name: "Watermark PDF", category: "Keamanan", icon: Stamp, desc: "Tambahkan tanda air teks pada setiap halaman dokumen." },
  { slug: "img-to-pdf", name: "Image to PDF", category: "Konversi", icon: Image, desc: "Gabungkan gambar JPG/PNG menjadi satu file PDF rapi." },
  { slug: "remove", name: "Remove Page", category: "Atur Halaman", icon: FileMinus2, desc: "Hapus halaman yang tidak diperlukan dari dokumen PDF." },
];

export const TOOL_CATEGORIES: ToolCategory[] = ["Atur Halaman", "Optimasi", "Konversi", "Keamanan"];

export function getTool(slug: string) {
  return TOOLS.find((tool) => tool.slug === slug);
}
