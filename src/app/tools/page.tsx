import type { Metadata } from "next";
import ToolsDirectory from "@/components/tools/ToolsDirectory";

export const metadata: Metadata = {
  title: "Tools PDF | Pedeef",
  description: "Gabung, pisah, putar, hapus halaman, watermark, gambar ke PDF, dan kompres PDF.",
};

export default function ToolsPage() {
  return <ToolsDirectory />;
}
