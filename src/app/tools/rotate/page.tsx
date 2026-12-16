import type { Metadata } from "next";
import RotateTool from "@/components/tools/rotate/RotateTool";

export const metadata: Metadata = {
  title: "Rotate PDF | Pedeef",
  description: "Putar halaman PDF satu per satu atau sekaligus, langsung di browser tanpa upload.",
};

export default function RotatePage() {
  return <RotateTool />;
}
