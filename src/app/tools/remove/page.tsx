import type { Metadata } from "next";
import RemoveTool from "@/components/tools/remove/RemoveTool";

export const metadata: Metadata = {
  title: "Remove Page | Pedeef",
  description: "Hapus halaman yang tidak diperlukan dari PDF, langsung di browser tanpa upload.",
};

export default function RemovePage() {
  return <RemoveTool />;
}
