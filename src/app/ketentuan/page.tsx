import type { Metadata } from "next";
import LegalPage, { ContactEmail, Section } from "@/components/legal/LegalPage";
import { MAX_COMPRESS_PER_DAY, MAX_DOCUMENTS_PER_USER, MAX_MESSAGES_PER_DAY, MAX_PARSE_PAGES, MAX_PDF_SIZE_MB } from "@/lib/upload-limits";

export const metadata: Metadata = {
  title: "Ketentuan Layanan | Pedeef",
  description: "Aturan pemakaian Pedeef: batas gratis, tanggung jawab atas dokumen, dan keterbatasan jawaban AI.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Ketentuan Layanan"
      intro="Dengan memakai Pedeef, kamu setuju dengan ketentuan di bawah ini. Bahasanya sengaja dibuat singkat."
      other={{ href: "/privasi", label: "Kebijakan Privasi" }}
    >
      <Section title="Layanan dan batas pemakaian">
        <p>Pedeef gratis dipakai dengan batas berikut:</p>
        <ul>
          <li>
            Chat PDF perlu akun. Kamu bisa menyimpan sampai {MAX_DOCUMENTS_PER_USER} dokumen dan mengirim {MAX_MESSAGES_PER_DAY} pertanyaan dalam 24 jam.
          </li>
          <li>
            File untuk chat maksimal {MAX_PDF_SIZE_MB} MB dan {MAX_PARSE_PAGES} halaman.
          </li>
          <li>Compress PDF perlu akun, dengan batas {MAX_COMPRESS_PER_DAY} file dalam 24 jam.</li>
          <li>Tools lain bisa dipakai tanpa akun dan berjalan di browser-mu.</li>
        </ul>
        <p>Batas ini bisa berubah. Perubahannya akan terlihat di aplikasi.</p>
      </Section>

      <Section title="Jawaban AI bisa salah">
        <p>
          Jawaban dibuat oleh model AI dari bagian dokumen yang dianggap paling relevan. Jawaban bisa keliru, tidak lengkap, atau salah menafsirkan isi dokumen. Selalu periksa halaman sumber yang disebut sebelum
          memakai jawaban untuk keputusan penting. Pedeef bukan pengganti nasihat hukum, medis, keuangan, atau profesional lainnya.
        </p>
      </Section>

      <Section title="Dokumenmu">
        <ul>
          <li>Dokumen tetap milikmu. Pedeef hanya memprosesnya untuk menjalankan fitur yang kamu pakai, seperti dijelaskan di Kebijakan Privasi.</li>
          <li>Unggah hanya dokumen yang boleh kamu proses. Kamu bertanggung jawab atas isi dokumen yang kamu unggah.</li>
          <li>Jangan unggah konten yang melanggar hukum, termasuk konten yang melanggar hak cipta atau data pribadi orang lain tanpa izin.</li>
        </ul>
      </Section>

      <Section title="Pemakaian yang tidak diizinkan">
        <ul>
          <li>Mencoba mengakses dokumen atau akun milik orang lain.</li>
          <li>Mengakali batas pemakaian, misalnya dengan banyak akun atau permintaan otomatis.</li>
          <li>Mengganggu, membebani, atau mencoba membobol layanan.</li>
        </ul>
        <p>Akun yang melanggar ketentuan ini bisa dibatasi atau dihapus.</p>
      </Section>

      <Section title="Ketersediaan dan tanggung jawab">
        <p>
          Pedeef disediakan apa adanya. Kami berusaha menjaga layanan tetap berjalan, tetapi tidak menjamin layanan selalu tersedia atau bebas kesalahan. Fitur bisa berubah atau dihentikan. Simpan salinan dokumen
          pentingmu sendiri. Sejauh diizinkan hukum, Pedeef tidak bertanggung jawab atas kerugian yang timbul dari pemakaian layanan ini.
        </p>
      </Section>

      <Section title="Hukum dan kontak">
        <p>
          Ketentuan ini tunduk pada hukum Republik Indonesia. Pertanyaan tentang ketentuan ini bisa dikirim ke <ContactEmail />.
        </p>
      </Section>
    </LegalPage>
  );
}
