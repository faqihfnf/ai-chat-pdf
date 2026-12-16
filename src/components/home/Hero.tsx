import HeroUpload from "./HeroUpload";

export default function Hero() {
  return (
    <section id="unggah" aria-labelledby="hero-title" className="hero-dot-grid scroll-mt-14 border-b border-line">
      <div className="relative z-10 mx-auto max-w-4xl px-4 pt-12 pb-16 text-center sm:px-6 sm:pt-16 sm:pb-20">
        <h1 id="hero-title" className="mb-4 text-[34px] leading-[1.08] font-extrabold text-ink sm:text-[48px]">
          Pahami dokumen <span className="text-brand">PDF</span> lebih cepat, olah tanpa ribet.
        </h1>
        <p className="mx-auto mb-9 max-w-2xl text-[15px] leading-relaxed text-ink-2 sm:text-[17px]">
          Unggah dokumenmu untuk langsung tanya AI lengkap dengan sitasi halaman, atau proses cepat dengan koleksi alat PDF.
        </p>
        <HeroUpload />
      </div>
    </section>
  );
}
