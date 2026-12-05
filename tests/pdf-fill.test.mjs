import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, PDFName, degrees } from "pdf-lib";
import { exportFilledPdf, fitStamp } from "../src/lib/pdf-fill.ts";
import { inspectPdf } from "../src/lib/pdf-merge.ts";

test("stamps stay inside the visible page when added, edited or dragged", () => {
  const page = { width: 300, height: 200 };
  const stamp = { x: -5, y: 196, width: 50, height: 20 };
  assert.deepEqual(fitStamp(stamp, page), { ...stamp, x: 0, y: 180 });
  assert.deepEqual(fitStamp({ ...stamp, width: 600 }, page), { x: 0, y: 190, width: 300, height: 10 });
  const selected = { ...stamp, bounds: { width: 15, height: 8 } };
  assert.deepEqual(fitStamp(selected, page), { ...selected, x: 0, y: 194, width: 15, height: 6 });
});

test("a rotated, cropped PDF displays the exported mark at its preview coordinates", async () => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await PDFDocument.create();
  for (const angle of [0, 90, 180, 270]) {
    const page = doc.addPage([220, 180]);
    page.setCropBox(30, 24, 160, 120);
    page.setRotation(degrees(angle));
    page.node.set(PDFName.of("UserUnit"), doc.context.obj(2));
  }
  const bytes = await doc.save();
  const src = getDocument({ data: bytes.slice() });
  const views = new Map();
  try {
    const preview = await src.promise;
    for (let i = 1; i <= 4; i++) views.set(i, (await preview.getPage(i)).getViewport({ scale: 1 }));
  } finally { await src.destroy(); }
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const stamps = [...views.keys()].map(page => ({ page, id: page, image, x: 38, y: 54, width: 42, height: 16, size: 14 }));
  const output = await exportFilledPdf(bytes, stamps, views);
  const task = getDocument({ data: new Uint8Array(await output.arrayBuffer()) });
  try {
    const filled = await task.promise;
    assert.equal(filled.numPages, 4);
    for (let i = 1; i <= 4; i++) {
      const page = await filled.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      const { canvas, context } = filled.canvasFactory.create(viewport.width, viewport.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const pixel = (x, y) => context.getImageData(x, y, 1, 1).data[0];
      assert.ok(pixel(39, 55) < 20 && pixel(78, 68) < 20, 'stamp corners');
      assert.ok(pixel(35, 55) > 240 && pixel(79, 72) > 240, 'outside stamp');
    }
  } finally { await task.destroy(); }
});

test("reject XFA-only forms before the PDF writer discards the form", async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.catalog.getOrCreateAcroForm().dict.set(PDFName.of("XFA"), doc.context.obj([]));
  await assert.rejects(inspectPdf(await doc.save()), /表单/);
});
