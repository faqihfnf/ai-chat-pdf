import { EyeOff, Lock, Trash2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Each claim is checked: R2 encrypts objects with AES-256 and is only reached over HTTPS;
// Sumopod and LlamaParse state they do not train on customer data; deleting a document
// removes the R2 object, its chunks, and its messages (foreign keys cascade).
const POINTS: { icon: LucideIcon; label: string; title: string; text: string }[] = [
  {
    icon: Lock,
    label: "HTTPS · AES-256",
    title: "Terenkripsi & Terisolasi",
    text: "PDF dikirim lewat HTTPS dan disimpan terenkripsi AES-256 di Cloudflare R2. Hanya akunmu yang bisa membukanya.",
  },
  {
    icon: EyeOff,
    label: "Zero Training",
    title: "Tidak dipakai melatih AI",
    text: "Penyedia AI kami, Sumopod dan LlamaParse, menyatakan tidak memakai isi dokumen untuk melatih model.",
  },
  {
    icon: Trash2,
    label: "Kontrol Penuh",
    title: "Hapus permanen kapan saja",
    text: "Sekali klik hapus, file asli, teks yang sudah dibaca, dan riwayat chat-nya langsung dihapus dari server Pedeef.",
  },
];

export default function Privacy() {
  return (
    <section aria-labelledby="privasi-title" className="mx-auto max-w-6xl border-b border-line px-4 py-16 sm:px-6 sm:py-20">
      <div className="mb-10 max-w-xl">
        <p className="mb-1.5 font-mono text-[11px] font-semibold tracking-wider text-brand-ink uppercase">Privasi &amp; Keamanan</p>
        <h2 id="privasi-title" className="mb-2 text-2xl font-extrabold text-ink sm:text-[30px]">
          Dokumenmu tetap milikmu.
        </h2>
        <p className="text-sm leading-relaxed text-ink-2">Begini dokumenmu disimpan, diproses, dan dihapus.</p>
      </div>

      <div className="grid grid-cols-1 divide-y divide-line border-y border-line md:grid-cols-3 md:divide-x md:divide-y-0">
        {POINTS.map((point, index) => (
          <div key={point.title} className={cn("py-6 md:py-7", index === 0 ? "md:pr-8" : index === 1 ? "md:px-8" : "md:pl-8")}>
            <div className="mb-3 flex items-center gap-2.5">
              <div aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg border border-brand-line bg-brand-soft text-brand-ink">
                <point.icon className="size-4" />
              </div>
              <span className="font-mono text-[10px] tracking-wider text-ink-3 uppercase">{point.label}</span>
            </div>
            <h3 className="mb-1.5 text-base font-bold text-ink">{point.title}</h3>
            <p className="text-sm leading-relaxed text-ink-2">{point.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
