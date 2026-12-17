import type { Metadata } from "next";
import SignTool from "@/components/tools/sign/SignTool";

export const metadata: Metadata = {
  title: "Tanda Tangan PDF | Pedeef",
  description: "Gambar, ketik, atau unggah tanda tangan lalu tempel di halaman PDF, langsung di browser tanpa upload.",
};

export default function SignPage() {
  return <SignTool />;
}
