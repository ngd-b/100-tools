import { readBitmap, canvasBlob } from "./local-images.ts";

type OutputFormat = "png" | "jpeg" | "webp";
export type ImageBatchOptions = {
  format: OutputFormat | "auto";
  quality: number;
  targetKB?: number;
  resize: "original" | "percent" | "long-edge" | "exact";
  height?: number;
  lockDimensions?: boolean;
  value: number;
};
export type ProcessedImage = { blob: Blob; filename: string; keptOriginal?: boolean; width: number; height: number };
export type BatchUpdate = { index: number; status: "processing" | "done" | "error" | "cancelled"; result?: ProcessedImage; error?: string };
export const MAX_BATCH_BYTES = 60 * 1024 * 1024;

export function validateBatchImages(files: Pick<File, "name" | "size" | "type">[]) {
  if (!files.length || files.length > 20 || files.reduce((sum, file) => sum + file.size, 0) > 30 * 1024 * 1024) throw new Error("请选择 1–20 张图片，总大小不超过 30 MB。");
  if (files.some((file) => !file.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif|bmp|avif|svg|ico)$/i.test(file.name))) throw new Error("请选择浏览器支持的图片文件。");
}
export function validateBatchOptions(options: ImageBatchOptions) {
  if (!["auto", "png", "jpeg", "webp"].includes(options.format) || !Number.isFinite(options.quality) || options.quality < 0.1 || options.quality > 1) throw new Error("请选择有效的输出格式和质量。");
  if (options.targetKB !== undefined && (!Number.isSafeInteger(options.targetKB) || options.targetKB < 1)) throw new Error("目标大小需为大于 0 的整数（KB）。");
  if (!["original", "percent", "long-edge", "exact"].includes(options.resize)) throw new Error("请选择有效的缩放方式。");
  if (options.resize === "exact") {
    if (![options.value, options.height].every(n => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 16384)) throw new Error("宽和高需为 1–16384 之间的整数。");
  } else if (options.resize !== "original" && (!Number.isInteger(options.value) || options.value < 1 || options.value > (options.resize === "percent" ? 200 : 8192))) throw new Error("缩放比例需为 1–200 的整数，最长边需为 1–8192 像素。");
}
export function batchImageSize(width: number, height: number, options: ImageBatchOptions) {
  validateBatchOptions(options);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error("无效的图片尺寸。");
  const factor = options.resize === "percent" ? options.value / 100 : options.resize === "long-edge" ? Math.min(1, options.value / Math.max(width, height)) : 1;
  const result = options.resize === "exact" ? { width: options.value, height: options.height! } : { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) };
  if (result.width > 16384 || result.height > 16384 || result.width * result.height > 24000000) throw new Error("输出图片超过 2400 万像素或 16384 像素边长，请减小缩放比例。");
  return result;
}
export function batchImageName(name: string, index: number, format: OutputFormat) {
  const basename = name.split(/[\\/]/).pop()!.replace(/\.[^.]*$/, "");
  const stem = Array.from(basename.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_").replace(/^[ .]+|[ .]+$/g, "")).slice(0, 100).join("") || "image";
  return `${String(index + 1).padStart(3, "0")}-${stem}.${format === "jpeg" ? "jpg" : format}`;
}
async function readBatchSource(file: File, signal: AbortSignal): Promise<{ image: CanvasImageSource; width: number; height: number; close: () => void }> {
  try {
    const bitmap = await readBitmap(file);
    return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch (error) {
    // Some browsers can draw SVG/ICO via HTMLImageElement but cannot decode
    // the same blob with createImageBitmap. Keep the original single-image support.
    if ((error as Error).message !== "图片无法读取，请检查文件是否损坏。") throw error;
  }
  signal.throwIfAborted();
  const url = URL.createObjectURL(file), image = new Image();
  image.decoding = "async";
  let abort: () => void = () => {};
  const close = () => { image.src = ""; URL.revokeObjectURL(url); };
  try {
    await new Promise<void>((resolve, reject) => {
      abort = () => reject(signal.reason);
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("图片无法读取，请检查文件是否损坏。"));
      signal.addEventListener("abort", abort, { once: true });
      image.src = url;
    });
    signal.throwIfAborted();
    if (image.naturalWidth > 16384 || image.naturalHeight > 16384 || image.naturalWidth * image.naturalHeight > 24000000) throw new Error("单张图片过大，请先缩小到 2400 万像素以内。");
    return { image, width: image.naturalWidth, height: image.naturalHeight, close };
  } catch (error) { close(); throw error; }
  finally { signal.removeEventListener("abort", abort); image.onload = null; image.onerror = null; }
}

const PNG_MAGIC = 0x89504e47;

async function sourceFormat(file: File): Promise<OutputFormat> {
  const header = new DataView(await file.slice(0, 12).arrayBuffer());
  if (header.byteLength >= 3 && header.getUint16(0) === 0xffd8 && header.getUint8(2) === 0xff) return "jpeg";
  if (header.byteLength === 12 && header.getUint32(0) === 0x52494646 && header.getUint32(8) === 0x57454250) return "webp";
  return "png";
}

async function isStaticPng(file: File) {
  const data = new DataView(await file.arrayBuffer());
  if (data.byteLength < 33 || data.getUint32(0) !== PNG_MAGIC || data.getUint32(4) !== 0x0d0a1a0a) return false;
  // APNG requires its animation control chunk before the first IDAT.
  for (let offset = 8; offset + 12 <= data.byteLength;) {
    const length = data.getUint32(offset);
    const chunk = data.getUint32(offset + 4);
    offset += 12 + length;
    if (offset > data.byteLength || chunk === 0x6163544c) return false;
    if (chunk === 0x49444154) return true;
  }
  return false;
}

async function fitAtFixedSize(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, format: OutputFormat, quality: number, limit: number, signal: AbortSignal) {
  if (format === "png") {
    const { width, height } = canvas;
    const pixels = context.getImageData(0, 0, width, height).data;
    const worker = new Worker(new URL("../workers/png-compressor.worker.ts", import.meta.url));
    let abort: () => void = () => {};
    try {
      const buffer = await new Promise<ArrayBuffer | null>((resolve, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        worker.onmessage = (event: MessageEvent<ArrayBuffer | null>) => resolve(event.data);
        worker.onerror = () => reject(new Error("图片导出失败，请减小尺寸后重试。"));
        worker.postMessage({ pixels, width, height, limit }, [pixels.buffer]);
      });
      if (buffer) return new Blob([buffer], { type: "image/png" });
    } finally {
      signal.removeEventListener("abort", abort);
      worker.terminate();
    }
  } else {
    for (const factor of [0.85, 0.7, 0.5, 0.3, 0.15, 0]) {
      const blob = await canvasBlob(canvas, `image/${format}`, quality * factor);
      signal.throwIfAborted();
      if (blob.type !== `image/${format}`) throw new Error("浏览器不支持所选图片格式。");
      if (blob.size <= limit) return blob;
    }
  }
  throw new Error("按所选尺寸无法达到目标大小，请提高 KB 上限或减小尺寸。");
}

export async function processBatchImage(file: File, options: ImageBatchOptions, signal: AbortSignal): Promise<Omit<ProcessedImage, "filename">> {
  signal.throwIfAborted();
  const bitmap = await readBatchSource(file, signal);
  let canvas: HTMLCanvasElement | undefined;
  try {
    signal.throwIfAborted();
    const dimensions = batchImageSize(bitmap.width, bitmap.height, options);
    const format = options.format === "auto" ? await sourceFormat(file) : options.format;
    const limit = (options.targetKB ?? Infinity) * 1024;
    const sameSize = dimensions.width === bitmap.width && dimensions.height === bitmap.height;
    const canKeep = format === "png" && sameSize && file.size <= limit && await isStaticPng(file);
    signal.throwIfAborted();
    const originalResult = () => ({ blob: file.slice(0, file.size, "image/png"), ...dimensions, keptOriginal: true });
    if (options.targetKB && canKeep) return originalResult();
    canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法创建图片画布。");

    let { width, height } = dimensions;
    while (true) {
      canvas.width = width;
      canvas.height = height;
      if (format === "jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
      }
      const fit = Math.min(width / bitmap.width, height / bitmap.height);
      const drawWidth = options.resize === "exact" ? bitmap.width * fit : width;
      const drawHeight = options.resize === "exact" ? bitmap.height * fit : height;
      context.drawImage(bitmap.image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
      const blob = await canvasBlob(canvas, `image/${format}`, options.quality);
      signal.throwIfAborted();
      if (blob.type !== `image/${format}`) throw new Error("浏览器不支持所选图片格式。");
      if (canKeep && file.size <= blob.size) return originalResult();
      if (blob.size <= limit) return { blob, width, height };
      if (options.resize === "exact" || options.lockDimensions) {
        const compressed = await fitAtFixedSize(canvas, context, format, options.quality, limit, signal);
        return { blob: compressed, width, height };
      }
      if (width === 1 && height === 1) throw new Error("无法压缩到目标大小，请提高上限。");

      // Estimate the next pixel area from the actual encoded size.
      const factor = Math.min(0.9, Math.sqrt(limit / blob.size));
      const longEdge = Math.floor(Math.max(width, height) * factor);
      const scale = longEdge / Math.max(dimensions.width, dimensions.height);
      width = Math.max(1, Math.round(dimensions.width * scale));
      height = Math.max(1, Math.round(dimensions.height * scale));
    }
  } finally { bitmap.close(); if (canvas) { canvas.width = 0; canvas.height = 0; } }
}

export async function runImageBatch(files: File[], options: ImageBatchOptions, signal: AbortSignal,
  update: (event: BatchUpdate) => void,
  processor: typeof processBatchImage = processBatchImage) {
  validateBatchImages(files); validateBatchOptions(options);
  let totalBytes = 0;
  for (let index = 0; index < files.length; index++) {
    if (signal.aborted) { for (let pending = index; pending < files.length; pending++) update({ index: pending, status: "cancelled" }); break; }
    update({ index, status: "processing" });
    try {
      const result = await processor(files[index], options, signal);
      signal.throwIfAborted();
      if (totalBytes + result.blob.size > MAX_BATCH_BYTES) throw new Error("结果总大小超过 60 MB，请降低质量、缩小尺寸或分批处理。");
      totalBytes += result.blob.size;
      const format = options.format === "auto" ? result.blob.type.slice(6) as OutputFormat : options.format;
      update({ index, status: "done", result: { ...result, filename: batchImageName(files[index].name, index, format) } });
    } catch (error) {
      if (signal.aborted) { for (let pending = index; pending < files.length; pending++) update({ index: pending, status: "cancelled" }); break; }
      update({ index, status: "error", error: (error as Error).message || "图片处理失败，请更换图片或重试。" });
    }
    // Yield between files so progress and cancellation remain responsive.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

export async function zipBatchImages(results: ProcessedImage[], signal: AbortSignal) {
  if (!results.length) throw new Error("没有可下载的处理结果。");
  if (results.reduce((sum, item) => sum + item.blob.size, 0) > MAX_BATCH_BYTES) throw new Error("结果总大小超过 60 MB，请降低质量、缩小尺寸或分批处理。");
  const { zip } = await import("fflate");
  const files: Record<string, Uint8Array> = Object.create(null);
  for (const result of results) {
    signal.throwIfAborted();
    if (/[\\/]/.test(result.filename) || Object.hasOwn(files, result.filename)) throw new Error("输出文件名重复或无效，请重新处理。");
    files[result.filename] = new Uint8Array(await result.blob.arrayBuffer());
  }
  signal.throwIfAborted();
  return new Promise<Blob>((resolve, reject) => {
    const abort = () => { terminate(); reject(new DOMException("Aborted", "AbortError")); };
    const terminate = zip(files, { level: 0 }, (error, data) => {
      signal.removeEventListener("abort", abort);
      if (signal.aborted) { reject(new DOMException("Aborted", "AbortError")); return; }
      if (error) reject(error); else resolve(new Blob([new Uint8Array(data)], { type: "application/zip" }));
    });
    signal.addEventListener("abort", abort, { once: true });
  });
}
