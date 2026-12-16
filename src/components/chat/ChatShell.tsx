"use client";

import { createContext, useContext, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { PanelLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import DocumentSidebar from "./DocumentSidebar";

type Shell = { openDrawer: () => void; collapsed: boolean; toggleCollapsed: () => void };
const ShellContext = createContext<Shell | null>(null);

function useShell() {
  const shell = useContext(ShellContext);
  if (!shell) throw new Error("useShell must be used inside ChatShell");
  return shell;
}

/**
 * Document list on the left, page content on the right. On desktop the list is a column that
 * can be collapsed; on phones it opens as a drawer from the left.
 */
export default function ChatShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <ShellContext.Provider value={{ openDrawer: () => setDrawerOpen(true), collapsed, toggleCollapsed: () => setCollapsed((value) => !value) }}>
      <div className="flex h-[calc(100dvh-3.5rem)] overflow-hidden bg-canvas">
        <aside id="doc-sidebar" aria-label="Dokumen" className={cn("hidden w-64 shrink-0 border-r border-line bg-surface", !collapsed && "lg:flex")}>
          <DocumentSidebar />
        </aside>

        <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 lg:hidden" />
            <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-[85vw] max-w-xs flex-col border-r border-line bg-surface shadow-xl lg:hidden">
              <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <DialogPrimitive.Title className="text-sm font-bold text-ink">Dokumen</DialogPrimitive.Title>
                <DialogPrimitive.Close aria-label="Tutup daftar dokumen" className="flex size-11 items-center justify-center rounded-lg text-ink-2 hover:bg-subtle hover:text-ink">
                  <X className="size-4" aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>
              <div className="min-h-0 flex-1">
                <DocumentSidebar onNavigate={() => setDrawerOpen(false)} />
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </ShellContext.Provider>
  );
}

/** Opens the drawer on phones, collapses or expands the column on desktop. */
export function SidebarToggle() {
  const { openDrawer, collapsed, toggleCollapsed } = useShell();
  const base = "size-11 shrink-0 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-subtle hover:text-ink sm:size-9";
  return (
    <>
      <button type="button" onClick={openDrawer} aria-label="Buka daftar dokumen" className={cn(base, "flex lg:hidden")}>
        <PanelLeft className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-expanded={!collapsed}
        aria-controls="doc-sidebar"
        aria-label={collapsed ? "Tampilkan daftar dokumen" : "Sembunyikan daftar dokumen"}
        className={cn(base, "hidden lg:flex")}
      >
        <PanelLeft className="size-4" aria-hidden="true" />
      </button>
    </>
  );
}
