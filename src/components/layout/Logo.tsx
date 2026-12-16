import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="22" height="22" rx="6" fill="#EA580C" />
      <path d="M8.5 7.5H14.5L18.5 11.5V18.5C18.5 19.0523 18.0523 19.5 17.5 19.5H8.5C7.94772 19.5 7.5 19.0523 7.5 18.5V8.5C7.5 7.94772 7.94772 7.5 8.5 7.5Z" fill="#FFFFFF" />
      <path d="M14.5 7.5V11.5H18.5L14.5 7.5Z" fill="#FDBA74" />
      <line x1="10" y1="14" x2="16" y2="14" stroke="#EA580C" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="10" y1="16.8" x2="14" y2="16.8" stroke="#EA580C" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-extrabold tracking-[-0.03em] text-ink", className)}>
      Pedeef<span className="text-brand">.</span>
    </span>
  );
}

export default function Logo({ hideWordmarkOnMobile = false }: { hideWordmarkOnMobile?: boolean }) {
  return (
    <Link href="/" aria-label="Pedeef, ke beranda" className="flex min-h-11 items-center gap-2.5 rounded-lg">
      <LogoMark />
      <Wordmark className={cn("text-[19px]", hideWordmarkOnMobile && "hidden sm:inline")} />
    </Link>
  );
}
