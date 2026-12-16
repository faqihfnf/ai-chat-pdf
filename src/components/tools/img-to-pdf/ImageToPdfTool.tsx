"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, inputClass, RunButton, SidebarTitle, Stats, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { imagesToPdf, pageSizeFor, type ImagePdfOptions, type PaperOrientation, type PaperSize } from "@/lib/pdf-tools/images-to-pdf";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("img-to-pdf")!;
const { maxFiles, maxFileSize } = FILE_UPLOAD_LIMITS.IMAGE_TO_PDF;
const ACCEPT = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] };

type Item = { id: string; file: File; url: string; width?: number; height?: number };

const PAPERS: { id: PaperSize; label: string }[] = [
  { id: "a4", label: "A4" },
  { id: "letter", label: "Letter" },
  { id: "fit", label: "Ikuti Gambar" },
];
const ORIENTATIONS: { id: PaperOrientation; label: string }[] = [
  { id: "auto", label: "Otomatis" },
  { id: "portrait", label: "Potret" },
  { id: "landscape", label: "Lanskap" },
];
const MARGINS = [
  { value: 0, label: "Tanpa" },
  { value: 20, label: "Kecil" },
  { value: 40, label: "Besar" },
];

const iconButton = "flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink-2 transition-colors hover:border-brand-ink hover:text-ink disabled:opacity-35 sm:size-7";

function OptionGroup<T extends string | number>({ legend, options, value, onChange }: { legend: string; options: { id: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-ink-2">{legend}</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={cn(
              "min-h-11 rounded-lg border px-1 text-xs font-medium transition-colors sm:min-h-8",
              value === option.id ? "border-brand-ink bg-brand-soft font-semibold text-brand-ink" : "border-line text-ink-2 hover:border-line-strong hover:text-ink"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function ImageToPdfTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [items, setItems] = useState<Item[]>([]);
  const [options, setOptions] = useState<ImagePdfOptions>({ paper: "a4", orientation: "auto", margin: 20 });
  const [outputName, setOutputName] = useState("Pedeef_Gambar");

  // Object URLs for the previews are released when the tool unmounts.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url)), []);

  function addFiles(files: File[]) {
    const room = maxFiles - items.length;
    if (room <= 0) {
      toast.error(`Maksimal ${maxFiles} gambar.`);
      return;
    }
    if (files.length > room) toast.error(`Maksimal ${maxFiles} gambar. Hanya ${room} gambar pertama yang ditambahkan.`);
    const added = files.slice(0, room).map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }));
    setItems((current) => [...current, ...added]);
    setStage("workspace");
  }

  const { getInputProps, open } = useDropzone({
    accept: ACCEPT,
    multiple: true,
    maxSize: maxFileSize,
    noClick: true,
    noKeyboard: true,
    noDrag: true,
    onDropAccepted: addFiles,
    onDropRejected: (rejections) =>
      toast.error(rejections[0]?.errors[0]?.code === "file-too-large" ? `Gambar lebih dari ${formatFileSize(maxFileSize)}. Pilih yang lebih kecil.` : "Hanya gambar JPG dan PNG yang didukung."),
  });

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length) return;
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function remove(id: string) {
    const target = items.find((item) => item.id === id);
    if (target) URL.revokeObjectURL(target.url);
    const next = items.filter((item) => item.id !== id);
    setItems(next);
    if (next.length === 0) setStage("upload");
  }

  function startOver() {
    items.forEach((item) => URL.revokeObjectURL(item.url));
    setItems([]);
    reset();
  }

  const setSize = (id: string, width: number, height: number) => setItems((current) => current.map((item) => (item.id === id ? { ...item, width, height } : item)));
  const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);
  const paperLabel = PAPERS.find((paper) => paper.id === options.paper)!.label;

  return (
    <ToolFrame tool={tool}>
      <input {...getInputProps()} aria-label="Tambah gambar" />

      {stage === "upload" && (
        <ToolUploadStage
          tool={tool}
          heading="Seret gambar JPG atau PNG ke sini"
          sub={`Sampai ${maxFiles} gambar, maksimal ${formatFileSize(maxFileSize)} per gambar`}
          buttonLabel="Pilih Gambar"
          accept={ACCEPT}
          multiple
          maxFiles={maxFiles}
          maxSize={maxFileSize}
          onFiles={addFiles}
        />
      )}

      {stage === "workspace" && (
        <ToolWorkspace
          heading="Atur gambar"
          sub="Satu gambar menjadi satu halaman, sesuai urutan di bawah."
          onReset={startOver}
          canvas={
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <CanvasLabel>Urutan Halaman ({items.length} gambar)</CanvasLabel>
                <button
                  type="button"
                  onClick={open}
                  disabled={items.length >= maxFiles}
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-brand-line bg-brand-soft px-3 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-tint disabled:opacity-40 sm:h-8"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah Gambar
                </button>
              </div>
              <ol className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
                {items.map((item, index) => {
                  const known = item.width !== undefined && item.height !== undefined;
                  const [pageWidth, pageHeight] = known ? pageSizeFor(options, item.width!, item.height!) : [1, 1.414];
                  return (
                    <li key={item.id} className="rounded-xl border border-line bg-canvas p-2">
                      <div className="flex aspect-square items-center justify-center">
                        {/* Page shape and margin as they will come out in the PDF. */}
                        <div
                          className="flex max-h-full max-w-full items-center justify-center border border-line bg-white shadow-sm"
                          style={{
                            aspectRatio: `${pageWidth} / ${pageHeight}`,
                            padding: known ? `${(options.margin / pageWidth) * 100}%` : undefined,
                            [pageWidth >= pageHeight ? "width" : "height"]: "100%",
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- local object URL, next/image cannot optimise it */}
                          <img
                            src={item.url}
                            alt={`Pratinjau ${item.file.name}`}
                            onLoad={(event) => setSize(item.id, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      </div>
                      <p className="mt-2 truncate text-xs font-semibold text-ink">
                        <span className="font-mono text-brand-ink">{String(index + 1).padStart(2, "0")}</span> {item.file.name}
                      </p>
                      <p className="font-mono text-[11px] text-ink-3">{formatFileSize(item.file.size)}</p>
                      <div className="mt-1.5 flex justify-between gap-1">
                        <div className="flex gap-1">
                          <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} aria-label={`Majukan ${item.file.name}`} className={iconButton}>
                            <ArrowLeft className="size-3.5" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => move(index, index + 1)} disabled={index === items.length - 1} aria-label={`Mundurkan ${item.file.name}`} className={iconButton}>
                            <ArrowRight className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          aria-label={`Hapus ${item.file.name}`}
                          className="flex size-11 items-center justify-center rounded-md border border-transparent text-ink-3 transition-colors hover:border-danger-line hover:bg-danger-soft hover:text-danger sm:size-7"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan Halaman</SidebarTitle>
              <div className="space-y-4">
                <OptionGroup legend="Ukuran Kertas" options={PAPERS} value={options.paper} onChange={(paper) => setOptions({ ...options, paper })} />
                <OptionGroup legend="Orientasi" options={ORIENTATIONS} value={options.orientation} onChange={(orientation) => setOptions({ ...options, orientation })} />
                <OptionGroup legend="Margin" options={MARGINS.map((margin) => ({ id: margin.value, label: margin.label }))} value={options.margin} onChange={(margin) => setOptions({ ...options, margin })} />
                <Field id="img-name" label="Nama File Hasil">
                  <input id="img-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <Stats
                  rows={[
                    { label: "Jumlah halaman", value: `${items.length} hlm` },
                    { label: "Kertas", value: paperLabel },
                    { label: "Total ukuran gambar", value: formatFileSize(totalSize), accent: true },
                  ]}
                />
                <RunButton
                  disabled={items.length === 0}
                  onClick={() => run(() => imagesToPdf(items.map((item) => item.file), options), { baseName: outputName, summary: () => `${items.length} gambar dijadikan PDF ${items.length} halaman.` })}
                >
                  Buat PDF
                </RunButton>
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label={`Membuat PDF dari ${items.length} gambar…`} />}
      {stage === "done" && result && <ToolDone result={result} onReset={startOver} />}
    </ToolFrame>
  );
}
