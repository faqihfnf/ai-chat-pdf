import type { Metadata } from "next";
import MergeTool from "@/components/tools/merge/MergeTool";

export const metadata: Metadata = {
  title: "Merge PDF | Pedeef",
  description: "Gabungkan beberapa file PDF menjadi satu, langsung di browser tanpa upload.",
};

export default function MergePage() {
  return <MergeTool />;
}
