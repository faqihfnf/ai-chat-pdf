import type { Metadata } from "next";
import CropTool from "@/components/tools/crop/CropTool";

export const metadata: Metadata = {
  title: "Crop PDF | Pedeef",
  description: "Potong margin halaman PDF dengan menarik kotak atau mengisi ukuran dalam mm, langsung di browser tanpa upload.",
};

export default function CropPage() {
  return <CropTool />;
}
