import { Plus } from "lucide-react";
import { BROWSER_TOOLS, listToolNames } from "@/lib/tools";
import { MAX_COMPRESS_PER_DAY, MAX_DOCUMENTS_PER_USER, MAX_MESSAGES_PER_DAY, MAX_PARSE_PAGES, MAX_PDF_SIZE_MB } from "@/lib/upload-limits";

const FAQS = [
  {
    q: "Apakah PDF hasil scan atau foto bisa dibaca oleh Pedeef?",
    a: `Bisa. Pedeef memakai LlamaParse untuk membaca teks, tabel, dan tulisan di halaman hasil scan atau foto sebelum mengindeksnya per halaman. Yang dibaca adalah ${MAX_PARSE_PAGES} halaman pertama setiap dokumen.`,
  },
  {
    q: "Apakah saya harus masuk akun untuk menggunakan PDF Tools?",
    a: `Untuk ${BROWSER_TOOLS.length} tools tidak perlu: ${listToolNames(BROWSER_TOOLS)} diproses di browser-mu tanpa login. Compress perlu masuk karena diproses di server (maksimal ${MAX_COMPRESS_PER_DAY} kali per hari). Chat PDF juga perlu masuk agar dokumen dan riwayat chat tersimpan privat.`,
  },
  {
    q: "Berapa batas pemakaian gratis?",
    a: `Kamu bisa menyimpan sampai ${MAX_DOCUMENTS_PER_USER} dokumen sekaligus, ukuran maksimal ${MAX_PDF_SIZE_MB} MB per file, dan mengajukan ${MAX_MESSAGES_PER_DAY} pertanyaan per hari (dihitung dari 24 jam terakhir). Untuk menambah dokumen baru, hapus salah satu dokumen lama. Tanpa kartu kredit.`,
  },
  {
    q: "Bagaimana jika jawaban yang saya tanyakan tidak ada di dokumen?",
    a: "Pedeef hanya menjawab berdasarkan isi dokumen yang diunggah. Jika informasinya tidak ditemukan di halaman mana pun, Pedeef akan bilang terus terang, alih-alih mengarang jawaban.",
  },
];

export default function Faq() {
  return (
    <section aria-labelledby="faq-title" className="mx-auto max-w-6xl border-b border-line px-4 py-16 sm:px-6 sm:py-20">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <p className="mb-1.5 font-mono text-[11px] font-semibold tracking-wider text-brand-ink uppercase">FAQ</p>
          <h2 id="faq-title" className="mb-2 text-2xl font-extrabold text-ink sm:text-[30px]">
            Pertanyaan yang sering diajukan
          </h2>
          <p className="text-sm leading-relaxed text-ink-2">Hal penting seputar format dokumen, privasi, dan batas pemakaian gratis.</p>
        </div>

        <div className="divide-y divide-line border-y border-line lg:col-span-8">
          {FAQS.map((faq, index) => (
            <details key={faq.q} open={index === 0} className="group">
              <summary className="flex min-h-11 list-none items-center justify-between gap-4 py-5 text-left [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-bold text-ink transition-colors group-hover:text-brand-ink sm:text-[15px]">{faq.q}</span>
                <Plus className="size-4 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="pr-8 pb-5 text-sm leading-relaxed text-ink-2">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
