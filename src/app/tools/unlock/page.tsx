import type { Metadata } from "next";
import UnlockTool from "@/components/tools/unlock/UnlockTool";

export const metadata: Metadata = {
  title: "Unlock PDF | Pedeef",
  description: "Buka PDF berkata sandi atau lepas batasan cetak dan salin, langsung di browser tanpa upload.",
};

export default function UnlockPage() {
  return <UnlockTool />;
}
