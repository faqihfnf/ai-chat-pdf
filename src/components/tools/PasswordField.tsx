"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { inputClass } from "@/components/tools/ToolWorkspace";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** "new-password" when setting one, "current-password" when typing an existing one. */
  autoComplete: "new-password" | "current-password";
  /** Shown under the field and linked with aria-describedby. */
  hint?: string;
  invalid?: boolean;
};

export default function PasswordField({ id, label, value, onChange, autoComplete, hint, invalid }: Props) {
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ink-2">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={hintId}
          className={cn(inputClass, "pr-12 sm:pr-10", invalid && "border-danger")}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label="Tampilkan kata sandi"
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-ink-3 transition-colors hover:text-ink sm:w-9"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {hint && (
        <p id={hintId} className={cn("mt-1.5 text-[11px]", invalid ? "text-danger" : "text-ink-3")}>
          {hint}
        </p>
      )}
    </div>
  );
}
