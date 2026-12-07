"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, Download } from "lucide-react";
import { OriginalImageInfo } from "@/components/OriginalImageInfo";
import { useI18n } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { LocalFileQueue } from "@/components/LocalFileQueue";
import { ToolPanel, ToolHint, ToolFeedback, BusyIcon } from "@/components/ToolWorkspace";
import { downloadBlob, formatImageBytes as size } from "@/lib/local-images";
import { validateBatchImages, type ImageBatchOptions, type ProcessedImage } from "@/lib/image-batch";

type Row = { status: "pending" | "processing" | "done" | "error" | "cancelled"; result?: ProcessedImage & { url: string }; error?: string };
const labels = { pending: "待处理", processing: "处理中…", done: "已完成", error: "处理失败", cancelled: "已取消" };

function BatchPreview({ file, result, onClose }: { file: File; result: NonNullable<Row["result"]>; onClose: () => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const original = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const position = { left: window.scrollX, top: window.scrollY };
    const url = URL.createObjectURL(file);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (original.current) original.current.src = url;
    const modal = dialog.current;
    modal?.showModal();
    return () => { modal?.close(); URL.revokeObjectURL(url); document.body.style.overflow = overflow; previous?.focus({ preventScroll: true }); window.scrollTo({ ...position, behavior: "instant" }); };
  }, [file]);
  const reduction = (1 - result.blob.size / file.size) * 100;
  return <dialog ref={dialog} aria-labelledby="batch-preview-title" className="m-auto max-h-[90vh] overflow-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-xl backdrop:bg-black/40" style={{ width: "calc(100% - 2rem)", maxWidth: "56rem" }} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="mb-5 flex items-start justify-between gap-4"><div className="min-w-0"><h2 id="batch-preview-title" className="font-semibold">{t("原图与处理结果")}</h2><p className="mt-1 break-all text-xs text-gray-500">{file.name}</p></div><Button variant="secondary" onClick={onClose}>{t("关闭")}</Button></div>
    <div className="grid gap-5 sm:grid-cols-2">
      <section><h3 className="mb-3 text-sm"><OriginalImageInfo bytes={file.size} {...dimensions} /></h3>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={original} onLoad={({ currentTarget }) => setDimensions({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })} alt={t("原始图片")} className="max-h-80 w-full rounded-lg bg-gray-50 object-contain" />
      </section>
      <section><h3 className="mb-3 text-sm">{t("处理结果")} · {size(result.blob.size)}</h3>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={result.url} alt={t("处理结果")} className="max-h-80 w-full rounded-lg bg-gray-50 object-contain" />
        <p className="mt-3 text-xs text-gray-500">{result.width} × {result.height} px · {reduction >= 0 ? t("文件体积减少 {0}%", [reduction.toFixed(1)]) : t("文件体积增加 {0}%", [(-reduction).toFixed(1)])}</p>
      </section>
    </div>
    <div className="mt-5 flex justify-end"><Button variant="gradient" onClick={() => downloadBlob(result.blob, result.filename)}>{t("下载图片")}</Button></div>
  </dialog>;
}

export function ImageCompressor() {
  const { t } = useI18n();
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [format, setFormat] = useState<ImageBatchOptions["format"]>("auto");
  const [targetKB, setTargetKB] = useState("");
  const [quality, setQuality] = useState(0.8);
  const [resize, setResize] = useState<ImageBatchOptions["resize"]>("original");
  const [value, setValue] = useState("100");
  const [height, setHeight] = useState("512");
  const [lockDimensions, setLockDimensions] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"process" | "zip">("process");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const targetInput = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const operation = useRef<AbortController | null>(null);
  const running = useRef(false);
  useEffect(() => () => { operation.current?.abort(); urls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  function reset(nextFiles = files) {
    urls.current.forEach((url) => URL.revokeObjectURL(url)); urls.current = [];
    setRows(nextFiles.map(() => ({ status: "pending" }))); setPreview(null); setError(""); setMessage("");
  }
  function change(next: File[]) { setFiles(next); reset(next); }
  function add(added: File[]) {
    if (running.current || !added.length) return;
    try { const next = [...new Set([...files, ...added])]; validateBatchImages(next); change(next); }
    catch (error) { setError((error as Error).message); }
  }
  async function process() {
    if (running.current || !targetInput.current?.reportValidity()) return;
    running.current = true; reset(); setBusy(true); setStage("process");
    const controller = new AbortController(); operation.current = controller;
    try {
      const { runImageBatch } = await import("@/lib/image-batch");
      await runImageBatch(files, { format, quality, resize, value: Number(value), height: Number(height), lockDimensions, targetKB: targetKB ? Number(targetKB) : undefined }, controller.signal, (update) => {
        if (controller.signal.aborted) return;
        const result = update.result ? { ...update.result, url: URL.createObjectURL(update.result.blob) } : undefined;
        if (result) urls.current.push(result.url);
        setRows((previous) => previous.map((row, index) => index === update.index ? { status: update.status, result, error: update.error } : row));
      });
    } catch (error) { if (!controller.signal.aborted) setError((error as Error).message); }
    finally { if (!controller.signal.aborted) { running.current = false; setBusy(false); } }
  }
  function cancel() {
    operation.current?.abort(); running.current = false; setBusy(false); setMessage("已取消");
    setRows((previous) => previous.map((row) => row.status === "pending" || row.status === "processing" ? { status: "cancelled" } : row));
  }
  const completed = rows.flatMap((row) => row.result ? [row.result] : []);
  async function zip() {
    if (running.current || !completed.length) return;
    running.current = true; setBusy(true); setStage("zip"); setError(""); setMessage("");
    const controller = new AbortController(); operation.current = controller;
    try {
      const { zipBatchImages } = await import("@/lib/image-batch");
      const blob = await zipBatchImages(completed, controller.signal);
      if (!controller.signal.aborted) downloadBlob(blob, "processed-images.zip");
    } catch (error) { if (!controller.signal.aborted) setError((error as Error).message || "打包失败，请尝试逐张下载。"); }
    finally { if (!controller.signal.aborted) { running.current = false; setBusy(false); } }
  }
  return <div className="tool-workspace">
    <fieldset disabled={busy}>
      <ToolPanel title={t("图片队列")} detail={t("添加单张或多张图片，统一设置后开始处理")}>
        <LocalFileQueue files={files} accept="image/*" onAdd={add} onChange={change} description="浏览器可读取的图片 · 最多 20 张 · 共 30 MB"
          getDetail={(file) => {
            const row = rows[files.indexOf(file)];
            return row?.result ? `${t(row.result.keptOriginal ? (targetKB ? "原图已达标" : "已保留原图") : "已完成")} · ${row.result.width} × ${row.result.height} px · ${size(row.result.blob.size)}` : t(labels[row?.status ?? "pending"]);
          }}
          getActions={(file) => {
            const index = files.indexOf(file), result = rows[index]?.result;
            return result ? <>
              <Button size="icon" variant="ghost" title={t("查看结果")} aria-label={t("查看第 {0} 项结果", [index + 1])} onClick={() => setPreview(index)}><Eye size={15} /></Button>
              <Button size="icon" variant="ghost" title={t("下载图片")} aria-label={t("下载第 {0} 项", [index + 1])} onClick={() => downloadBlob(result.blob, result.filename)}><Download size={15} /></Button>
            </> : null;
          }} />
        {!!files.length && <Button variant="ghost" onClick={() => change([])}>{t("清空队列")}</Button>}
      </ToolPanel>
      <ToolPanel title={t("统一处理设置")}>
        <div className="workspace-fields">
          <label>{t("输出格式")}<select value={format} onChange={(event) => { setFormat(event.target.value as ImageBatchOptions["format"]); reset(); }}><option value="auto">{t("保持原格式")}</option><option value="webp">WebP</option><option value="jpeg">JPEG</option><option value="png">PNG</option></select></label>
          <label>{t("每张目标大小（KB）")}<Input ref={targetInput} type="number" min={1} step={1} placeholder={t("不限，例如 200")} value={targetKB} onChange={(event) => { setTargetKB(event.target.value); reset(); }} /></label>
          <label>{t("缩放方式")}<select value={resize} onChange={(event) => { const next = event.target.value as ImageBatchOptions["resize"]; setResize(next); setValue(next === "long-edge" ? "1920" : next === "exact" ? "512" : "100"); reset(); }}><option value="original">{t(targetKB && !lockDimensions ? "从原始尺寸开始" : "保留原始尺寸")}</option><option value="percent">{t("按比例缩放")}</option><option value="long-edge">{t("限制最长边（仅缩小）")}</option><option value="exact">{t("指定宽高（等比留边）")}</option></select></label>
          {(resize === "percent" || resize === "long-edge") && <label>{t(resize === "percent" ? "缩放比例（%）" : "最长边（像素）")}<Input type="number" min={1} max={resize === "percent" ? 200 : 8192} value={value} onChange={(event) => { setValue(event.target.value); reset(); }} /></label>}
          {resize === "exact" && <>
            <label>{t("宽度（像素）")}<Input type="number" min={1} max={16384} value={value} onChange={(event) => { setValue(event.target.value); reset(); }} /></label>
            <label>{t("高度（像素）")}<Input type="number" min={1} max={16384} value={height} onChange={(event) => { setHeight(event.target.value); reset(); }} /></label>
          </>}
          {targetKB && (
            <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2">
              {resize !== "exact" && (
                <label className="workspace-toggle w-fit">
                  <input
                    type="checkbox"
                    checked={lockDimensions}
                    aria-describedby="compression-size-hint"
                    onChange={(event) => { setLockDimensions(event.target.checked); reset(); }}
                  />
                  <span>{t("保持所选宽高")}</span>
                </label>
              )}
              <p id="compression-size-hint" className="text-xs text-muted-foreground">
                {t(resize === "exact" || lockDimensions
                  ? "超出目标大小时，保留宽高，尝试减少 PNG 颜色或降低 JPEG、WebP 质量。"
                  : "超出目标大小时会等比缩小图片。勾选可保留所选宽高。")}
              </p>
            </div>
          )}
        </div>
        {(format === "jpeg" || format === "webp" || (format === "auto" && files.some(file => /image\/(jpeg|webp)/i.test(file.type) || /\.(jpe?g|webp)$/i.test(file.name)))) && <label>{t("JPEG / WebP 质量")} · {Math.round(quality * 100)}%<Slider aria-label={t("质量")} min={0.1} max={1} step={0.05} value={[quality]} onValueChange={(next) => { setQuality(Array.isArray(next) ? next[0] : next); reset(); }} /></label>}
        {format === "auto" && <ToolHint>{t("PNG、JPEG、WebP 保持原格式，其他图片导出为 PNG。")}</ToolHint>}
        <div className="workspace-actionbar"><Button variant="gradient" disabled={!files.length} onClick={process}><BusyIcon busy={busy && stage === "process"} />{t("开始处理")}</Button></div>
      </ToolPanel>
    </fieldset>
    {busy && <Button variant="secondary" onClick={cancel}>{t("取消处理")}</Button>}
    {!!files.length && <ToolPanel title={t("处理概览")}>
      <p role="status" className="text-sm">{t("已完成 {0}/{1} 张，失败 {2} 张，取消 {3} 张", [completed.length, files.length, rows.filter((row) => row.status === "error").length, rows.filter((row) => row.status === "cancelled").length])}</p>
      {!!completed.length && <p className="text-xs text-gray-500">{t("成功文件总大小：{0}", [size(completed.reduce((sum, result) => sum + result.blob.size, 0))])}</p>}
      {rows.map((row, index) => row.error ? <ToolFeedback key={index} error>{files[index]?.name}: {t(row.error)}</ToolFeedback> : null)}
      <div className="workspace-actions"><Button variant="gradient" disabled={busy || !completed.length} onClick={zip}><BusyIcon busy={busy && stage === "zip"} />{t("打包下载成功结果")}</Button></div>
      <p className="text-xs text-gray-500">{t("点击队列中的眼睛查看对比，点击下载图标保存单张图片。失败文件不会放入 ZIP。")}</p>
    </ToolPanel>}
    <ToolFeedback error>{t(error)}</ToolFeedback><ToolFeedback>{t(message)}</ToolFeedback>
    <ToolHint>{t("本地处理 1–20 张图片，共不超过 30 MB；单张输入与输出最多 2400 万像素、16384 像素边长，成功结果合计不超过 60 MB。按队列顺序处理，失败后继续；重新编码时仅导出一帧并移除元数据，保留原图时也保留其元数据。")}</ToolHint>
    {preview !== null && files[preview] && rows[preview]?.result && <BatchPreview file={files[preview]} result={rows[preview].result!} onClose={() => setPreview(null)} />}
  </div>;
}
