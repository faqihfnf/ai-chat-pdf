import type { Metadata } from "next";
import FlattenTool from "@/components/tools/flatten/FlattenTool";

export const metadata: Metadata = {
  title: "Flatten PDF | Pedeef",
  description: "Kunci isian formulir PDF menjadi teks biasa supaya tidak bisa diubah lagi, langsung di browser tanpa upload.",
};

export default function FlattenPage() {
  return <FlattenTool />;
}
