import type { Metadata } from "next";
import MetadataTool from "@/components/tools/metadata/MetadataTool";

export const metadata: Metadata = {
  title: "Edit Metadata PDF | Pedeef",
  description: "Ubah judul, penulis, subjek, dan kata kunci PDF langsung di browser tanpa upload.",
};

export default function MetadataPage() {
  return <MetadataTool />;
}
