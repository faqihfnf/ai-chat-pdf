import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** The P-shaped document icon. It doubles as the "P" of the wordmark. */
export function LogoMark({ size = 36, className, eager = false }: { size?: number; className?: string; eager?: boolean }) {
  return <Image src="/logo.png" width={size} height={size} alt="" aria-hidden="true" loading={eager ? "eager" : "lazy"} className={cn("shrink-0", className)} />;
}

/**
 * Icon plus "edeef.", read together as "Pedeef.". The icon's transparent margin is about a
 * sixth of its width, so the text is pulled left to sit against the P.
 */
export function LogoLockup({ size = 36, hideTextOnMobile = false, eager = false }: { size?: number; hideTextOnMobile?: boolean; eager?: boolean }) {
  return (
    <span className="inline-flex items-start align-middle" aria-label="Pedeef" role="img">
      <LogoMark size={size} eager={eager} />
      <span
        aria-hidden="true"
        className={cn("font-extrabold tracking-[-0.03em] text-ink", hideTextOnMobile && "hidden sm:inline")}
        style={{ fontSize: size * 0.75, lineHeight: `${size * 0.89}px`, marginTop: size * 0.09, marginLeft: -size * 0.15 }}
      >
        edeef<span className="text-brand">.</span>
      </span>
    </span>
  );
}

export default function Logo({ hideWordmarkOnMobile = false }: { hideWordmarkOnMobile?: boolean }) {
  return (
    <Link href="/" aria-label="Pedeef, ke beranda" className="flex min-h-11 items-center rounded-lg">
      <LogoLockup hideTextOnMobile={hideWordmarkOnMobile} eager />
    </Link>
  );
}
