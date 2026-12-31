import type { Metadata } from "next";
import Link from "next/link";
import StatusPage from "@/components/layout/StatusPage";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Halaman tidak ditemukan | Pedeef" };

export default function NotFound() {
  return (
    <StatusPage
      chip="hlm. 404"
      title="Halaman ini tidak ada"
      actions={
        <>
          <Button asChild>
            <Link href="/">Ke Beranda</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/tools">Lihat Tools PDF</Link>
          </Button>
        </>
      }
    >
      <p>Mungkin link-nya salah ketik, atau halamannya sudah dipindahkan.</p>
    </StatusPage>
  );
}
