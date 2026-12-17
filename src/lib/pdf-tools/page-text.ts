import { degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type TextPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";

/** Distance from the page edge, in PDF points (about 1 cm). */
export const EDGE_MARGIN = 28;
const CAP_HEIGHT = 0.72;
const INK = rgb(0.094, 0.094, 0.106);

export const splitPosition = (position: TextPosition) => position.split("-") as ["top" | "bottom", "left" | "center" | "right"];

/** Where the text starts on the page as the reader sees it: left edge and baseline, from the bottom-left. */
export function textSpot(position: TextPosition, width: number, height: number, textWidth: number, fontSize: number) {
  const [vertical, horizontal] = splitPosition(position);
  const x = horizontal === "left" ? EDGE_MARGIN : horizontal === "right" ? width - EDGE_MARGIN - textWidth : (width - textWidth) / 2;
  const y = vertical === "top" ? height - EDGE_MARGIN - fontSize * CAP_HEIGHT : EDGE_MARGIN;
  return { x, y };
}

// Pages can carry a /Rotate. Positions are worked out on the page as displayed, then mapped
// back to the page's own coordinates, so text set to "bottom" stays at the visual bottom.
export function drawTextAt(page: PDFPage, position: TextPosition, text: string, size: number, font: PDFFont) {
  const box = page.getCropBox();
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = rotation === 90 || rotation === 270;
  const { x: vx, y: vy } = textSpot(position, sideways ? box.height : box.width, sideways ? box.width : box.height, font.widthOfTextAtSize(text, size), size);

  let x = vx;
  let y = vy;
  if (rotation === 90) [x, y] = [box.width - vy, vx];
  else if (rotation === 180) [x, y] = [box.width - vx, box.height - vy];
  else if (rotation === 270) [x, y] = [vy, box.height - vx];

  page.drawText(text, { x: box.x + x, y: box.y + y, size, font, color: INK, rotate: degrees(rotation) });
}

/** Each page's size as displayed (crop box, after /Rotate), for the on-screen preview. */
export function visualPageSizes(pages: PDFPage[]) {
  return pages.map((page) => {
    const { width, height } = page.getCropBox();
    const sideways = Math.abs(page.getRotation().angle) % 180 === 90;
    return sideways ? { width: height, height: width } : { width, height };
  });
}
