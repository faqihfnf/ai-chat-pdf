import type { Metadata } from "next";
import ImageToPdfTool from "@/components/tools/img-to-pdf/ImageToPdfTool";

export const metadata: Metadata = {
  title: "Image to PDF | Pedeef",
  description: "Gabungkan gambar JPG dan PNG menjadi satu PDF, langsung di browser tanpa upload.",
};

export default function ImageToPdfPage() {
  return <ImageToPdfTool />;
}
