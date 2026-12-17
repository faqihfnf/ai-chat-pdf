import type { Metadata } from "next";
import HeaderFooterTool from "@/components/tools/header-footer/HeaderFooterTool";

export const metadata: Metadata = {
  title: "Header & Footer PDF | Pedeef",
  description: "Tambahkan teks header dan footer di setiap halaman PDF, lengkap dengan nomor halaman, langsung di browser tanpa upload.",
};

export default function HeaderFooterPage() {
  return <HeaderFooterTool />;
}
