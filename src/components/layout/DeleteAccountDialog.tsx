"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

const CONFIRM_WORD = "HAPUS";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Documents the account holds, when known, so the warning can name the number. */
  documentCount?: number;
};

export default function DeleteAccountDialog({ open, onOpenChange, documentCount }: Props) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  // Better Auth only deletes from a session made in the last 24 hours (see src/lib/auth.ts).
  const [needsFreshSignIn, setNeedsFreshSignIn] = useState(false);
  const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;

  function close(next: boolean) {
    if (busy) return;
    if (!next) {
      setTyped("");
      setNeedsFreshSignIn(false);
    }
    onOpenChange(next);
  }

  async function deleteAccount() {
    setBusy(true);
    const result = await authClient.deleteUser().catch(() => null);
    if (result && !result.error) {
      toast.success("Akunmu sudah dihapus.");
      router.push("/");
      router.refresh();
      return;
    }
    setBusy(false);
    if (result?.error?.code === "SESSION_EXPIRED") setNeedsFreshSignIn(true);
    else toast.error("Akun gagal dihapus. Coba lagi.");
  }

  async function signInAgain() {
    setBusy(true);
    await authClient.signOut().catch(() => null);
    router.push("/sign-in");
    router.refresh();
  }

  const documents = documentCount ? `${documentCount} dokumen` : "Semua dokumen";

  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent className="border-line bg-surface">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-ink">Hapus akun?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-sm text-ink-2">
              <p>Yang terhapus permanen dari server Pedeef:</p>
              <ul className="list-disc space-y-0.5 pl-5">
                <li>{documents} beserta file PDF-nya</li>
                <li>Semua riwayat chat dan rujukan</li>
                <li>Data akun dan sesi login</li>
              </ul>
              <p>Tindakan ini tidak bisa dibatalkan.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {needsFreshSignIn ? (
          <p role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2.5 text-sm text-danger">
            Demi keamanan, akun hanya bisa dihapus dalam 24 jam setelah masuk. Masuk ulang dulu, lalu buka lagi menu akun dan pilih Hapus akun.
          </p>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="confirm-delete-account" className="block text-sm font-medium text-ink">
              Ketik <span className="font-mono font-semibold">{CONFIRM_WORD}</span> untuk melanjutkan
            </label>
            <Input
              id="confirm-delete-account"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={busy}
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
          {needsFreshSignIn ? (
            <Button onClick={signInAgain} disabled={busy}>
              {busy && <Loader className="animate-spin" aria-hidden="true" />}
              Masuk ulang
            </Button>
          ) : (
            <AlertDialogAction
              disabled={!confirmed || busy}
              className={buttonVariants({ variant: "destructive" })}
              onClick={(event) => {
                // Keep the dialog open until the request finishes.
                event.preventDefault();
                void deleteAccount();
              }}
            >
              {busy && <Loader className="animate-spin" aria-hidden="true" />}
              {busy ? "Menghapus…" : "Hapus akun permanen"}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
