import type { Metadata } from "next";
import CompressTool from "@/components/tools/compress/CompressTool";

export const metadata: Metadata = {
  title: "Compress PDF | Pedeef",
  description: "Perkecil ukuran file PDF dengan tiga tingkat kompresi. Perlu masuk.",
};

export default function CompressPage() {
  return <CompressTool />;
}
