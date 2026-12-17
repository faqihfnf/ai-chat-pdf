import {
  AnnotationFlags,
  concatTransformationMatrix,
  drawObject,
  PDFArray,
  PDFBool,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFRef,
  PDFStream,
  popGraphicsState,
  pushGraphicsState,
  StandardFonts,
  type PDFDocument,
  type PDFFont,
  type PDFPage,
  type PDFWidgetAnnotation,
} from "pdf-lib";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";

type Matrix = [number, number, number, number, number, number];

export async function inspectForm(file: File) {
  const doc = await loadPdf(file);
  return { fieldCount: doc.getForm().getFields().length, pageCount: doc.getPageCount() };
}

const numbers = (array: PDFArray | undefined) => array?.asArray().map((item) => (item instanceof PDFNumber ? item.asNumber() : 0)) ?? [];

// The widget's normal appearance stream. Checkboxes and radio buttons keep one stream per state
// under N, and AS names the one showing. Read without ensureAP(), which would add an empty AP.
function appearanceRef(widget: PDFWidgetAnnotation) {
  const normal = widget.AP()?.get(PDFName.of("N"));
  if (normal instanceof PDFRef) return normal;
  if (normal instanceof PDFDict) {
    const state = normal.get(widget.getAppearanceState() ?? PDFName.of("Off"));
    return state instanceof PDFRef ? state : undefined;
  }
  return undefined;
}

// Maps the appearance's bounding box (after its own Matrix) onto the widget rectangle, as
// PDF 32000 section 12.5.5 describes. pdf-lib's own flatten ignores BBox and Matrix.
function placement(doc: PDFDocument, ref: PDFRef, rect: number[]): Matrix | undefined {
  const stream = doc.context.lookup(ref);
  if (!(stream instanceof PDFStream)) return undefined;
  const [bx1, by1, bx2, by2] = numbers(stream.dict.lookupMaybe(PDFName.of("BBox"), PDFArray));
  if (bx2 === undefined) return undefined;
  const m = numbers(stream.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray));
  const [a, b, c, d, e, f] = m.length === 6 ? m : [1, 0, 0, 1, 0, 0];
  const corners = [
    [bx1, by1],
    [bx2, by1],
    [bx1, by2],
    [bx2, by2],
  ].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (maxX - minX <= 0 || maxY - minY <= 0) return undefined;

  const [rx1, ry1, rx2, ry2] = rect;
  const [left, bottom] = [Math.min(rx1, rx2), Math.min(ry1, ry2)];
  const sx = Math.abs(rx2 - rx1) / (maxX - minX);
  const sy = Math.abs(ry2 - ry1) / (maxY - minY);
  return [sx, 0, 0, sy, left - minX * sx, bottom - minY * sy];
}

function widgetPage(doc: PDFDocument, pages: PDFPage[], widget: PDFWidgetAnnotation, ref: PDFRef | undefined) {
  const pageRef = widget.P();
  return pages.find((page) => page.ref === pageRef) ?? (ref ? doc.findPageForAnnotationRef(ref) : undefined);
}

// Draws every form field's current appearance into its page and removes the fields, so the
// filled-in values become ordinary page content. A field whose appearance cannot be placed is
// left interactive instead of being removed with its value.
export async function flattenPdf(file: File): Promise<ProcessedFile> {
  const doc = await loadPdf(file);
  const form = doc.getForm();
  const fields = form.getFields();
  if (fields.length === 0) throw new PdfToolError("PDF ini tidak punya kolom formulir, jadi tidak ada yang perlu dikunci.");

  // NeedAppearances asks the viewer to redraw fields, so the stored appearances may be stale.
  const stale = form.acroForm.dict.lookup(PDFName.of("NeedAppearances")) === PDFBool.True;
  const pages = doc.getPages();
  let font: PDFFont | undefined;
  let flattened = 0;
  let skipped = 0;

  for (const field of fields) {
    const widgets = field.acroField.getWidgets();
    if (stale || widgets.some((widget) => !appearanceRef(widget))) {
      // Redrawn with Helvetica. Text outside its character set (Arabic, CJK, emoji) throws; the
      // stored appearance would then be stale or missing, so the field stays interactive.
      try {
        font ??= await doc.embedFont(StandardFonts.Helvetica);
        if (stale) form.markFieldAsDirty(field.ref);
        if (field.needsAppearancesUpdate()) field.defaultUpdateAppearances(font);
      } catch {
        skipped++;
        continue;
      }
    }

    const drawable = widgets.map((widget) => {
      const ref = doc.context.getObjectRef(widget.dict);
      const page = widgetPage(doc, pages, widget, ref);
      const hidden = (widget.getFlags() & AnnotationFlags.Hidden) !== 0;
      const appearance = appearanceRef(widget);
      const matrix = appearance && page && !hidden ? placement(doc, appearance, numbers(widget.dict.lookupMaybe(PDFName.of("Rect"), PDFArray))) : undefined;
      return { widget, ref, page, hidden, appearance, matrix };
    });
    // A visible widget we cannot draw would lose its value; leave the whole field interactive.
    if (drawable.some((item) => !item.hidden && item.page && item.appearance && !item.matrix)) {
      skipped++;
      continue;
    }

    for (const { ref, page, appearance, matrix } of drawable) {
      if (page && appearance && matrix) {
        const name = page.node.newXObject("FlatWidget", appearance);
        page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...matrix), drawObject(name), popGraphicsState());
      }
      if (page && ref) page.node.removeAnnot(ref);
      // pdf-lib still writes unreferenced objects; drop the widget so the file does not keep it.
      if (ref) doc.context.delete(ref);
    }
    form.acroForm.removeField(field.acroField);
    doc.context.delete(field.ref);
    flattened++;
  }

  if (flattened === 0) throw new PdfToolError("Kolom formulir di PDF ini tidak bisa dikunci. Coba simpan ulang PDF-nya dari aplikasi pengisi formulir.");
  if (form.getFields().length === 0) doc.catalog.delete(PDFName.of("AcroForm"));

  const message = skipped ? `${flattened} kolom dikunci. ${skipped} kolom dibiarkan bisa diisi karena isinya tidak bisa digambar ulang.` : `${flattened} kolom formulir dikunci menjadi teks biasa.`;
  // save() would redraw dirty fields with Helvetica and throw on the ones skipped above.
  return { data: await doc.save({ updateFieldAppearances: false }), extension: "pdf", message };
}
