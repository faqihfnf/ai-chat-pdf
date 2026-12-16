import type { Metadata } from "next";
import PageNumbersTool from "@/components/tools/page-numbers/PageNumbersTool";

export const metadata: Metadata = {
  title: "Page Numbers | Pedeef",
  description: "Tambahkan nomor halaman ke PDF dengan posisi, format, dan nomor awal pilihanmu, langsung di browser tanpa upload.",
};

export default function PageNumbersPage() {
  return <PageNumbersTool />;
}
