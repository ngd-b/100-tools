"use client";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { ToolPanel, ToolHint, ToolFeedback, BusyIcon } from "@/components/ToolWorkspace";
import { ImageUploadZone } from "@/components/ImageUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadBlob } from "@/lib/local-images";
import { parsePageSelection } from "@/lib/pdf-pages";
import type { PdfImage } from "@/lib/pdf-images";

type Result = PdfImage & { url: string };
export function PdfToImage() {
  const { t } = useI18n();
  const [source, setSource] = useState<{ file: File; count: number } | null>(null);
  const [range, setRange] = useState("");
  const [dpi, setDpi] = useState(144);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const urls = useRef<string[]>([]);
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => { operation.current?.abort(); urls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  function clear() { urls.current.forEach((url) => URL.revokeObjectURL(url)); urls.current = []; setResults([]); setError(""); setProgress(""); }
  async function load(file: File) {
    clear(); setSource(null); setBusy(true);
    const controller = new AbortController(); operation.current = controller;
    try {
      const { inspectPdf, validatePdfFiles } = await import("@/lib/pdf-merge");
      validatePdfFiles([file]);
      const count = await inspectPdf(new Uint8Array(await file.arrayBuffer()));
      if (controller.signal.aborted) return;
      setSource({ file, count }); setRange(`1-${Math.min(count, 20)}`);
    } catch (error) { if (!controller.signal.aborted) setError((error as Error).message); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  async function render() {
    if (!source) return;
    clear(); setBusy(true);
    const controller = new AbortController(); operation.current = controller;
    try {
      parsePageSelection(range, source.count, 20);
      setProgress("正在读取和处理 PDF…");
      const { pdfToImages } = await import("@/lib/pdf-images");
      const images = await pdfToImages(new Uint8Array(await source.file.arrayBuffer()), { range, dpi, format, signal: controller.signal,
        progress: (done, total) => { if (!controller.signal.aborted) setProgress(t("已渲染 {0}/{1} 页", [done, total])); } });
      if (controller.signal.aborted) return;
      const next = images.map((image) => ({ ...image, url: URL.createObjectURL(image.blob) }));
      urls.current = next.map((image) => image.url); setResults(next);
    } catch (error) {
      if (!controller.signal.aborted) setError(/[\u3400-\u9fff]/.test((error as Error).message) ? (error as Error).message : "PDF 渲染失败，请更换文件或降低分辨率后重试。");
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }
  async function downloadZip() {
    setError(""); setBusy(true);
    const controller = new AbortController(); operation.current = controller;
    try {
      const { zipPdfImages } = await import("@/lib/pdf-images");
      const blob = await zipPdfImages(results);
      if (!controller.signal.aborted) downloadBlob(blob, "pdf-pages.zip");
    } catch { if (!controller.signal.aborted) setError("打包失败，请尝试逐页下载。"); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <div className="tool-workspace">
    <fieldset disabled={busy}>
      <ToolPanel title={t("PDF 文件")}>
        <ImageUploadZone accept="application/pdf,.pdf" title="拖拽 PDF 到此处，或" buttonLabel="选择 PDF" onFile={load} />
        {source && <p className="break-all text-sm">{source.file.name} · {t("{0} 页", [source.count])}</p>}
      </ToolPanel>
      {source && <ToolPanel title={t("导出设置")}>
        <div className="workspace-fields">
          <label>{t("导出页码")}<Input value={range} maxLength={5000} placeholder="1-3,5" onChange={(event) => { setRange(event.target.value); clear(); }} /></label>
          <label>{t("分辨率")}<select value={dpi} onChange={(event) => { setDpi(Number(event.target.value)); clear(); }}>{[72, 144, 216].map((value) => <option key={value} value={value}>{value} DPI</option>)}</select></label>
          <label>{t("输出格式")}<select value={format} onChange={(event) => { setFormat(event.target.value as "png" | "jpeg"); clear(); }}><option value="png">PNG</option><option value="jpeg">JPEG</option></select></label>
        </div>
        <Button variant="gradient" onClick={render}><BusyIcon busy={busy} />{t("渲染图片")}</Button>
      </ToolPanel>}
    </fieldset>
    <ToolFeedback>{t(progress)}</ToolFeedback>
    {busy && !results.length && <Button variant="secondary" onClick={() => { operation.current?.abort(); setBusy(false); setProgress("已取消"); }}>{t("取消处理")}</Button>}
    <ToolFeedback error>{t(error)}</ToolFeedback>
    {!!results.length && <ToolPanel title={t("导出结果")} actions={<Button variant="gradient" disabled={busy} onClick={downloadZip}>{t("打包下载 ZIP")}</Button>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {results.map((image) => <article key={image.page} className="min-w-0 rounded-lg border border-gray-200 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt={t("第 {0} 页", [image.page])} className="max-h-72 w-full object-contain" />
          <p className="my-3 text-sm">{t("第 {0} 页", [image.page])} · {image.width} × {image.height} px</p>
          <Button variant="outline" disabled={busy} onClick={() => downloadBlob(image.blob, image.filename)}>{t("下载图片")}</Button>
        </article>)}
      </div>
    </ToolPanel>}
    <ToolHint>{t("本地处理单个 PDF，最多 50 MB、500 页，每次导出最多 20 页。支持 PNG/JPEG 与 72/144/216 DPI；单页最多 1600 万像素、8192 像素边长，结果合计不超过 60 MB。不支持加密和交互表单，不执行 OCR。")}</ToolHint>
  </div>;
}
