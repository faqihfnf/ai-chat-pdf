import type { Metadata } from "next";
import PdfToImageTool from "@/components/tools/pdf-to-image/PdfToImageTool";

export const metadata: Metadata = {
  title: "PDF to PNG | Pedeef",
  description: "Ubah halaman PDF menjadi gambar PNG yang tajam untuk teks dan diagram, langsung di browser tanpa upload.",
};

export default function PdfToPngPage() {
  return <PdfToImageTool format="png" />;
}
