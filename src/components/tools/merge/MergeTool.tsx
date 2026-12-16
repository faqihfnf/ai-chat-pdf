"use client";

import { useState } from "react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, Stats, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { loadPdf } from "@/lib/pdf-tools/load";
import { mergePdfs } from "@/lib/pdf-tools/merge";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("merge")!;
const { maxFiles, maxFileSize, minFiles } = FILE_UPLOAD_LIMITS.MERGE_PDF;

// pages: null while counting, -1 when pdf-lib could not read the file.
type Item = { id: string; file: File; pages: number | null };

const iconButton = "flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink-2 transition-colors hover:border-brand-ink hover:text-ink disabled:opacity-35 sm:size-8";

function pagesLabel(pages: number | null) {
  if (pages === null) return "Menghitung halaman…";
  if (pages < 0) return "Tidak bisa dibaca";
  return `${pages} halaman`;
}

type RowProps = { item: Item; index: number; count: number; onMove: (from: number, to: number) => void; onRemove: (id: string) => void };

function FileRow({ item, index, count, onMove, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const name = item.file.name;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center justify-between gap-2 rounded-xl border bg-canvas p-2.5 sm:gap-3 sm:p-3", isDragging ? "relative z-10 border-brand-ink shadow-md" : "border-line")}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Seret untuk memindahkan ${name}`}
          className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-ink-3 hover:text-ink active:cursor-grabbing sm:size-8"
        >
          <GripVertical className="size-4" aria-hidden="true" />
        </button>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface font-mono text-xs font-bold text-brand-ink">{String(index + 1).padStart(2, "0")}</span>
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-ink sm:text-sm">{name}</p>
          <p className={cn("font-mono text-[11px]", item.pages !== null && item.pages < 0 ? "text-danger" : "text-ink-3")}>
            {pagesLabel(item.pages)} &middot; {formatFileSize(item.file.size)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={() => onMove(index, index - 1)} disabled={index === 0} aria-label={`Naikkan ${name}`} className={iconButton}>
          <ArrowUp className="size-3.5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onMove(index, index + 1)} disabled={index === count - 1} aria-label={`Turunkan ${name}`} className={iconButton}>
          <ArrowDown className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label={`Hapus ${name} dari daftar`}
          className="flex size-11 items-center justify-center rounded-md border border-transparent text-ink-3 transition-colors hover:border-danger-line hover:bg-danger-soft hover:text-danger sm:size-8"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export default function MergeTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [items, setItems] = useState<Item[]>([]);
  const [outputName, setOutputName] = useState("Pedeef_Gabungan");

  function addFiles(files: File[]) {
    const room = maxFiles - items.length;
    if (room <= 0) {
      toast.error(`Maksimal ${maxFiles} file.`);
      return;
    }
    if (files.length > room) toast.error(`Maksimal ${maxFiles} file. Hanya ${room} file pertama yang ditambahkan.`);
    const added = files.slice(0, room).map((file) => ({ id: crypto.randomUUID(), file, pages: null }));
    setItems((current) => [...current, ...added]);
    setStage("workspace");
    for (const item of added) {
      loadPdf(item.file)
        .then((doc) => doc.getPageCount())
        .catch(() => -1)
        .then((pages) => setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, pages } : entry))));
    }
  }

  const { getInputProps, open } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    multiple: true,
    maxSize: maxFileSize,
    noClick: true,
    noKeyboard: true,
    noDrag: true,
    onDropAccepted: addFiles,
    onDropRejected: (rejections) =>
      toast.error(rejections[0]?.errors[0]?.code === "file-too-large" ? `File lebih dari ${formatFileSize(maxFileSize)}. Pilih file yang lebih kecil.` : "Hanya file PDF yang bisa digabungkan."),
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length) return;
    setItems((current) => arrayMove(current, from, to));
  }

  function remove(id: string) {
    const next = items.filter((item) => item.id !== id);
    setItems(next);
    if (next.length === 0) setStage("upload");
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setItems((current) => arrayMove(current, current.findIndex((item) => item.id === active.id), current.findIndex((item) => item.id === over.id)));
  }

  function startOver() {
    setItems([]);
    reset();
  }

  const position = (id: string | number) => items.findIndex((item) => item.id === id) + 1;
  const fileName = (id: string | number) => items.find((item) => item.id === id)?.file.name ?? "File";
  const counted = items.every((item) => item.pages !== null);
  const totalPages = items.reduce((sum, item) => sum + Math.max(item.pages ?? 0, 0), 0);
  const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);
  const canRun = items.length >= minFiles;

  return (
    <ToolFrame tool={tool}>
      <input {...getInputProps()} aria-label="Tambah file PDF" />

      {stage === "upload" && (
        <ToolUploadStage
          tool={tool}
          heading="Seret file PDF ke sini"
          sub={`Pilih 2 sampai ${maxFiles} file, maksimal ${formatFileSize(maxFileSize)} per file`}
          buttonLabel="Pilih File PDF"
          multiple
          maxFiles={maxFiles}
          maxSize={maxFileSize}
          onFiles={addFiles}
        />
      )}

      {stage === "workspace" && (
        <ToolWorkspace
          heading="Atur urutan dokumen"
          sub="Halaman digabung sesuai urutan di daftar ini."
          onReset={startOver}
          canvas={
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <CanvasLabel>Urutan Dokumen ({items.length} file)</CanvasLabel>
                <button
                  type="button"
                  onClick={open}
                  disabled={items.length >= maxFiles}
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-brand-line bg-brand-soft px-3 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-tint disabled:opacity-40 sm:h-8"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah File PDF
                </button>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={onDragEnd}
                accessibility={{
                  screenReaderInstructions: {
                    draggable: "Tekan spasi untuk mengangkat file. Pakai panah atas dan bawah untuk memindahkan, spasi lagi untuk meletakkan, atau Escape untuk batal.",
                  },
                  announcements: {
                    onDragStart: ({ active }) => `${fileName(active.id)} diangkat dari posisi ${position(active.id)}.`,
                    onDragOver: ({ active, over }) => (over ? `${fileName(active.id)} sekarang di posisi ${position(over.id)}.` : undefined),
                    onDragEnd: ({ active, over }) => (over ? `${fileName(active.id)} diletakkan di posisi ${position(over.id)}.` : undefined),
                    onDragCancel: ({ active }) => `Batal. ${fileName(active.id)} kembali ke posisi ${position(active.id)}.`,
                  },
                }}
              >
                <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                  <ol className="space-y-2.5">
                    {items.map((item, index) => (
                      <FileRow key={item.id} item={item} index={index} count={items.length} onMove={move} onRemove={remove} />
                    ))}
                  </ol>
                </SortableContext>
              </DndContext>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan Gabung</SidebarTitle>
              <div className="space-y-4">
                <Field id="merge-name" label="Nama File Hasil">
                  <input id="merge-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <Stats
                  rows={[
                    { label: "Total Dokumen", value: `${items.length} file` },
                    { label: "Total Halaman", value: counted ? `${totalPages} hlm` : "…" },
                    { label: "Total Ukuran Awal", value: formatFileSize(totalSize), accent: true },
                  ]}
                />
                <RunButton disabled={!canRun} onClick={() => run(() => mergePdfs(items.map((item) => item.file)), { baseName: outputName, summary: () => `${items.length} file digabung menjadi ${totalPages} halaman.` })}>
                  Gabungkan {items.length} PDF
                </RunButton>
                {!canRun && <Hint>Tambahkan minimal 2 file PDF untuk digabungkan.</Hint>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label={`Menggabungkan ${items.length} PDF…`} />}
      {stage === "done" && result && <ToolDone result={result} onReset={startOver} />}
    </ToolFrame>
  );
}
