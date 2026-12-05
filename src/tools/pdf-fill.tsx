"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useI18n } from "@/components/LanguageProvider";
import { ToolPanel, ToolHint, ToolFeedback } from "@/components/ToolWorkspace";
import { ImageUploadZone } from "@/components/ImageUploadZone";
import { Button } from "@/components/ui/button";
import { canvasBlob, downloadBlob } from "@/lib/local-images";
import { inspectPdf, validatePdfFiles } from "@/lib/pdf-merge";
import { openPdfPreview } from "@/lib/pdf-images";
import { fitStamp, exportFilledPdf, type Stamp, type Viewport } from "@/lib/pdf-fill";
import { FillSelection } from "./pdf-fill-selection";
import { FillDialog, type Draft } from "./pdf-fill-dialog";

async function preview(doc: PDFDocumentProxy, number: number) {
  const page = await doc.getPage(number);
  const view = page.getViewport({ scale: 1 });
  const scale = Math.min(2, 2000 / Math.max(view.width, view.height));
  if (!Number.isFinite(scale) || scale <= 0) throw new Error("无效的页面尺寸或分辨率。");
  const canvas = document.createElement("canvas");
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  try {
    await page.render({ canvas, viewport }).promise;
    return { number, view, blob: await canvasBlob(canvas) };
  } finally { canvas.width = canvas.height = 0; page.cleanup(); }
}

type Source = { task: Awaited<ReturnType<typeof openPdfPreview>>; doc: PDFDocumentProxy; bytes: Uint8Array; name: string };
type Page = Awaited<ReturnType<typeof preview>> & { url: string };

export function PdfFill() {
  const { t } = useI18n();
  const [source, setSource] = useState<Source | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [marks, setMarks] = useState<Stamp[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const views = useRef(new Map<number, Viewport>());
  const replacementInput = useRef<HTMLInputElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; original: Stamp; moved: boolean } | null>(null);
  const active = useRef(true);
  const counter = useRef(0);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => () => { if (source) void source.task.destroy(); }, [source]);
  useEffect(() => () => { if (page) URL.revokeObjectURL(page.url); }, [page]);

  function display(next: Awaited<ReturnType<typeof preview>>) {
    views.current.set(next.number, next.view);
    setPage({ ...next, url: URL.createObjectURL(next.blob) });
  }

  async function run(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); } catch (e) { if (active.current) setError((e as Error).message); }
    finally { if (active.current) setBusy(false); }
  }
  function load(file: File) {
    void run(async () => {
      validatePdfFiles([file]);
      const bytes = new Uint8Array(await file.arrayBuffer());
      await inspectPdf(bytes);
      const task = await openPdfPreview(bytes);
      try {
        const doc = await task.promise;
        const first = await preview(doc, 1);
        if (!active.current) { await task.destroy(); return; }
        views.current.clear(); display(first); setSource({ task, doc, bytes, name: file.name }); setMarks([]);
      } catch (e) { await task.destroy(); throw e; }
    });
  }

  function go(number: number) {
    if (!source) return;
    void run(async () => { const next = await preview(source.doc, number); if (active.current) display(next); });
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!page || !surface.current || !d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true;
    const rect = surface.current.getBoundingClientRect();
    const next = fitStamp({ ...d.original, x: d.original.x + dx * page.view.width / rect.width,
      y: d.original.y + dy * page.view.height / rect.height }, page.view);
    setMarks(list => list.map(item => item.id === next.id ? next : item));
  }

  return <div className="tool-workspace">
    {source ? <div className="flex items-center justify-between gap-3 rounded-lg border px-4 py-2">
      <span className="min-w-0 truncate text-sm" title={source.name}>{source.name}</span>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => replacementInput.current?.click()}>
        {t("重新选择")}
      </Button>
      <input type="file" accept="application/pdf,.pdf" ref={replacementInput} hidden disabled={busy} onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) load(file);
      }} />
    </div> : <ToolPanel title={t("PDF 文件")}>
      <ImageUploadZone accept="application/pdf,.pdf" title="拖拽 PDF 到此处，或" buttonLabel="选择 PDF" disabled={busy} onFile={load}
        description="普通或扫描 PDF，最多 50 MB、500 页。" />
    </ToolPanel>}
    <ToolFeedback>{busy ? t("正在读取和处理 PDF…") : ""}</ToolFeedback>
    <ToolFeedback error>{t(error)}</ToolFeedback>
    {source && page && <ToolPanel title={t("填写页面")} detail={t("点击空白处填写，或拖动框选填写范围。点已有内容可修改，拖动可移动。")}>
      <fieldset disabled={busy} className="space-y-3">
        <div className="flex justify-end">
          <label>{t("页码")} <select aria-label={t("页码")} value={page.number} onChange={e => go(Number(e.target.value))}>
            {Array.from({ length: source.doc.numPages }, (_, i) => <option key={i} value={i + 1}>{i + 1} / {source.doc.numPages}</option>)}
          </select></label>
        </div>
        <div ref={surface} className="relative mx-auto w-full overflow-hidden bg-white shadow" style={{ maxWidth: Math.max(320, page.view.width * 1.35) }}>
          <FillSelection key={page.url} url={page.url} number={page.number} view={page.view}
            onSelect={setDraft} />
          {marks.filter(m => m.page === page.number).map(m => <button key={m.id} type="button" aria-label={m.text || t("手写签名")}
            className="absolute cursor-move touch-none select-none hover:outline hover:outline-blue-500 focus-visible:outline"
            style={{ left: m.x / page.view.width * 100 + "%", top: m.y / page.view.height * 100 + "%",
              width: m.width / page.view.width * 100 + "%", height: m.height / page.view.height * 100 + "%" }}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, original: m, moved: false };
            }}
            onPointerMove={move} onPointerCancel={() => { drag.current = null; }}
            onPointerUp={e => {
              if (drag.current?.id !== e.pointerId) return;
              move(e);
              if (!drag.current.moved) setDraft({ original: m, x: m.x, y: m.y });
              drag.current = null;
            }}
            onClick={e => { if (!e.detail) setDraft({ original: m, x: m.x, y: m.y }); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" draggable={false} src={m.image} className="pointer-events-none h-full w-full" />
          </button>)}
        </div>
        <Button variant="gradient" disabled={!marks.length} onClick={() => void run(async () => {
          const blob = await exportFilledPdf(source.bytes, marks, views.current);
          if (active.current) downloadBlob(blob, source.name.replace(/\.pdf$/i, "") + "-filled.pdf");
        })}>{t("下载填写好的 PDF")}</Button>
      </fieldset>
    </ToolPanel>}
    {draft && page && <FillDialog draft={draft} onClose={() => setDraft(null)} onDelete={() => {
      setMarks(list => list.filter(m => m.id !== draft.original?.id)); setDraft(null);
    }} onSave={value => {
      const mark = fitStamp({ ...value, bounds: draft.original?.bounds ?? draft.bounds, x: draft.x, y: draft.y, id: draft.original?.id ?? ++counter.current, page: page.number }, page.view);
      setMarks(list => draft.original ? list.map(m => m.id === mark.id ? mark : m) : [...list, mark]); setDraft(null);
    }} />}
    <ToolHint>{t("文件在本地处理。新增文字和手写签名以图像写入副本。支持普通和扫描 PDF，加密文件和交互表单请先转为普通 PDF。")}</ToolHint>
  </div>;
}
