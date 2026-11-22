import { PDFDocument, degrees } from "pdf-lib";
import { loadPdf } from "./pdf-merge.ts";
import { validatePageEdits, type PdfPageEdit } from "./pdf-pages.ts";

export async function inspectPdfPages(bytes: Uint8Array) {
  const document = await loadPdf(bytes);
  return document.getPages().map((page, index) => ({ page: index + 1, width: page.getWidth(), height: page.getHeight(), rotation: page.getRotation().angle }));
}

export async function organizePdf(bytes: Uint8Array, edits: PdfPageEdit[]) {
  const source = await loadPdf(bytes);
  validatePageEdits(edits, source.getPageCount());
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, edits.map((edit) => edit.page - 1));
  for (let index = 0; index < pages.length; index++) {
    const page = pages[index];
    page.setRotation(degrees(((page.getRotation().angle + edits[index].rotation) % 360 + 360) % 360));
    output.addPage(page);
  }
  return output.save();
}
