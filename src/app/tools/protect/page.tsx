import type { Metadata } from "next";
import ProtectTool from "@/components/tools/protect/ProtectTool";

export const metadata: Metadata = {
  title: "Protect PDF | Pedeef",
  description: "Kunci PDF dengan kata sandi (AES-256), langsung di browser tanpa upload.",
};

export default function ProtectPage() {
  return <ProtectTool />;
}
