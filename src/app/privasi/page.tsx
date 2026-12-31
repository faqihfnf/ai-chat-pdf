import type { Metadata } from "next";
import LegalPage, { ContactEmail, Section } from "@/components/legal/LegalPage";
import { BROWSER_TOOLS, listToolNames } from "@/lib/tools";
import { MAX_COMPRESS_PER_DAY } from "@/lib/upload-limits";

export const metadata: Metadata = {
  title: "Kebijakan Privasi | Pedeef",
  description: "Data apa yang disimpan Pedeef, ke mana dokumenmu dikirim, dan cara menghapusnya.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      intro="Halaman ini menjelaskan data apa yang disimpan Pedeef, layanan pihak ketiga mana yang ikut memproses dokumenmu, dan cara menghapusnya."
      other={{ href: "/ketentuan", label: "Ketentuan Layanan" }}
    >
      <Section title="Tools yang berjalan di browser">
        <p>
          {listToolNames(BROWSER_TOOLS)} diproses sepenuhnya di browser-mu. File yang kamu pilih tidak dikirim ke server Pedeef atau server mana pun, dan tools ini bisa dipakai tanpa akun.
        </p>
        <p>Kata sandi yang kamu ketik di Protect PDF dan Unlock PDF juga hanya dipakai di browser-mu. Kata sandi itu tidak dikirim dan tidak disimpan, jadi kami tidak bisa membantu memulihkannya.</p>
      </Section>

      <Section title="Data yang kami simpan">
        <ul>
          <li>
            <strong>Akun:</strong> nama, alamat email, dan foto profil jika kamu masuk dengan Google.
          </li>
          <li>
            <strong>Sesi masuk:</strong> alamat IP dan jenis browser, dipakai untuk menjaga sesi login tetap aman.
          </li>
          <li>
            <strong>Dokumen untuk chat:</strong> file PDF yang kamu unggah, teks yang dibaca dari PDF itu, dan representasi angka (embedding) dari teks tersebut untuk mencari bagian yang relevan.
          </li>
          <li>
            <strong>Riwayat chat:</strong> pertanyaanmu, jawaban AI, dan potongan teks dokumen yang dipakai sebagai sumber jawaban.
          </li>
          <li>
            <strong>Catatan pemakaian:</strong> waktu setiap pertanyaan (tanpa isinya) untuk menghitung kuota harian, serta nama dan ukuran file yang kamu kompres untuk menghitung batas {MAX_COMPRESS_PER_DAY} kompresi per hari.
          </li>
        </ul>
        <p>Kami tidak memakai analytics, iklan, atau pelacak pihak ketiga. Satu-satunya cookie adalah cookie sesi login. Pilihan mode terang atau gelap disimpan di browser-mu sendiri.</p>
      </Section>

      <Section title="Pihak ketiga yang memproses data">
        <ul>
          <li>
            <strong>Cloudflare R2</strong> menyimpan file PDF. File dienkripsi saat tersimpan (AES-256) dan dikirim lewat HTTPS.
          </li>
          <li>
            <strong>Neon</strong> menyimpan database: akun, teks dokumen, embedding, dan riwayat chat.
          </li>
          <li>
            <strong>LlamaParse</strong> membaca teks dan tabel dari PDF yang kamu unggah untuk chat. LlamaParse menyimpan cache file hingga 48 jam dan secara bawaan tidak memakai data pelanggan untuk melatih model.
          </li>
          <li>
            <strong>Sumopod</strong> menyediakan model AI untuk menjawab pertanyaan dan membuat embedding. Pertanyaanmu dan potongan teks dokumen yang relevan dikirim ke sana. Sumopod menyatakan data tidak dipakai
            untuk melatih model dan tidak disimpan.
          </li>
          <li>
            <strong>iLovePDF</strong> menjalankan Compress PDF. iLovePDF menyatakan file yang diunggah ke sistemnya dihapus otomatis setelah 2 jam.
          </li>
          <li>
            <strong>Resend</strong> mengirim email berisi link masuk.
          </li>
          <li>
            <strong>Google</strong> dipakai untuk masuk, hanya jika kamu memilih &ldquo;Lanjut dengan Google&rdquo;.
          </li>
          <li>
            <strong>Vercel</strong> menjalankan aplikasi ini dan mencatat log permintaan teknis.
          </li>
        </ul>
      </Section>

      <Section title="Berapa lama data disimpan">
        <ul>
          <li>Dokumen chat, teks, embedding, dan riwayat chat disimpan sampai kamu menghapusnya.</li>
          <li>File untuk Compress PDF dihapus dari penyimpanan kami dalam 1 hari. File asli dihapus segera setelah kompresi selesai.</li>
          <li>Data akun dan catatan pemakaian disimpan selama akunmu ada.</li>
        </ul>
      </Section>

      <Section title="Menghapus data">
        <ul>
          <li>
            <strong>Hapus dokumen</strong> dari daftar dokumen di halaman Chat. File PDF, teks, embedding, dan seluruh riwayat chat dokumen itu ikut terhapus dari server Pedeef.
          </li>
          <li>
            <strong>Hapus riwayat</strong> di panel chat menghapus semua pertanyaan dan jawaban satu dokumen, dokumennya tetap tersimpan.
          </li>
          <li>
            <strong>Hapus akun</strong> di menu akun (klik namamu di pojok kanan atas) menghapus akun beserta semua dokumen, file PDF, riwayat chat, dan sesi login. Demi keamanan, tombol ini hanya berlaku dalam 24 jam setelah kamu masuk; kalau lebih lama, kamu diminta masuk ulang dulu. Kalau ada kendala, kirim email ke <ContactEmail /> dari alamat email akunmu.
          </li>
        </ul>
        <p>Cache di LlamaParse dan file di iLovePDF dihapus oleh layanan itu sendiri sesuai waktu di atas.</p>
      </Section>

      <Section title="Perubahan kebijakan">
        <p>Jika kebijakan ini berubah, tanggal di bagian atas halaman ikut diperbarui. Pertanyaan tentang privasi bisa dikirim ke <ContactEmail />.</p>
      </Section>
    </LegalPage>
  );
}
