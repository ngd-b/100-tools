import { inspectPdf } from "./pdf-merge.ts";
import { parsePageSelection, pdfRenderSize } from "./pdf-pages.ts";
import { canvasBlob } from "./local-images.ts";
export type PdfImage = { page: number; blob: Blob; width: number; height: number; filename: string };
export async function openPdfPreview(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist");
  // Versioned, same-origin worker/resources are copied from the pinned dependency.
  const assets = `/pdfjs/${pdfjs.version}/`;
  pdfjs.GlobalWorkerOptions.workerSrc = `${assets}pdf.worker.min.mjs`;
  return pdfjs.getDocument({ data: bytes.slice(), cMapUrl: `${assets}cmaps/`, cMapPacked: true,
    standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/`, iccUrl: `${assets}iccs/`,
    stopAtErrors: true, enableXfa: false, useSystemFonts: true });
}

export async function pdfToImages(bytes: Uint8Array, options: {
  range: string; dpi: number; format: "png" | "jpeg"; signal: AbortSignal; progress: (done: number, total: number) => void;
}): Promise<PdfImage[]> {
  const count = await inspectPdf(bytes);
  const pages = parsePageSelection(options.range, count, 20);
  options.signal.throwIfAborted();
  const task = await openPdfPreview(bytes);
  const abort = () => { void task.destroy(); };
  options.signal.addEventListener("abort", abort, { once: true });
  const results: PdfImage[] = [];
  let size = 0;
  try {
    options.signal.throwIfAborted();
    const document = await task.promise;
    for (const number of pages) {
      options.signal.throwIfAborted();
      const page = await document.getPage(number);
      const original = page.getViewport({ scale: 1 });
      const dimensions = pdfRenderSize(original.width, original.height, options.dpi);
      const viewport = page.getViewport({ scale: options.dpi / 72 });
      const canvas = window.document.createElement("canvas");
      canvas.width = dimensions.width; canvas.height = dimensions.height;
      try {
        const context = canvas.getContext("2d");
        if (!context) throw new Error("无法创建图片画布。");
        const render = page.render({ canvas, canvasContext: context, viewport, background: "rgb(255,255,255)" });
        const cancel = () => render.cancel();
        options.signal.addEventListener("abort", cancel, { once: true });
        try { await render.promise; } finally { options.signal.removeEventListener("abort", cancel); }
        options.signal.throwIfAborted();
        const blob = await canvasBlob(canvas, `image/${options.format}`);
        if (blob.type !== `image/${options.format}`) throw new Error("浏览器不支持所选图片格式。");
        size += blob.size;
        if (size > 60 * 1024 * 1024) throw new Error("导出结果超过 60 MB，请减少页数或降低分辨率。");
        results.push({ page: number, blob, ...dimensions, filename: `page-${String(number).padStart(4, "0")}.${options.format === "jpeg" ? "jpg" : "png"}` });
        options.progress(results.length, pages.length);
      } finally { canvas.width = 0; canvas.height = 0; page.cleanup(); }
    }
    return results;
  } finally {
    options.signal.removeEventListener("abort", abort);
    await task.destroy();
  }
}

export async function zipPdfImages(images: PdfImage[]) {
  const { zipSync } = await import("fflate");
  const files: Record<string, Uint8Array> = {};
  for (const image of images) files[image.filename] = new Uint8Array(await image.blob.arrayBuffer());
  return new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: "application/zip" });
}
