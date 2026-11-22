import { readBitmap, canvasBlob } from "./local-images.ts";

export type ImageBatchOptions = {
  format: "png" | "jpeg" | "webp";
  quality: number;
  resize: "original" | "percent" | "long-edge";
  value: number;
};
export type ProcessedImage = { blob: Blob; filename: string; width: number; height: number };
export type BatchUpdate = { index: number; status: "processing" | "done" | "error" | "cancelled"; result?: ProcessedImage; error?: string };
export const MAX_BATCH_BYTES = 60 * 1024 * 1024;

export function validateBatchImages(files: Pick<File, "name" | "size" | "type">[]) {
  if (!files.length || files.length > 20 || files.reduce((sum, file) => sum + file.size, 0) > 30 * 1024 * 1024) throw new Error("请选择 1–20 张图片，总大小不超过 30 MB。");
  if (files.some((file) => !file.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif|bmp|avif|svg|ico)$/i.test(file.name))) throw new Error("请选择浏览器支持的图片文件。");
}
export function validateBatchOptions(options: ImageBatchOptions) {
  if (!["png", "jpeg", "webp"].includes(options.format) || !Number.isFinite(options.quality) || options.quality < 0.1 || options.quality > 1) throw new Error("请选择有效的输出格式和质量。");
  if (!["original", "percent", "long-edge"].includes(options.resize)) throw new Error("请选择有效的缩放方式。");
  if (options.resize !== "original" && (!Number.isInteger(options.value) || options.value < 1 || options.value > (options.resize === "percent" ? 200 : 8192))) throw new Error("缩放比例需为 1–200 的整数，最长边需为 1–8192 像素。");
}
export function batchImageSize(width: number, height: number, options: ImageBatchOptions) {
  validateBatchOptions(options);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error("无效的图片尺寸。");
  const factor = options.resize === "percent" ? options.value / 100 : options.resize === "long-edge" ? Math.min(1, options.value / Math.max(width, height)) : 1;
  const result = { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) };
  if (result.width > 16384 || result.height > 16384 || result.width * result.height > 24000000) throw new Error("输出图片超过 2400 万像素或 16384 像素边长，请减小缩放比例。");
  return result;
}
export function batchImageName(name: string, index: number, format: ImageBatchOptions["format"]) {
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

export async function processBatchImage(file: File, options: ImageBatchOptions, signal: AbortSignal): Promise<Omit<ProcessedImage, "filename">> {
  signal.throwIfAborted();
  const bitmap = await readBatchSource(file, signal);
  let canvas: HTMLCanvasElement | undefined;
  try {
    signal.throwIfAborted();
    const dimensions = batchImageSize(bitmap.width, bitmap.height, options);
    canvas = document.createElement("canvas"); canvas.width = dimensions.width; canvas.height = dimensions.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法创建图片画布。");
    if (options.format === "jpeg") { context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.drawImage(bitmap.image, 0, 0, canvas.width, canvas.height);
    const blob = await canvasBlob(canvas, `image/${options.format}`, options.quality);
    signal.throwIfAborted();
    if (blob.type !== `image/${options.format}`) throw new Error("浏览器不支持所选图片格式。");
    return { blob, ...dimensions };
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
      update({ index, status: "done", result: { ...result, filename: batchImageName(files[index].name, index, options.format) } });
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
