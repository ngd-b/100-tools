"use client";
import { useState } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { ToolPanel, ToolHint, ToolFeedback, ToolSuccess, BusyIcon } from "@/components/ToolWorkspace";
import { ImageUploadZone } from "@/components/ImageUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadBlob } from "@/lib/local-images";
import { parsePageSelection, type PdfPageEdit } from "@/lib/pdf-pages";
import type { inspectPdfPages } from "@/lib/pdf-organizer";

type DocumentInfo = { file: File; pages: Awaited<ReturnType<typeof inspectPdfPages>> };
export function PdfOrganizer() {
  const { t } = useI18n();
  const [source, setSource] = useState<DocumentInfo | null>(null);
  const [edits, setEdits] = useState<PdfPageEdit[]>([]);
  const [range, setRange] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Blob | null>(null);
  function clear() { setError(""); setResult(null); }
  async function load(file: File) {
    clear(); setSource(null); setEdits([]); setBusy(true);
    try {
      const { validatePdfFiles } = await import("@/lib/pdf-merge");
      validatePdfFiles([file]);
      const { inspectPdfPages } = await import("@/lib/pdf-organizer");
      const pages = await inspectPdfPages(new Uint8Array(await file.arrayBuffer()));
      setSource({ file, pages }); setRange(`1-${pages.length}`); setEdits(pages.map(({ page }) => ({ page, rotation: 0 })));
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  function apply() {
    if (!source) return;
    clear();
    try { setEdits(parsePageSelection(range, source.pages.length).map((page) => edits.find((edit) => edit.page === page) ?? { page, rotation: 0 })); }
    catch (error) { setError((error as Error).message); }
  }
  function update(next: PdfPageEdit[]) { setEdits(next); clear(); }
  function move(index: number, step: number) {
    const next = [...edits]; [next[index], next[index + step]] = [next[index + step], next[index]]; update(next);
  }
  async function generate() {
    if (!source) return;
    clear(); setBusy(true);
    try {
      const { organizePdf } = await import("@/lib/pdf-organizer");
      const bytes = await organizePdf(new Uint8Array(await source.file.arrayBuffer()), edits);
      setResult(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="tool-workspace">
    <fieldset disabled={busy}>
      <ToolPanel title={t("PDF 文件")}>
        <ImageUploadZone accept="application/pdf,.pdf" title="拖拽 PDF 到此处，或" buttonLabel="选择 PDF" onFile={load} />
        {source && <p className="break-all text-sm">{source.file.name} · {t("{0} 页", [source.pages.length])}</p>}
      </ToolPanel>
      {source && <>
        <ToolPanel title={t("选择与整理页面")}>
          <label>{t("保留页码与顺序")}<Input value={range} onChange={(event) => { setRange(event.target.value); clear(); }} placeholder="1-3,5" maxLength={5000} /></label>
          <div className="workspace-actions"><Button variant="secondary" onClick={apply}>{t("应用页码")}</Button><Button variant="ghost" onClick={() => { update(source.pages.map(({ page }) => ({ page, rotation: 0 }))); setRange(`1-${source.pages.length}`); }}>{t("重置页面")}</Button></div>
          <p className="text-xs text-gray-500">{t("导出以当前页面列表为准。输入页码后请点击应用页码；例如 3,1-2 可调整顺序。")}</p>
          <ol className="max-h-96 space-y-3 overflow-auto" aria-label={t("导出页面顺序")}>
            {edits.map((edit, index) => <li key={edit.page} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-3">
              <div className="text-sm"><strong>{t("第 {0} 页", [edit.page])}</strong><p className="mt-1 text-xs text-gray-500">{Math.round(source.pages[edit.page - 1].width)} × {Math.round(source.pages[edit.page - 1].height)} pt · {t("旋转 {0}°", [(source.pages[edit.page - 1].rotation + edit.rotation) % 360])}</p></div>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="outline" disabled={index === 0} aria-label={t("上移第 {0} 页", [edit.page])} onClick={() => move(index, -1)}>{t("上移")}</Button>
                <Button size="sm" variant="outline" disabled={index === edits.length - 1} aria-label={t("下移第 {0} 页", [edit.page])} onClick={() => move(index, 1)}>{t("下移")}</Button>
                <Button size="sm" variant="outline" aria-label={t("旋转第 {0} 页", [edit.page])} onClick={() => update(edits.map((item) => item.page === edit.page ? { ...item, rotation: (item.rotation + 90) % 360 } : item))}>{t("旋转 90°")}</Button>
                <Button size="sm" variant="ghost" aria-label={t("删除第 {0} 页", [edit.page])} onClick={() => update(edits.filter((item) => item.page !== edit.page))}>{t("删除")}</Button>
              </div>
            </li>)}
          </ol>
          <Button variant="gradient" disabled={!edits.length} onClick={generate}><BusyIcon busy={busy} />{t("生成 PDF")}</Button>
        </ToolPanel>
      </>}
    </fieldset>
    {busy && <ToolFeedback>{t("正在读取和处理 PDF…")}</ToolFeedback>}
    <ToolFeedback error>{t(error)}</ToolFeedback>
    {result && <ToolSuccess title={t("已生成 {0} 页 PDF", [edits.length])}><Button variant="gradient" onClick={() => downloadBlob(result, "organized.pdf")}>{t("下载 PDF")}</Button></ToolSuccess>}
    <ToolHint>{t("本地处理单个 PDF，最多 50 MB、500 页。按页码提取、删除、排序和旋转；不支持加密或交互表单，不保留书签、附件和数字签名。")}</ToolHint>
  </div>;
}
