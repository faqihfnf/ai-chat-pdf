import { ArrowDownUp, ClipboardCheck, Crop, FileCog, Signature, PanelTop, FileImage, ImageDown, FileMinus2, FileText, Hash, Image, Layers, Lock, Minimize2, Presentation, RotateCw, Scissors, Sheet, Stamp, Unlock, type LucideIcon } from "lucide-react";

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

// Tools that work today. Upcoming ones are in UPCOMING_TOOLS and have no page yet.
export const TOOLS: Tool[] = [
  { slug: "merge", name: "Merge PDF", category: "Atur Halaman", icon: Layers, desc: "Gabungkan beberapa file PDF menjadi satu dokumen utuh." },
  { slug: "split", name: "Split PDF", category: "Atur Halaman", icon: Scissors, desc: "Pisahkan rentang halaman tertentu menjadi file baru." },
  { slug: "compress", name: "Compress PDF", category: "Optimasi", icon: Minimize2, desc: "Perkecil ukuran file PDF. Perlu masuk.", needsSignIn: true },
  { slug: "rotate", name: "Rotate PDF", category: "Atur Halaman", icon: RotateCw, desc: "Putar orientasi halaman PDF 90°, 180°, atau 270°." },
  { slug: "watermark", name: "Watermark PDF", category: "Keamanan", icon: Stamp, desc: "Tambahkan tanda air teks pada setiap halaman dokumen." },
  { slug: "img-to-pdf", name: "Image to PDF", category: "Konversi", icon: Image, desc: "Gabungkan gambar JPG/PNG menjadi satu file PDF rapi." },
  { slug: "remove", name: "Remove Page", category: "Atur Halaman", icon: FileMinus2, desc: "Hapus halaman yang tidak diperlukan dari dokumen PDF." },
  { slug: "organize", name: "Organize PDF", category: "Atur Halaman", icon: ArrowDownUp, desc: "Urutkan ulang halaman PDF dengan seret dan lepas." },
  { slug: "crop", name: "Crop PDF", category: "Atur Halaman", icon: Crop, desc: "Potong margin halaman dengan menarik kotak atau mengisi ukuran dalam mm." },
  { slug: "pdf-to-jpg", name: "PDF to JPG", category: "Konversi", icon: FileImage, desc: "Ubah halaman PDF menjadi gambar JPG, satu file per halaman." },
  { slug: "pdf-to-png", name: "PDF to PNG", category: "Konversi", icon: ImageDown, desc: "Ubah halaman PDF menjadi gambar PNG yang tajam untuk teks dan diagram." },
  { slug: "page-numbers", name: "Page Numbers", category: "Atur Halaman", icon: Hash, desc: "Tambahkan nomor halaman di posisi dan format pilihanmu." },
  { slug: "header-footer", name: "Header & Footer", category: "Atur Halaman", icon: PanelTop, desc: "Tambahkan teks di atas dan bawah setiap halaman, bisa dengan nomor halaman." },
  { slug: "metadata", name: "Edit Metadata", category: "Optimasi", icon: FileCog, desc: "Ubah judul, penulis, subjek, dan kata kunci yang tersimpan di PDF." },
  { slug: "flatten", name: "Flatten PDF", category: "Optimasi", icon: ClipboardCheck, desc: "Kunci isian formulir menjadi teks biasa supaya tidak bisa diubah lagi." },
  { slug: "sign", name: "Sign PDF", category: "Keamanan", icon: Signature, desc: "Gambar, ketik, atau unggah tanda tangan lalu tempel di halaman mana saja." },
  { slug: "unlock", name: "Unlock PDF", category: "Keamanan", icon: Unlock, desc: "Buka PDF yang dikunci kata sandi atau dibatasi cetak dan salin." },
  { slug: "protect", name: "Protect PDF", category: "Keamanan", icon: Lock, desc: "Kunci PDF dengan kata sandi. Kata sandinya tidak pernah meninggalkan browser-mu." },
];

export type UpcomingTool = Omit<Tool, "slug" | "needsSignIn"> & { id: string };

// Shown in the tools directory with a "Segera" label. Not links: there is nothing to open yet.
export const UPCOMING_TOOLS: UpcomingTool[] = [
  { id: "word", name: "PDF to Word", category: "Konversi", icon: FileText, desc: "Konversi PDF menjadi dokumen DOCX yang bisa diedit." },
  { id: "excel", name: "PDF to Excel", category: "Konversi", icon: Sheet, desc: "Ekstrak tabel PDF ke lembar kerja spreadsheet." },
  { id: "ppt", name: "PDF to PowerPoint", category: "Konversi", icon: Presentation, desc: "Ubah halaman PDF menjadi slide presentasi." },
];

export const TOOL_CATEGORIES: ToolCategory[] = ["Atur Halaman", "Optimasi", "Konversi", "Keamanan"];

/** Tools that run fully in the browser, without an account. */
export const BROWSER_TOOLS = TOOLS.filter((tool) => !tool.needsSignIn);

/** "Merge, Split, dan Rotate". */
export function listToolNames(tools: Tool[]) {
  const names = tools.map((tool) => tool.name);
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")}, dan ${names[names.length - 1]}`;
}

export function getTool(slug: string) {
  return TOOLS.find((tool) => tool.slug === slug);
}
