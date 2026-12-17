import { Loader, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  heading: string;
  sub: string;
  onReset: () => void;
  canvas: React.ReactNode;
  sidebar: React.ReactNode;
};

export default function ToolWorkspace({ heading, sub, onReset, canvas, sidebar }: Props) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-ink">{heading}</h1>
          <p className="mt-0.5 text-sm text-ink-2">{sub}</p>
        </div>
        <button type="button" onClick={onReset} className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink-2 transition-colors hover:border-brand-ink hover:text-ink sm:h-9">
          <Upload className="size-3.5" aria-hidden="true" />
          Ganti / Upload Ulang
        </button>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6 lg:col-span-8">{canvas}</div>
        <aside className="rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-20 lg:col-span-4">{sidebar}</aside>
      </div>
    </div>
  );
}

export function SidebarTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 text-sm font-bold text-ink">{children}</h2>;
}

export function CanvasLabel({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-[11px] tracking-wider text-ink-3 uppercase">{children}</span>;
}

export function Stats({ rows }: { rows: { label: string; value: string; accent?: boolean }[] }) {
  return (
    <dl className="space-y-1.5 rounded-xl border border-line bg-canvas p-3.5 text-xs">
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between gap-3">
          <dt className="text-ink-2">{row.label}</dt>
          <dd className={cn("font-mono font-semibold", row.accent ? "text-brand-ink" : "text-ink")}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// type="submit" (without onClick) lets a form run the tool on Enter.
export function RunButton({ disabled, onClick, type = "button", children }: { disabled?: boolean; onClick?: () => void; type?: "button" | "submit"; children: React.ReactNode }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-40">
      {children}
    </button>
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-center text-xs text-brand-ink">{children}</p>;
}

export function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ink-2">
        {label}
      </label>
      {children}
    </div>
  );
}

export const inputClass = "h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand-ink sm:h-9 sm:text-xs";

/** A pressable option button (position, format, size pickers); pair with aria-pressed. */
export const choiceClass = (active: boolean) =>
  cn("min-h-11 rounded-lg border px-2 text-xs transition-colors sm:min-h-8", active ? "border-brand-ink bg-brand-soft font-semibold text-brand-ink" : "border-line font-medium text-ink-2 hover:border-line-strong hover:text-ink");

export function ToolProcessing({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div role="status" className="rounded-2xl border border-line bg-surface p-8">
        <div aria-hidden="true" className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl border border-brand-line bg-brand-soft text-brand-ink">
          <Loader className="size-5 animate-spin" />
        </div>
        <p className="mb-1 text-base font-bold text-ink">{label}</p>
        <p className="text-xs text-ink-3">Jangan tutup halaman ini sampai selesai.</p>
      </div>
    </div>
  );
}
