import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  pageNumber: number;
  /** The rendered page, from PdfThumbGrid's renderPage. */
  children: React.ReactNode;
  /** Makes the card a toggle button. Without it the card is display only. */
  onToggle?: () => void;
  pressed?: boolean;
  /** Accessible name for the toggle, e.g. "Pilih halaman 3". */
  toggleLabel?: string;
  /** Short label under the page, e.g. "File 2" or "Dihapus". */
  note?: string;
  tone?: "default" | "selected" | "removed" | "muted";
  /** Extra controls under the card (rotate buttons). */
  footer?: React.ReactNode;
};

const tones = {
  default: "border-line bg-canvas",
  selected: "border-brand-ink bg-brand-soft ring-1 ring-brand-ink/30",
  removed: "border-danger-line bg-danger-soft",
  muted: "border-line bg-canvas opacity-50",
};

export default function PageThumb({ pageNumber, children, onToggle, pressed, toggleLabel, note, tone = "default", footer }: Props) {
  const body = (
    <>
      <div className={cn("relative flex justify-center overflow-hidden rounded-md border border-line bg-white", tone === "removed" && "opacity-40")}>{children}</div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-ink-2">Hal. {pageNumber}</span>
        {onToggle ? (
          <span aria-hidden="true" className={cn("flex size-4 items-center justify-center rounded-full", pressed ? "bg-primary text-primary-foreground" : "border border-line-strong")}>
            {pressed && <Check className="size-2.5" />}
          </span>
        ) : (
          note && <span className={cn("truncate font-mono text-[11px] font-semibold", tone === "removed" ? "text-danger" : "text-brand-ink")}>{note}</span>
        )}
      </div>
      {onToggle && note && <p className={cn("mt-0.5 truncate text-left font-mono text-[11px] font-semibold", tone === "removed" ? "text-danger" : "text-brand-ink")}>{note}</p>}
    </>
  );

  const card = cn("block w-full rounded-xl border p-2 text-left transition-colors", tones[tone]);

  return (
    <div>
      {onToggle ? (
        <button type="button" onClick={onToggle} aria-pressed={pressed} aria-label={toggleLabel} className={cn(card, tone === "default" && "hover:border-line-strong")}>
          {body}
        </button>
      ) : (
        <div className={card}>{body}</div>
      )}
      {footer}
    </div>
  );
}
