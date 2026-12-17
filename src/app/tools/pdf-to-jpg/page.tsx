import type { Metadata } from "next";
import PdfToImageTool from "@/components/tools/pdf-to-image/PdfToImageTool";

export const metadata: Metadata = {
  title: "PDF to JPG | Pedeef",
  description: "Ubah halaman PDF menjadi gambar JPG kualitas sedang atau tinggi, langsung di browser tanpa upload.",
};

export default function PdfToJpgPage() {
  return <PdfToImageTool format="jpg" />;
}
