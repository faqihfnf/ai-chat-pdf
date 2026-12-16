import type { Metadata } from "next";
import WatermarkTool from "@/components/tools/watermark/WatermarkTool";

export const metadata: Metadata = {
  title: "Watermark PDF | Pedeef",
  description: "Tambahkan tanda air teks ke setiap halaman PDF dengan pratinjau langsung, tanpa upload.",
};

export default function WatermarkPage() {
  return <WatermarkTool />;
}
