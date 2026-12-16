"use client";

import { useState } from "react";
import { DndContext, closestCenter, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, ArrowUpDown, Undo2 } from "lucide-react";
import PdfThumbGrid, { type RenderPage } from "@/components/pdf/PdfThumbGrid";
import PageThumb from "@/components/tools/PageThumb";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, Stats, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { reorderPages } from "@/lib/pdf-tools/organize";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("organize")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.ORGANIZE_PDF;

const moveButton = "flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink-2 transition-colors hover:border-brand-ink hover:text-ink disabled:opacity-35 sm:size-8";
const bulkButton = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-semibold text-ink transition-colors hover:border-brand-ink disabled:opacity-40 sm:h-10";

const identity = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

type CardProps = { pageNumber: number; position: number; count: number; renderPage: RenderPage; onMove: (from: number, to: number) => void };

function SortablePage({ pageNumber, position, count, renderPage, onMove }: CardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: pageNumber });
  const moved = pageNumber !== position + 1;

  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn(isDragging && "relative z-10 shadow-lg")}>
      {/* Only the card is the drag handle, so Space on the arrow buttons below does not start a keyboard drag. */}
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Halaman ${pageNumber}, di posisi ${position + 1} dari ${count}. Seret untuk memindahkan.`}
        className="cursor-grab touch-manipulation rounded-xl active:cursor-grabbing"
      >
        <PageThumb pageNumber={pageNumber} note={moved ? `Posisi ${position + 1}` : undefined} tone={moved ? "selected" : "default"}>
          {renderPage({ width: 108 })}
        </PageThumb>
      </div>
      <div className="mt-1.5 flex justify-center gap-1.5">
        <button type="button" onClick={() => onMove(position, position - 1)} disabled={position === 0} aria-label={`Pindahkan halaman ${pageNumber} lebih awal`} className={moveButton}>
          <ArrowLeft className="size-3.5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onMove(position, position + 1)} disabled={position === count - 1} aria-label={`Pindahkan halaman ${pageNumber} lebih akhir`} className={moveButton}>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function OrganizeTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  // 1-based page numbers in their new order.
  const [order, setOrder] = useState<number[]>([]);
  const [outputName, setOutputName] = useState("");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // A short hold on touch screens, so a swipe still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function pickFile([picked]: File[]) {
    setFile(picked);
    setOrder([]);
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_diurutkan`);
    setStage("workspace");
  }

  function onPageCount(count: number) {
    // The grid remounts after a failed run; keep the order the user already set.
    setOrder((current) => (current.length === count ? current : identity(count)));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= order.length) return;
    setOrder((current) => arrayMove(current, from, to));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setOrder((current) => arrayMove(current, current.indexOf(Number(active.id)), current.indexOf(Number(over.id))));
  }

  const count = order.length;
  const positionOf = (id: string | number) => order.indexOf(Number(id)) + 1;
  const movedCount = order.filter((pageNumber, index) => pageNumber !== index + 1).length;

  return (
    <ToolFrame tool={tool}>
      {stage === "upload" && (
        <ToolUploadStage tool={tool} heading="Seret file PDF ke sini" sub={`Satu file, maksimal ${formatFileSize(maxFileSize)}`} maxSize={maxFileSize} onFiles={pickFile} />
      )}

      {stage === "workspace" && file && (
        <ToolWorkspace
          heading={file.name}
          sub={count ? `${count} halaman · ${formatFileSize(file.size)}` : formatFileSize(file.size)}
          onReset={reset}
          canvas={
            <>
              <div className="mb-4">
                <CanvasLabel>Seret halaman ke urutan baru ({count} halaman)</CanvasLabel>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={onDragEnd}
                accessibility={{
                  screenReaderInstructions: {
                    draggable: "Tekan spasi untuk mengangkat halaman. Pakai tombol panah untuk memindahkan, spasi lagi untuk meletakkan, atau Escape untuk batal.",
                  },
                  announcements: {
                    onDragStart: ({ active }) => `Halaman ${active.id} diangkat dari posisi ${positionOf(active.id)}.`,
                    onDragOver: ({ active, over }) => (over ? `Halaman ${active.id} sekarang di posisi ${positionOf(over.id)}.` : undefined),
                    onDragEnd: ({ active, over }) => (over ? `Halaman ${active.id} diletakkan di posisi ${positionOf(over.id)}.` : undefined),
                    onDragCancel: ({ active }) => `Batal. Halaman ${active.id} kembali ke posisi ${positionOf(active.id)}.`,
                  },
                }}
              >
                <SortableContext items={order} strategy={rectSortingStrategy}>
                  <PdfThumbGrid
                    file={file}
                    width={108}
                    order={order}
                    onPageCount={onPageCount}
                    className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"
                    renderItem={(pageNumber, renderPage) => (
                      <SortablePage key={pageNumber} pageNumber={pageNumber} position={order.indexOf(pageNumber)} count={count} renderPage={renderPage} onMove={move} />
                    )}
                  />
                </SortableContext>
              </DndContext>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Atur Urutan</SidebarTitle>
              <div className="space-y-3">
                <button type="button" onClick={() => setOrder((current) => [...current].reverse())} disabled={count < 2} className={bulkButton}>
                  <ArrowUpDown className="size-4" aria-hidden="true" /> Balik Urutan
                </button>
                <button type="button" onClick={() => setOrder(identity(count))} disabled={movedCount === 0} className={bulkButton}>
                  <Undo2 className="size-4" aria-hidden="true" /> Kembalikan Urutan Asli
                </button>
                <div className="pt-1">
                  <Field id="organize-name" label="Nama File Hasil">
                    <input id="organize-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                  </Field>
                </div>
                <Stats rows={[{ label: "Halaman berpindah", value: `${movedCount} / ${count}`, accent: movedCount > 0 }]} />
                <RunButton
                  disabled={movedCount === 0}
                  onClick={() => run(() => reorderPages(file, order.map((pageNumber) => pageNumber - 1)), { baseName: outputName, summary: () => `${movedCount} dari ${count} halaman berpindah posisi.` })}
                >
                  Simpan Urutan Baru
                </RunButton>
                {movedCount === 0 && count > 0 && <Hint>Pindahkan minimal 1 halaman.</Hint>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Menyusun ulang halaman…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
