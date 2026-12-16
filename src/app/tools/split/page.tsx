import type { Metadata } from "next";
import SplitTool from "@/components/tools/split/SplitTool";

export const metadata: Metadata = {
  title: "Split PDF | Pedeef",
  description: "Ambil halaman tertentu atau pisahkan PDF per rentang, langsung di browser tanpa upload.",
};

export default function SplitPage() {
  return <SplitTool />;
}
