import type { Metadata } from "next";
import OrganizeTool from "@/components/tools/organize/OrganizeTool";

export const metadata: Metadata = {
  title: "Organize PDF | Pedeef",
  description: "Urutkan ulang halaman PDF dengan seret dan lepas, langsung di browser tanpa upload.",
};

export default function OrganizePage() {
  return <OrganizeTool />;
}
