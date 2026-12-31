# Rencana Revamp AI Chat PDF

Tujuan: menghidupkan kembali project ini sampai siap deploy dengan stack baru, dan menutup celah keamanan yang ditemukan saat audit.

## Aturan kerja

- Satu baris checklist = satu commit, langsung di-push ke `main`.
- Setiap commit mencentang barisnya sendiri di file ini.
- Sebelum commit: `tsc --noEmit` dan lint harus lolos. Di akhir setiap fase: `next build` harus lolos.
- Pesan commit memakai format Conventional Commits dalam bahasa Inggris.
- Vercel baru disambungkan ke repo di Fase 8, supaya push di tengah migrasi tidak memicu deploy yang gagal.
- Tanda **Checkpoint** berarti pekerjaan berhenti sampai `.env` diisi dan fitur dites bersama.

## Keputusan stack

| Bagian | Sebelum | Sesudah | Alasan singkat |
|---|---|---|---|
| Framework | Next.js 15.3 | Next.js 16 | Versi terbaru. `middleware` menjadi `proxy`, `next lint` dihapus |
| Database | Supabase Postgres + Prisma | Neon + Drizzle | Tipe `vector` dan `cosineDistance` bawaan di Drizzle, lebih ringan untuk serverless |
| Auth | Clerk | Better Auth (magic link + Google) | Data user ada di database sendiri |
| Email | - | Resend | Untuk mengirim magic link |
| Storage | Supabase Storage (bucket publik) | Cloudflare R2 (bucket private) | Upload langsung dari browser lewat presigned URL, tanpa biaya egress |
| LLM | Gemini via LangChain | Sumopod via Vercel AI SDK | API kompatibel OpenAI, mendukung streaming |
| Model chat | gemini-2.5-flash | `seed-2-0-lite` (bisa diganti lewat `AI_CHAT_MODEL`) | |
| Embedding | text-embedding-004 (768 dimensi) | `text-embedding-3-small` (1536 dimensi) | Tersedia di Sumopod |
| Parsing / OCR | LangChain PDFLoader (tanpa OCR) | LlamaParse v2 | PDF hasil scan bisa dibaca |
| Vector DB | Pinecone | pgvector di Neon | Satu layanan lebih sedikit, data chunk ikut terhapus saat chat dihapus |
| Deploy | - | Vercel | Mendukung Next.js tanpa konfigurasi tambahan, durasi fungsi cukup panjang untuk proses ingest |

## Fase 0: Bersih-bersih

- [x] `docs: add revamp plan`
- [x] `chore: ignore .vscode and add .env.example`
- [x] `chore: remove unused dependencies`. Yang dihapus: axios, form-data, jsonwebtoken, multer, pdf2pic, react-pdf, sharp, mini-svg-data-uri, svix, @ilovepdf/ilovepdf-nodejs, @google/generative-ai, beserta `@types/*` terkait. `jszip` tetap dipertahankan karena dipakai fitur split. `pdf-parse` juga dipertahankan karena dibutuhkan `PDFLoader` milik LangChain, dan baru dihapus di Fase 5.
- [x] `fix: import motion from motion/react instead of framer-motion`. Ada 4 file yang perlu diubah.

## Fase 1: Next.js 16

- [x] `chore: upgrade next, react and eslint-config-next to v16`. Versi akhir: Next 16.5.1 dan React 19.3.1. `@clerk/nextjs` tetap di v6 (6.39.12), yang sudah mendukung Next 16, sampai Clerk dihapus di Fase 3.
- [x] `refactor: rename middleware.ts to proxy.ts`
- [x] `chore: replace next lint with eslint cli`
- [x] `fix: resolve react-hooks lint errors from next 16 upgrade`. Ada 9 error dari aturan React Compiler di ModeToggle, cover, dan PdfFileManager.
- [x] `fix(tools): rename PDFFileManager.tsx to match its imports` (tambahan). Di git file ini tercatat sebagai `PDFFileManager.tsx`, sedangkan import-nya memakai `PdfFileManager`, sehingga build di Linux/Vercel akan gagal. Pemeriksaan semua import dan aset tidak menemukan kasus lain.
- [x] `fix(tools): derive PdfFileManager file list from props` (tambahan). Isi perbaikan lint yang tertinggal dari commit sebelumnya akibat beda huruf besar-kecil nama file.

## Fase 2: Neon + Drizzle

Yang perlu disiapkan: project Neon, lalu isi `DATABASE_URL`.

- [x] `feat(db): add drizzle orm with neon serverless driver`
- [x] `feat(db): add auth tables schema`. Tabelnya: user, session, account, verification.
- [x] `feat(db): add chats and messages schema`
- [x] `feat(db): add document_chunks table with pgvector`. Memakai `vector(1536)` dengan index HNSW cosine.
- [x] `chore(db): generate initial migration with pgvector extension`. File: `drizzle/0000_enable_pgvector.sql` (custom) dan `drizzle/0001_init_schema.sql`.

**Checkpoint:** jalankan migrasi ke Neon. ✅ Selesai. Neon berada di region ap-southeast-1 dengan pgvector 0.8.7. Ketujuh tabel dan index HNSW sudah terbentuk, dan 2 migrasi sudah diterapkan.

## Fase 3: Better Auth

Yang perlu disiapkan:
- `BETTER_AUTH_SECRET`
- `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`
- `RESEND_API_KEY` (opsional saat development, karena link akan dicetak di terminal)

- [x] `feat(auth): add better-auth server config with drizzle adapter`
- [x] `feat(auth): mount handler at /api/auth/[...all]`
- [x] `feat(auth): send magic link email via resend`. Link berlaku 10 menit. Kalau `RESEND_API_KEY` belum diisi, link dicetak di terminal (hanya saat development). Alur end-to-end sudah dites ke Neon.
- [x] `feat(auth): add auth client and sign-in page with google and magic link`. Halaman `/sign-in`, dengan `callbackURL` dibatasi ke path relatif (anti open redirect).
- [x] `feat(auth): replace clerk ui in navbar and hero`. Termasuk menu user (avatar + sign out) dan penghapusan `ClerkProvider`.
- [x] `refactor(api): move chat and message routes to drizzle and better-auth session`. Urutan ditukar: route harus lepas dari `auth()` Clerk dulu sebelum proxy Clerk diganti.
- [x] `fix(api): enforce ownership checks on chat and message routes`. Semua route chat/message wajib session dan memfilter `userId`. Chat milik orang lain dijawab 404. Role pesan dari client selalu `user`. Sudah dites dengan dua user.
- [x] `feat(auth): guard dashboard via proxy cookie check and server session`. Proxy hanya mengecek cookie (tanpa query DB) dan mengarahkan ke `/sign-in?callbackURL=...`. Layout dashboard memverifikasi session ke DB, sehingga cookie palsu tetap ditolak.
- [x] `fix(upload): enforce document limit and pdf validation on server`. Maksimal 3 dokumen per user, 10 MB, dan wajib PDF asli (dicek dari magic bytes `%PDF-`). Batas body Vercel 4,5 MB baru teratasi di Fase 4 lewat upload presigned ke R2.
- [x] `chore: remove clerk and prisma`. Paket `@clerk/nextjs`, `prisma`, `@prisma/client`, folder `prisma/`, `src/lib/prisma.ts`, dan script `prisma:generate` dihapus. Build lolos.

**Checkpoint:** tes login Google, login magic link, dan logout.

## Fase 4: Cloudflare R2

Yang perlu disiapkan:
- Bucket private dan API token (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`)
- Aturan CORS untuk `http://localhost:3000`: method `PUT` dan `GET`, header `Content-Type`

- [x] `feat(storage): add r2 client with presigned url helpers`. Checksum CRC32 bawaan SDK dimatikan (`WHEN_REQUIRED`) karena merusak PUT presigned, dan `content-type` dipaksa ikut ditandatangani.
- [x] `feat(api): create chat and return presigned upload url`. `POST /api/chat` memvalidasi metadata file, membuat chat berstatus `uploading`, lalu mengembalikan presigned PUT (10 menit). Chat `uploading` yang lebih dari 15 menit dibersihkan otomatis sehingga tidak memakan kuota.
- [x] `feat(dashboard): upload pdf directly from browser to r2`. Proses ingest yang lama sementara membaca file dari R2. Namespace Pinecone memakai `chat.id`. `POST /api/chat/[id]/complete` mengecek ukuran dan header `%PDF-` di R2 lalu menjalankan ingest. Upload di FileUpload dan ChatSidebar memakai hook `useUploadPdf`. Hapus chat juga menghapus objek R2. Route `/api/upload` dihapus.
- [x] `feat(chat): show pdf preview via short-lived signed url`. Signed GET berlaku 15 menit. Query halaman chat memakai `staleTime` 10 menit dan tidak refetch saat fokus, supaya viewer tidak reload terus.
- [x] `chore: remove supabase`. Build lolos.

**Checkpoint:** tes upload, preview PDF, dan hapus chat.

## Fase 5: Sumopod + pgvector + LlamaParse

Yang perlu disiapkan: `SUMOPOD_API_KEY` dan `LLAMA_CLOUD_API_KEY`.

- [x] `feat(ai): add sumopod provider via ai sdk`. AI SDK v7 dengan `@ai-sdk/openai-compatible`. Provider dibuat saat pertama dipakai, jadi build tetap jalan tanpa key.
- [x] `feat(rag): add markdown-aware text chunker`. Maksimal 1500 karakter dengan overlap 200. Tabel tidak dipotong di tengah baris, heading section diulang di setiap chunk, dan chunk tidak melintasi halaman.
- [x] `feat(rag): embed chunks in batches into pgvector`. Batch berisi 64 chunk, dengan 2 request paralel. Dimensi dicek 1536. Chunk lama milik chat dihapus dulu, jadi ingest ulang tidak membuat duplikat. Sudah dites live ke Sumopod dan Neon: 51 chunk dalam 5,4 detik.
- [x] `feat(rag): retrieve top-k chunks scoped to chat`. Pencarian exact lewat CTE `MATERIALIZED` per chat (k=8, similarity ≥ 0,25), supaya filter chat tidak memangkas hasil HNSW. Sudah dites live: jawaban relevan selalu di urutan pertama, lintas bahasa juga, dan tidak ada kebocoran antar chat.
- [x] `feat(ingest): parse pdf with llamaparse with page cap`. API v2 memakai `source_url`, maksimal 50 halaman, dan tabel keluar sebagai tabel markdown. Tier bisa diatur lewat `LLAMA_PARSE_TIER` (default `cost_effective`). Sudah dites live: PDF 10 halaman selesai dalam 71 detik.
- [x] `feat(ingest): track document status and advance ingestion on poll`. Route `complete` memulai job LlamaParse lalu langsung kembali (202). `GET /api/chat/[id]/status` memajukan ingest. Klaimnya atomik dengan mengosongkan `parseJobId`, dan indexing yang macet lebih dari 5 menit ditandai `failed`. Route response sekarang memakai pgvector. Sudah dites live: dari 3 poll paralel hanya 1 yang meng-index (34 chunk, tanpa duplikat), dan hapus chat ikut menghapus chunk.
- [x] `feat(dashboard): show processing state until document is ready`. Hook `useChatStatus` mem-poll setiap 3 detik sampai status `ready` atau `failed`. Input chat terkunci selama dokumen diproses. Setelah upload, pengguna langsung dibawa ke halaman chat. Sidebar menampilkan ikon proses dan gagal.
- [x] `chore: remove pinecone, langchain, gemini and pdf-parse`. Route response sementara memakai `generateText` dari Sumopod (streaming menyusul di Fase 6). Sudah dites live end-to-end: jawabannya benar dan menyebut halamannya.

**Checkpoint:** tes dengan satu PDF biasa dan satu PDF hasil scan. Sudah diverifikasi langsung ke LlamaParse: laporan 10 halaman (teks + tabel) dan PDF berisi gambar hasil scan (OCR terbaca utuh). Upload lewat R2 dari browser belum dites karena kredensial R2 belum ada.

## Fase 6: Chat

- [x] `feat(chat): stream answers and persist messages server-side`. `POST /api/chat/[id]/messages`: pesan user disimpan sebelum generate, jawaban disimpan di `onEnd`, dan `consumeStream` menjaga jawaban tetap tersimpan walaupun client terputus. Reasoning `seed-2-0` disetel `minimal` lewat `AI_REASONING_EFFORT`, sehingga token pertama turun dari sekitar 12 detik menjadi sekitar 3 detik. Isi dokumen dibungkus `<document>` sebagai data (anti prompt injection). Sudah dites live.
- [x] `feat(chat): include recent conversation history in prompt`. Memakai 10 pesan terakhir, masing-masing maksimal 2000 karakter. Pertanyaan lanjutan pendek (≤ 80 karakter) dicari bersama pertanyaan sebelumnya. Sudah dites live: "kalau tahun 2023?" dijawab benar.
- [x] `refactor(chat): switch chat ui to usechat streaming`. Client hanya mengirim pesan terakhir. Riwayat dimuat dari `GET /api/chat/[id]/messages`. Ada tombol stop, dan error dari API tampil sebagai toast. Route `/api/message/*` dihapus. Sudah dites dengan `DefaultChatTransport` asli ke dev server.
- [x] `fix(chat): render messages with react-markdown`. Ini menutup celah XSS dari `dangerouslySetInnerHTML`. HTML mentah dibuang dan gambar tidak dirender (mencegah kebocoran data lewat URL gambar dari prompt injection). Pesan user ditampilkan apa adanya. Sudah dites dengan payload `<script>`, `onerror`, `javascript:`, dan gambar ke URL penyerang.
- [x] `feat(chat): add daily message limit per user`. 50 pertanyaan per 24 jam bergulir (tidak bergantung zona waktu), dihitung lintas semua dokumen user. Melebihi batas mendapat 429, dan pesannya tampil di toast. Sudah dites live.
- [x] `fix(ai): send reasoning effort only to seed models` (tambahan). `reasoning_effort: "minimal"` hanya dikirim untuk model `seed-*`. Model lain hanya mendapat parameter ini kalau `AI_REASONING_EFFORT` diisi, supaya mengganti `AI_CHAT_MODEL` tidak membuat request ditolak.

## Fase 7: PDF Tools

- [x] `refactor(tools): let usepdfprocessor run a local processing function`
- [x] `feat(tools): merge pdf in the browser`
- [x] `feat(tools): split pdf in the browser`
- [x] `feat(tools): rotate pdf in the browser`
- [x] `feat(tools): remove pages in the browser`. Sekaligus memperbaiki dua bug route lama: rentang "5-7" hanya menghapus halaman 5, dan nomor ganda ("1,1") menghapus dua halaman.
- [x] `feat(tools): watermark pdf in the browser`
- [x] `feat(tools): convert images to pdf in the browser`
- [x] `refactor(tools): delete server-side pdf-lib routes`
- [x] `feat(db): add tool_runs table for the compress daily limit` (tambahan).
- [x] `feat(tools): compress via r2 and ilovepdf with login and daily limit`. Browser meng-upload PDF ke R2 (`tmp/<user>/<run>/input.pdf`). iLovePDF mengambil file itu sendiri lewat presigned URL (`cloud_file`), jadi batas body 4,5 MB Vercel tidak berlaku. Hasilnya disimpan ke R2 lalu diunduh browser, sehingga CORS R2 juga perlu `GET`. Batasnya 10 per 24 jam bergulir, dan run yang gagal tidak dihitung. Run diklaim secara atomik sehingga submit ganda tidak memakai kredit dua kali. Hanya `ILOVEPDF_PUBLIC_KEY` yang dipakai. Belum dites live karena kredensial R2 dan iLovePDF belum ada; urutan request iLovePDF sudah dites dengan fetch tiruan.
- [x] `refactor(tools): drop duplicate usepdfprocessorapi hook`

## Fase 8: Hardening & deploy

- [x] `feat: validate environment variables with zod`. Skema ada di `src/env.ts` dan di-import oleh `next.config.ts`, sehingga `next dev` dan `next build` langsung gagal dengan daftar variabel yang kurang atau salah format. Nilai kosong dianggap belum diisi. `RESEND_API_KEY` wajib di production. `ILOVEPDF_PUBLIC_KEY` opsional: tanpa key, compress membalas 503. `SKIP_ENV_VALIDATION=1` untuk melewati pengecekan.
- [x] `fix(api): return safe error messages instead of raw errors`. Tiga route yang masih mengirim objek error mentah (bisa memuat query SQL dari Neon) sekarang membalas pesan tetap. Respons chat hanya berisi field publik lewat `toPublicChat`, tanpa `fileKey`, `userId`, atau `parseJobId`. Log memakai `console.error` dengan konteks. Sekaligus dites: compress live lewat R2 dan iLovePDF berhasil (3,26 MB menjadi 180 KB).
- [x] `perf: trim unused font weights`. Inter dihapus: `<body>` memasang Inter dan Poppins sekaligus, dan aturan Poppins muncul belakangan di CSS, jadi Inter diunduh tapi tidak pernah tampil. Poppins dipangkas dari 9 weight menjadi 400–800, sesuai class yang dipakai.
- [x] `docs: rewrite readme with setup and deploy guide`
- [x] `chore: rename the app to pedeef` (tambahan). Nama lama (idief, Pidief, ChatPDF, AI Chat PDF) diganti Pedeef di navbar, judul halaman, landing page, email magic link, README, `.env.example`, dan nama package. Screenshot `public/showcase.jpg` dan `public/tools.jpg` masih memakai branding lama dan perlu diambil ulang.

### Langkah deploy (manual, tanpa commit)

1. Buat project Vercel dan sambungkan ke repo.
2. Isi semua env vars di Vercel.
3. Jalankan migrasi ke database Neon production.
4. Di Google Cloud Console, tambahkan redirect URI production: `https://<domain>/api/auth/callback/google`.
5. Verifikasi domain di Resend, lalu ganti `EMAIL_FROM`.
6. Di R2, tambahkan origin production ke CORS dan buat lifecycle rule yang menghapus prefix `tmp/` setelah 1 hari.
7. Lakukan smoke test: login, upload, chat, semua tools.

## Fase 9: Redesign UI (dari prototype `docs/pefeef.html`)

Prototype adalah acuan tampilan dan alur, bukan kode yang disalin: isinya Tailwind CDN dan JavaScript manual, sedangkan aplikasinya Next.js 16 + Tailwind 4 + komponen React. Setiap halaman dibangun ulang sebagai komponen, memakai data asli dari API.

Aturan tambahan untuk fase ini:

- Antislop mode during. Setiap PR halaman diakhiri Delivery Gate (kontras AA, keyboard, mobile 360 px, light dan dark).
- Tidak ada klaim, angka, atau dokumen contoh yang tidak nyata. Angka batas diambil dari `src/lib/upload-limits.ts` dan `src/lib/usage-limits.ts`, bukan ditulis ulang.
- Tools yang belum ada tidak ditampilkan.

### Keputusan (16 Desember 2026)

- Semua bagian dan gaya prototype dipertahankan, termasuk latar titik-titik di hero, "Cara kerjanya" yang beranimasi, label bergaya kode, ikon di kartu, tab skenario, dan banner penutup. Ini pilihan pemilik walaupun antislop menandainya.
- Animasi yang berjalan terus tetap ikut aturan aksesibilitas: berhenti saat `prefers-reduced-motion`, dan ada tombol jeda karena bergerak lebih dari 5 detik.
- Font: Plus Jakarta Sans untuk semua teks. JetBrains Mono hanya untuk label bergaya kode yang dipertahankan.
- Tidak ada dokumen contoh. Dibuang: baris "Atau coba contoh" di hero, tombol "Coba dengan file contoh" di halaman tool, dan "+ Tambah PDF Contoh" di sidebar chat.
- Tools yang belum ada tetap tampil sebagai kartu "Segera" yang tidak bisa diklik, dengan lencana "7 Aktif · 5 Segera". Yang dibuang hanya saklar "Tampilkan yang Segera Hadir" (koreksi pengguna, 16 Desember 2026). Jumlah tools di teks ("Lihat semua 7 tools") dihitung dari data.
- Klaim yang tidak sesuai dibuang atau diganti dengan yang benar:

| Di prototype | Diganti menjadi | Dasar |
|---|---|---|
| Judul `Pedeef. — AI Chat PDF & Tools` | `Pedeef, chat PDF dan tools PDF` | Tanpa em dash |
| "Gratis 3 dokumen dan 50 pertanyaan per hari" | "Gratis: simpan sampai 3 dokumen, 50 pertanyaan per hari" | Batas dokumen per akun, bukan per hari |
| FAQ: semua tools tanpa login | Enam tools tanpa login. Kompres perlu masuk, maksimal 10 kali per hari | Kompres memakai server |
| "TLS 1.3 · AES-256" | "HTTPS · AES-256" | R2 mengenkripsi objek dengan AES-256. Versi TLS tidak bisa dijamin |
| "Tidak dipakai melatih AI pihak mana pun" | "Penyedia AI kami, Sumopod dan LlamaParse, menyatakan tidak memakai isi dokumen untuk melatih model" | Halaman utama Sumopod dan dokumentasi LlamaParse. LlamaParse menyimpan file di cache hingga 48 jam, jadi ini dicantumkan di Kebijakan Privasi |
| "File otomatis terhapus setelah selesai" (halaman tool) | "Diproses di browser-mu, file tidak di-upload". Khusus kompres: "Diproses lewat iLovePDF, file dihapus dari server kami dalam 24 jam" | Enam tools tidak meng-upload apa pun |
| Kartu "Cara kerjanya" langkah 3: "Pendapatan naik 24,5% menjadi Rp 142,8 M" | Contoh tanya jawab tanpa angka | Angka karangan |
| Tab skenario Bisnis dan Legal dengan jawaban, angka, dan pasal karangan | Tiap tab berisi contoh pertanyaan dan tools yang relevan, tanpa jawaban atau kutipan karangan | Tidak ada dokumen sungguhan di baliknya |
| Hero setelah login: "Terindeks · 12 halaman siap ditanya" lalu "Buka di Chat AI" | Langsung diarahkan ke `/chat/<id>`, status baca halaman tampil di sana | Proses baca butuh beberapa detik, statusnya baru diketahui di halaman chat |
| "15 halaman terindeks", "1 / 3" | Dari `pageCount` dan jumlah dokumen sungguhan | |

### 9A. Fondasi

- [x] `feat(ui): add design tokens for light and dark themes`. Warna prototype sebagai CSS variable di `globals.css`, dengan perbaikan kontras: tombol utama `#C2410C` (teks putih 5,2:1, bukan `#EA580C` 3,6:1), teks oranye kecil `#C2410C`/`#9A3412`, hijau `#047857`, teks redup di mode gelap `#A8A29E`.
- [x] `feat(ui): switch fonts to plus jakarta sans`. Poppins, Righteous, dan Macondo dihapus. JetBrains Mono ditambahkan hanya untuk label bergaya kode.
- [x] `feat(ui): new header and footer`. Logo, menu Beranda / Tools / Chat dengan garis aktif, tombol tema, Masuk atau menu akun. Menu tetap bisa dipakai di layar 360 px.
- [x] `feat(auth): restyle sign-in page in indonesian` (tambahan). Tombol "Masuk" di header mengarah ke halaman ini.
- [x] `chore(ui): remove unused landing components`. `sparkles`, `hero-highlight`, `cover`, `HeroImage`, `PlusPoint`, halaman `coming-soon`, `public/showcase.jpg`, `public/tools.jpg`.

### 9B. Beranda

- [x] `feat(home): hero with upload card`. Keadaan: kosong (dropzone), file dipilih + masuk, link email terkirim, error (bukan PDF, lebih dari 10 MB).
- [x] `feat(upload): keep the picked file across sign in`. File disimpan di IndexedDB sebelum redirect Google atau magic link, lalu diunggah otomatis setelah login dan pengguna diarahkan ke `/chat/<id>`. File dihapus dari IndexedDB setelah terunggah atau setelah 1 jam. Kalau link dibuka di browser lain, tampil "Pilih ulang file kamu".
- [x] `feat(home): citation demo section`. Sesuai prototype, nomor halaman bisa diklik.
- [x] `feat(home): how it works section`. Tiga langkah beranimasi, dengan tombol jeda dan `prefers-reduced-motion`.
- [x] `feat(home): use case tabs`. Mahasiswa dan riset, laporan bisnis, kontrak dan legal: contoh pertanyaan dan tools yang relevan.
- [x] `feat(home): tools, privacy, faq, and closing sections`. Teks privasi dan FAQ memakai versi yang sudah dikoreksi di tabel keputusan.

### 9C. Tools

- [x] `feat(pdf): render page thumbnails with pdf.js`. Hook bersama untuk pisah, putar, hapus, dan pratinjau. `pdfjs-dist` dimuat hanya di halaman yang butuh.
- [x] `feat(tools): shared four-step tool layout`. Unggah, atur (pratinjau kiri + pengaturan kanan), proses, unduh.
- [x] `feat(tools): new tools directory`. Kategori dan pencarian, hanya 7 tools yang ada.
- [x] `feat(tools): show upcoming tools as cards`. Lima tools "Segera" tampil sebagai kartu non-link, ikut filter kategori dan pencarian.
- [x] `fix(tools): indonesian error messages`. Pesan `PdfToolError` tampil langsung ke pengguna.
- [x] `feat(tools): merge with drag to reorder and output name`
- [x] `feat(tools): split by picking pages, ranges, or every page`
- [x] `feat(tools): rotate single pages or all pages`
- [x] `feat(tools): remove pages from thumbnails`
- [x] `feat(tools): watermark with live preview, position, opacity, size, color`
- [x] `feat(tools): image to pdf with paper size, orientation, margin`. Opsi baru di `imagesToPdf`.
- [x] `feat(tools): compress with level picker and real size comparison`. Ukuran sebelum dan sesudah diambil dari respons API, bukan perkiraan.
- [x] `chore(tools): remove the old tool components`. ToolHeader, PdfFileManager, FileUploadZone, ColorPicker, usePdfProcessor, komponen shadcn yang tidak terpakai.

### 9D. Chat

- [x] `refactor(routes): move dashboard to /chat`. `/dashboard` dan `/dashboard/chat/<id>` dialihkan permanen ke `/chat` dan `/chat/<id>`.
- [x] `feat(chat): pdf.js viewer with page jump and zoom`. Mengganti `<iframe>`, karena iframe tidak bisa diperintah lompat ke halaman tertentu.
- [x] `feat(ai): fixed citation format`. Prompt meminta format tetap `[hlm. N]`. Renderer mengubahnya jadi tombol yang membuka halaman itu dan menandai passage yang dipakai (dicocokkan lewat text layer pdf.js).
- [x] `feat(chat): three-pane workspace with mobile tabs`. Daftar dokumen, viewer, chat. Di HP menjadi dua tab: Dokumen dan Chat.
- [x] `feat(chat): show document and daily question quota`. Butuh endpoint kecil untuk jumlah pesan hari ini.
- [x] `feat(chat): suggested questions`. Mulai dengan pertanyaan umum ("Ringkas poin utama", "Apa kesimpulannya?").
- [x] `feat(chat): clear chat history`. Endpoint baru untuk menghapus pesan satu dokumen.
- [x] `fix(api): indonesian error messages`. Pesan dari API chat dan proses baca dokumen tampil langsung ke pengguna.

### 9E. Penutup

- [x] `feat: privacy policy and terms pages`. Wajib ada karena aplikasi meminta email.
- [ ] Click-through semua halaman di light dan dark, lebar 360 px dan 1440 px, hanya keyboard. Lalu `next build`.
  - Sudah (16 Desember 2026): `next build` lolos; `next start` menyajikan 13 halaman dengan status 200, judul unik, `lang="id"`, dan satu `h1`; `/chat` dialihkan ke sign-in tanpa sesi, `/dashboard` ke `/chat`, `/api/usage` 401 tanpa sesi. Tidak ada em dash di `src/`.
  - Belum: click-through visual di browser (light/dark, 360 px/1440 px, keyboard), karena sesi pengerjaan tidak punya akses browser. Perlu dicek manual, terutama viewer pdf.js, sitasi `[hlm. N]`, drawer dokumen di HP, dan pratinjau watermark.
  - Sebelum launch: isi `CONTACT_EMAIL` di `src/lib/site.ts`, dan pastikan lifecycle rule R2 untuk prefix `tmp/` (1 hari) sudah aktif, karena halaman Compress dan Kebijakan Privasi menjanjikan file dihapus dalam 1 hari.

### 9F. Tools tambahan (17 Desember 2026)

Keputusan: keduanya berjalan sepenuhnya di browser dengan `@cantoo/pdf-lib` (fork pdf-lib yang mendukung enkripsi AES-256 dan membuka PDF berkata sandi). Tidak perlu masuk, tidak memakai kuota iLovePDF, dan kata sandi maupun file tidak pernah dikirim ke server. Fork hanya dipakai dua tool ini; tool lain tetap memakai `pdf-lib`.

PDF to Word, Excel, dan PowerPoint tetap "Segera": API iLovePDF tidak punya konversi PDF ke Office, jadi butuh layanan pihak ketiga baru. Dikerjakan setelah deploy kalau dibutuhkan.

- [x] `feat(pdf): protect and unlock helpers`. `protectPdf(file, password)` dan `unlockPdf(file, password)` di `src/lib/pdf-tools`, dengan pesan error berbahasa Indonesia untuk kata sandi salah dan file yang tidak terkunci.
- [x] `feat(tools): protect pdf with a password`. Kata sandi, konfirmasi, tombol tampilkan kata sandi.
- [x] `feat(tools): unlock a password-protected pdf`. Deteksi apakah file terkunci sebelum meminta kata sandi.
- [x] `fix(copy): list every browser tool in privacy and faq`. Daftar di Kebijakan Privasi dan FAQ kini diambil dari `TOOLS`, jadi ikut bertambah sendiri. Kebijakan Privasi menyebut kata sandi Protect/Unlock tidak meninggalkan browser; tanggal berlaku jadi 17 Desember 2026. (Tiap tool sudah dipindah dari "Segera" ke `TOOLS` di commit tool-nya sendiri.)

Tiga tools baru tanpa library tambahan (pdf-lib, pdf.js, jszip, dnd-kit sudah terpasang), juga berjalan di browser:

- [x] `feat(tools): add page numbers`. Posisi, format ("1" atau "Halaman 1 dari N"), nomor awal, halaman pertama boleh dilewati, pratinjau langsung.
- [x] `feat(tools): convert pdf pages to jpg`. Kualitas sedang atau tinggi, satu JPG atau ZIP, batas jumlah halaman supaya browser di HP tidak kehabisan memori.
- [x] `feat(tools): organize pages by drag and drop`. Urutkan ulang halaman, dengan tombol naik/turun untuk keyboard.
- [x] `fix(pdf): read the lock state of files with encrypted object streams`. Uji Unlock dengan PDF yang dikunci aplikasi lain, lalu `next build`.
  - Sudah (17 Desember 2026): PDF dikunci dengan qpdf 12.4 (lewat pikepdf) dalam lima cara: AES-256, AES-128, RC4-128 (R4 dan R3), dan AES-256 yang hanya membatasi cetak/salin. Semua terbuka dengan kata sandi pengguna maupun pemilik, kata sandi salah ditolak dengan pesan yang jelas, dan qpdf memastikan hasilnya tidak terenkripsi lagi. Hasil Protect ditolak qpdf dan pdf.js tanpa kata sandi, terbuka dengan kata sandi, dan memakai AES-256 (R6). Uji ini menemukan bug: jumlah halaman file terkunci tidak bisa dibaca sebelum dibuka, sehingga pemeriksaan kunci gagal; sudah diperbaiki.
  - `next build` lolos; `next start` menyajikan kelima halaman baru dengan status 200 dan judul unik.
  - Belum: klik langsung di browser, terutama PDF to JPG (render canvas tidak bisa diuji di Node), seret halaman di Organize (mouse, sentuh, keyboard), dan pratinjau Page Numbers.

### 9G. Tools dan fitur chat tambahan (17 Desember 2026)

Urutan dari yang paling ringan. Tools tetap berjalan di browser tanpa masuk. Fitur chat yang memanggil AI (buat ulang jawaban) memakai kuota pertanyaan seperti biasa; saran pertanyaan per dokumen dibuat sekali per dokumen dan tidak memakai kuota.

Sangat kecil:

- [x] `feat(tools): convert pdf pages to png`. Mesin PDF to JPG mendapat pilihan format; PNG jadi tool sendiri di `/tools/pdf-to-png`.
- [x] `feat(chat): copy an answer`. Tombol Salin di bawah setiap jawaban AI, dengan umpan balik "Tersalin".

Kecil:

- [x] `feat(tools): edit pdf metadata`. Judul, penulis, subjek, kata kunci. Nilai lama dibaca dulu supaya bisa diedit, bukan ditulis dari nol.
- [x] `feat(tools): flatten pdf forms`. Isian formulir dikunci jadi teks biasa. Kalau PDF tidak punya formulir, beri tahu sebelum diproses.
- [x] `refactor(pdf): share page text placement`. Hitungan posisi teks untuk halaman yang diputar dan crop box dipindah dari Page Numbers ke helper bersama.
- [x] `feat(tools): header and footer text`. Teks bebas di atas dan/atau bawah, rata kiri/tengah/kanan, ukuran, lewati halaman pertama, pratinjau langsung.
- [x] `feat(chat): regenerate the last answer`. Tombol "Buat ulang" di jawaban terakhir. Jawaban lama dihapus, pertanyaan yang sama dijawab lagi, dan dihitung sebagai satu pertanyaan di kuota.
- [x] `feat(chat): download the conversation`. Unduh percakapan sebagai Markdown (`.md`), lengkap dengan nama dokumen, tanggal, dan rujukan halaman.
- [x] `feat(chat): search text in the pdf viewer`. Kotak cari di toolbar penampil, jumlah hasil, tombol hasil berikut/sebelumnya, kata yang cocok ditandai.

Sedang:

- [x] `feat(chat): ask about selected text`. Blok teks di penampil, lalu tombol "Tanyakan ini" memasukkan kutipan beserta halamannya ke kotak chat.
- [x] `feat(ai): suggested questions from the document`. Kolom baru `chats.suggested_questions` (migrasi). Dibuat AI saat chat pertama kali dibuka setelah dokumen siap, lalu disimpan. Kalau gagal, tetap memakai 4 saran umum.
- [x] `feat(tools): sign a pdf`. Tanda tangan digambar, diketik, atau diunggah sebagai gambar; diseret dan diubah ukurannya di atas halaman; boleh ditaruh di beberapa halaman.
- [x] `feat(tools): crop pdf margins`. Tarik kotak di atas pratinjau halaman, terapkan ke semua halaman atau halaman tertentu. Catatan jujur di UI: bagian yang dipotong disembunyikan, bukan dihapus dari file.

Besar (chat dengan beberapa dokumen):

- [x] `feat(db): link documents to a chat`. Tabel `chat_documents` (chat utama, dokumen tambahan) dengan migrasi. Dokumen tetap milik satu pengguna; riwayat pesan tetap di chat utama.
- [x] `feat(api): add and remove documents in a chat`. Endpoint tambah/lepas dokumen, hanya dokumen milik sendiri yang sudah siap, maksimal 5 dokumen per chat.
- [x] `feat(ai): answer across linked documents`. Pencarian passage di semua dokumen yang terhubung. Rujukan menjadi `[dok. 2 hlm. 4]` kalau ada lebih dari satu dokumen; chat satu dokumen tetap `[hlm. 4]`.
- [x] `feat(chat): pick documents and open citations in the right file`. Pemilih dokumen di header chat; klik rujukan membuka dokumen yang benar di penampil, lalu melompat ke halamannya.

- [x] Verifikasi 9G: `tsc`, lint, `next build`, `next start` untuk semua halaman tool baru, dan uji Node untuk setiap helper PDF baru.
  - Sudah (17 Desember 2026): `tsc` dan lint lolos di setiap commit; `next build` lolos; `next start` menyajikan 8 halaman tool baru atau berubah, `/tools`, dan `/privasi` dengan status 200 dan judul unik, dan Kebijakan Privasi mencantumkan 17 tool browser. Uji Node untuk Metadata, Flatten, Header & Footer, Page Numbers (hasil sama sebelum dan sesudah refactor), Sign, dan Crop di halaman rotasi 0/90/180/270 dan halaman ber-crop box; qpdf tidak menemukan masalah sintaks. Uji ini menemukan dua bug yang sudah diperbaiki: Flatten gagal menyimpan bila ada kolom berisi huruf non-Latin, dan `removeField` bawaan pdf-lib menghapus anotasi yang salah. Uji API lewat HTTP dengan sesi uji: tanpa sesi 401; tambah dokumen 201, tambah ulang 200, dokumen sendiri 400, dokumen tak dikenal 404; saran pertanyaan dibuat sekali lalu dibaca dari database; jawaban lintas dokumen merujuk `[dok. 1 hlm. 1]` dan `[dok. 2 hlm. 1]` dengan sumber yang menunjuk file yang benar; Buat ulang menyisakan satu jawaban; setelah dokumen dilepas, chat kembali ke rujukan `[hlm. N]`. Data uji sudah dihapus.
  - Belum: click-through di browser (light/dark, 360 px/1440 px, keyboard), terutama render PDF to PNG, seret dan ubah ukuran di Sign dan Crop, pratinjau Header & Footer, pencarian teks dan tombol "Tanyakan ini" di penampil, popover dokumen, pemilih dokumen, dan tombol Buat ulang.

### 9H. Perbaikan penampil PDF (17 Desember 2026)

Laporan: penampil di chat berkedip parah saat PDF pertama tampil dan saat lompat lewat rujukan halaman. Diukur di Chrome headless dengan dokumen uji 40 halaman: penampil hilang satu frame setiap kali halaman baru dipasang, sekitar 160 perubahan tinggi halaman per kejadian, dan klik `[hlm. 33]` berhenti di halaman 5.

- [x] `fix(pdf): keep the viewer steady while pages load`. Matikan Suspense react-pdf 11 (penyebab penampil disembunyikan dan scroll ter-reset), beri setiap halaman ukuran final dari awal, kunci lebar area scroll saat scrollbar muncul, dan lompatan jauh langsung tanpa animasi.
- [x] `fix(tools): load page thumbnails without suspense`. Grid thumbnail di tool juga tidak lagi berkedip, dan PDF rusak menampilkan pesan error di tempat, bukan melempar ke halaman error.

### 9I. Sorotan rujukan yang lebih tepat (17 Desember 2026)

Sekarang klik rujukan mewarnai seluruh potongan sumber (sampai 1.500 karakter, sering beberapa paragraf), dan warnanya putus-putus karena spasi dan kata pendek tidak ikut ditandai.

- [x] `feat(pdf): match cited sentences to page text`. Helper tanpa UI: ambil kalimat jawaban di sekitar chip rujukan, pilih 1 sampai 2 kalimat sumber yang paling cocok, lalu temukan letak kalimat dan potongan itu di urutan teks halaman sebagai rentang item yang utuh. Uji Node.
- [x] `feat(chat): highlight the cited sentence in the viewer`. Klik rujukan ikut mengirim kalimat jawabannya. Kalimat yang paling cocok diwarnai kuat, sisa potongan diwarnai tipis, dan celah antar-kata ikut terwarnai. Kalau tidak ada yang cocok, tetap memakai cara lama.
- [x] `style(pdf): lighten the passage tint`. Warna tipis untuk sisa potongan diturunkan dari 13% ke 7% supaya kalimat yang dirujuk lebih menonjol.

### 9J. Persiapan deploy (29 Desember 2026)

- [x] `chore(legal): set the contact email`. Halaman Kebijakan Privasi dan Syarat menampilkan alamat kontak, bukan `[EMAIL KONTAK]`.
- [x] `feat(seo): add robots.txt`. Izinkan halaman publik, larang `/chat` dan `/api/`, dan tunjuk ke sitemap.
- [x] `feat(seo): add sitemap.xml`. Halaman utama, direktori tools, halaman tiap tool dari `TOOLS`, Kebijakan Privasi, dan Ketentuan. Tanpa `lastModified`, karena tidak ada tanggal ubah yang nyata.
- [x] `feat(seo): add the open graph image`. Gambar 1200×630 dengan logo, judul halaman utama, dan potongan halaman PDF yang kalimatnya disorot, supaya link yang dibagikan ke WhatsApp dan media sosial punya thumbnail. Sekalian `metadataBase`, `og:site_name`, `og:locale`, kartu besar Twitter, dan deskripsi bawaan dalam bahasa Indonesia.

### 9K. Menu akun (31 Desember 2026)

Menu akun sekarang berupa popover dengan tombol outline "Keluar" selebar penuh, jadi aksi yang paling jarang dipakai justru paling menonjol. Menu juga tidak bisa dijelajahi dengan tombol panah.

- [x] `feat(ui): add the dropdown menu component`. Komponen shadcn `dropdown-menu` di atas `@radix-ui/react-dropdown-menu`, dengan gaya yang sama dengan popover.
- [x] `feat(layout): show quota in the account menu`. Foto Google (atau inisial), nama, email, kuota pertanyaan 24 jam dan kuota dokumen dari data yang sama dengan sidebar chat, lalu "Keluar" sebagai baris terakhir berwarna merah. Data kuota baru diambil saat menu dibuka. Tanpa dialog konfirmasi.

### 9L. CI dan halaman error (31 Desember 2026)

Mulai bagian ini, pekerjaan masuk lewat pull request, tidak lagi langsung ke `main`. Belum ada pemeriksaan otomatis untuk PR, dan URL yang salah atau error saat render menampilkan halaman bawaan Next.js tanpa navbar dan tanpa jalan kembali.

- [x] `ci: check types, lint and build on pull requests`. GitHub Actions menjalankan `tsc --noEmit`, `eslint` dan `next build` di setiap PR dan push ke `main`. Env diisi nilai tiruan yang lolos validasi `src/env.ts`, karena build tidak menghubungi layanan luar.
- [x] `feat(app): add a branded 404 page`. `app/not-found.tsx` dengan chip `hlm. 404` bergaya chip rujukan, pesan dalam bahasa Indonesia, dan link ke Beranda dan Tools.
- [x] `feat(app): add error pages with a retry button`. `app/error.tsx` untuk error di dalam halaman (navbar tetap ada) dan `app/global-error.tsx` untuk error di layout root. Keduanya punya tombol "Coba lagi" (`retry()`, API Next 16) dan menampilkan kode `digest` supaya bisa dicocokkan dengan log Vercel.

### 9M. Hapus akun, ganti nama dokumen, pratinjau rujukan (31 Desember 2026)

Ekspor percakapan tidak masuk bagian ini karena sudah ada sejak `feat(chat): download the conversation`: tombol unduh di header panel chat menghasilkan file Markdown lengkap dengan `[hlm. N]`.

Hapus akun:

- [x] `feat(auth): let users delete their account`. Aktifkan `deleteUser` Better Auth. Akun Google dan magic link tidak punya kata sandi, jadi penghapusan hanya boleh dari sesi yang dibuat dalam 24 jam terakhir (`freshAge` bawaan); sesi yang lebih lama diminta masuk ulang. `beforeDelete` menghapus semua dokumen beserta file PDF-nya di R2; sesi, akun, kuota, dan riwayat tool ikut terhapus lewat cascade.
- [x] `feat(layout): add delete account to the account menu`. Item "Hapus akun…" di menu akun membuka dialog yang menjelaskan apa saja yang terhapus, meminta mengetik `HAPUS`, lalu menghapus akun dan kembali ke Beranda. Sesi yang terlalu lama mendapat pesan dan tombol "Masuk ulang".
- [x] `fix(layout): keep the page clickable after the delete dialog closes`. Ditemukan saat uji browser: menu akun yang modal mengunci halaman, dan dialog yang dibukanya mengembalikan kunci itu saat ditutup, sehingga tidak ada yang bisa diklik. Menu akun dibuat non-modal.
- [x] `docs(legal): describe self-service account deletion`. Kebijakan Privasi menyebut tombol "Hapus akun" di menu akun, bukan lagi email ke pengelola.

Ganti nama dokumen:

- [x] `feat(api): rename a document`. `PATCH /api/chat/[id]` dengan `{ fileName }`: wajib milik sendiri, dipangkas, 1 sampai 255 karakter, dan `.pdf` ditambahkan kalau belum ada.
- [x] `feat(chat): rename documents from the sidebar and header`. Tombol pensil di daftar dokumen dan di header dokumen membuka dialog nama (tanpa `.pdf`). Nama baru ditulis langsung ke cache, karena memuat ulang data dokumen akan mengganti URL PDF dan membuat viewer memuat ulang.

Pratinjau rujukan:

- [x] `feat(ui): add the tooltip component`. Komponen shadcn `tooltip` di atas `@radix-ui/react-tooltip`.
- [x] `feat(chat): preview the cited sentence on hover`. Arahkan kursor atau fokus keyboard ke chip `[hlm. N]` untuk melihat kalimat sumber yang paling cocok (memakai `bestSentences` yang sama dengan sorotan di viewer), atau awal potongan sumber kalau tidak ada yang cocok. Klik tetap membuka viewer. Di layar sentuh tooltip tidak muncul, karena ketukan langsung membuka viewer.

### 9N. Ekspor PDF dengan kutipan sumber (31 Desember 2026)

Unduhan Markdown hanya menyimpan tanda `[hlm. N]`, jadi pembaca file tidak tahu kalimat mana yang dirujuk tanpa membuka dokumen aslinya. Setiap jawaban menyimpan potongan sumbernya (`sources`), sehingga kutipannya bisa ikut diekspor.

- [x] `feat(chat): find the source quote behind each citation`. Fungsi murni `citationQuotes(jawaban, sources)`: mencari setiap `[hlm. N]`, `[dok. D hlm. N]` dan `(hlm. N)`, mengambil kalimat jawaban di sekitarnya (dalam baris yang sama, seperti blok di tampilan chat), lalu memilih kalimat sumber dengan `citationPreview` yang dipakai tooltip. Hasilnya dikelompokkan per dokumen dan halaman, tanpa kutipan ganda, sesuai urutan kemunculan.
- [x] `feat(chat): list source quotes in the Markdown export`. Setelah setiap jawaban ada bagian "Sumber" berisi label halaman dan kutipannya. Kutipan yang hanya berupa awal potongan (tidak ada kalimat yang cocok) diberi keterangan.
- [x] `build(deps): add fontkit and Plus Jakarta Sans for PDF export`. `@pdf-lib/fontkit` supaya pdf-lib bisa memakai font TTF (font standar PDF tidak bisa menulis karakter di luar Latin dasar dan akan gagal), plus Plus Jakarta Sans Regular dan Bold di `public/fonts/` beserta lisensi OFL. Font hanya diunduh saat tombol ekspor PDF diklik. `unified` dan `remark-parse` (sudah terpasang lewat `react-markdown`) dijadikan dependensi langsung karena dipakai untuk membaca Markdown jawaban.
- [x] `fix(chat): quote each source sentence once per page`. Ditemukan saat melihat hasil PDF: dua rujukan ke halaman yang sama bisa menghasilkan gabungan dua kalimat yang sama dengan urutan berbeda, sehingga kutipannya tampil dua kali. Kutipan sekarang disimpan per kalimat.
- [x] `feat(chat): render a conversation as a PDF`. Dibuat di browser dengan pdf-lib, dimuat dinamis saat dibutuhkan. A4, judul dan tanggal, blok Pertanyaan dan Jawaban, Markdown jawaban dibaca dengan `remark` (judul, tebal, daftar, kutipan, tabel, kode), chip `[hlm. N]` berwarna brand, bagian "Sumber" berisi kutipan per halaman, dan nomor halaman di kaki setiap lembar.
- [x] `feat(chat): download the conversation as PDF or Markdown`. Tombol unduh di header chat membuka menu: "PDF dengan kutipan sumber" dan "Markdown (.md)". Ada status memuat saat PDF dibuat dan pesan kalau gagal. Untuk chat dengan beberapa dokumen, label `dok. N` di bagian Sumber diberi nama file-nya.

### 9O. Sorotan rujukan di PDF dua kolom dan hasil scan (31 Desember 2026)

Diuji dengan tiga PDF yang diproses lewat LlamaParse dan chunker yang sama dengan aplikasi, lalu setiap kalimat dicocokkan ke lapisan teks pdf.js: halaman dua kolom rata kanan-kiri buatan Chrome, dua halaman makalah LaTeX dua kolom dari arXiv, dan salinan hasil scan (gambar saja). Urutan kolom tidak bermasalah: sorotan kuat tepat di kalimatnya untuk 27 dari 27 kalimat di halaman Chrome dan 77 dari 86 di makalah LaTeX. Sisa yang meleset di makalah itu hampir semuanya angka grafik yang ikut terbaca sebagai teks, bukan kalimat. Satu penyebab kecil yang bisa diperbaiki: LaTeX memenggal kata di akhir baris ("learn-" lalu "ing"), dan potongan itu tidak cocok dengan "learning" di teks hasil parse. Halaman scan tidak punya lapisan teks sama sekali, jadi tidak ada yang disorot dan viewer hanya melompat ke halaman itu tanpa penjelasan.

- [x] `fix(chat): highlight words hyphenated across lines`. Saat membaca teks halaman, potongan kata yang diakhiri tanda hubung di ujung baris (atau tanda hubung lunak) digabung dengan potongan di baris berikutnya, jadi "learn-" dan "ing" dicocokkan sebagai "learning". Makalah LaTeX naik dari 77 ke 78 kalimat tepat, halaman Chrome tetap 27 dari 27.
- [x] `feat(chat): show the cited sentence when the page cannot be highlighted`. Kalau tidak ada yang bisa disorot, viewer menampilkan catatan di atas halaman berisi kalimat sumber yang dirujuk (pilihan yang sama dengan tooltip) dan alasannya: halaman berupa gambar hasil scan, atau teksnya tidak ditemukan persis. Catatan bisa ditutup dan diganti saat rujukan lain diklik.
- [x] `fix(chat): stop marking scattered words when a citation is not located`. Ditemukan saat uji browser: kalau kalimatnya tidak ketemu, cara lama menandai setiap potongan teks yang ada di dalam potongan sumber. Di PDF yang menaruh setiap kata sebagai potongan sendiri, kata umum seperti "sampah" dan "bank" ikut berwarna di seluruh halaman. Sekarang hanya potongan minimal empat kata yang ditandai, dan catatan di atas halaman menjelaskan sisanya.

### 9P. Sorotan rujukan di halaman hasil scan (31 Desember 2026)

Halaman scan tidak punya lapisan teks, jadi pdf.js tidak punya teks untuk diwarnai. LlamaParse bisa mengembalikan posisi setiap kata hasil OCR (`output_options.granular_bboxes`, berupa file JSONL terpisah). Sudah dicoba dengan tier `cost_effective` yang dipakai aplikasi: halaman scan dua kolom selesai dalam 7 detik dengan 374 kata dan file sekitar 40 KB per halaman, dan tabel hasil scan juga punya posisi per sel. Posisi kata disimpan saat dokumen diproses, lalu viewer menjalankan pencocokan kalimat yang sama (`citationMarks`) di atas daftar kata itu dan menggambar kotak sorotan di atas gambar halaman.

- [x] `feat(db): store word positions for each page`. Tabel `page_words` (dokumen, nomor halaman, daftar kata). Setiap kata disimpan ringkas: teks dan kotak dalam per seribu lebar dan tinggi halaman, jadi tidak bergantung pada ukuran tampilan. Terhapus bersama dokumennya.
- [x] `feat(ingest): save word positions from LlamaParse`. Job parse meminta `granular_bboxes: ["word"]`. Setelah potongan teks tersimpan, file JSONL-nya dibaca (teks, judul, dan sel tabel, sesuai urutan baca) dan disimpan per halaman. Kalau langkah ini gagal, dokumen tetap siap dipakai; hanya sorotan di halaman scan yang tidak ada.
- [x] `feat(api): serve the word positions of a page`. `GET /api/chat/[id]/pages/[page]/words`, hanya untuk pemilik dokumen. Dokumen lama yang belum punya data mendapat daftar kosong.
- [x] `feat(chat): highlight citations on scanned pages`. Kalau halaman yang dirujuk tidak punya lapisan teks, viewer mengambil posisi kata, mencari kalimatnya dengan `citationMarks`, dan menggambar kotak sorotan (kuat untuk kalimat yang cocok, tipis untuk sisa potongan) per baris. Catatan "berupa gambar hasil scan" hanya muncul kalau posisi kata tidak tersedia, misalnya untuk dokumen yang diunggah sebelum fitur ini.
- [x] `fix(chat): prefer the match that starts and ends like the sentence`. Ditemukan saat uji tabel hasil scan: untuk baris "Tinta printer hitam | 6 botol | Rp 540.000", jendela kata yang bergeser satu kata ke kiri mendapat skor sama karena "000" dari "Rp 1.100.000" di baris atasnya ikut cocok, sehingga angka itu ikut disorot. Kalau skornya sama, sekarang dipilih jendela yang kata pertama dan terakhirnya sama dengan kalimatnya. Hasil uji halaman Chrome (27 dari 27) dan makalah LaTeX (78 dari 86) tidak berubah.

## Catatan teknis

### Alur upload

1. Browser meminta presigned URL ke server.
2. Server mengecek session, batas jumlah dokumen, serta ukuran dan tipe file.
3. Browser mengirim file dengan `PUT` langsung ke R2.
4. Browser memberi tahu server bahwa upload selesai.
5. Server mengirim job ke LlamaParse.

### Ingest

Status dokumen: `uploading` → `processing` → `ready` / `failed`.

Halaman chat melakukan polling status. Saat job LlamaParse selesai, request polling itu yang menjalankan chunking, embedding, dan penyimpanan ke pgvector. Klaim proses dilakukan secara atomik lewat transisi status, supaya tidak ada dua request yang memproses dokumen yang sama. Cara ini tidak butuh webhook dan tetap jalan di localhost.

### Chat

Satu endpoint streaming. Isinya: cek session dan kepemilikan chat, ambil riwayat beberapa pesan terakhir, cari konteks dari pgvector, lalu jalankan `streamText`. Pesan disimpan di server.

### Isolasi data

Setiap query chat, pesan, dan chunk selalu difilter berdasarkan `userId` pemilik.

### Nilai awal (bisa diubah)

| Batas | Nilai |
|---|---|
| Dokumen per user | 3 |
| Ukuran PDF untuk chat | 10 MB |
| Halaman yang di-parse per dokumen | 50 |
| Pesan chat per hari | 50 |
| Compress per hari | 10 |

## Env vars (final)

```
DATABASE_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
RESEND_API_KEY=
EMAIL_FROM=onboarding@resend.dev
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
SUMOPOD_API_KEY=
SUMOPOD_BASE_URL=https://ai.sumopod.com/v1
AI_CHAT_MODEL=seed-2-0-lite
AI_EMBEDDING_MODEL=text-embedding-3-small
LLAMA_CLOUD_API_KEY=
ILOVEPDF_PUBLIC_KEY=
```
