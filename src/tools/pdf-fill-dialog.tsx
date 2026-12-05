"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { RotateCcw } from "lucide-react";
import "./pdf-fill-dialog.css";
import { Button } from "@/components/ui/button";
import { ToolFeedback, ToolSegments } from "@/components/ToolWorkspace";
import { inkColors, textImage, type InkColor, type Stamp } from "@/lib/pdf-fill";

import type { FillArea } from "./pdf-fill-selection";

const inkOptions = Object.keys(inkColors) as InkColor[];

export type Draft = FillArea & { original?: Stamp };

function tintInk(ctx: CanvasRenderingContext2D, color: InkColor) {
  ctx.save();
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = inkColors[color].hex;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

export function FillDialog({ draft, onSave, onDelete, onClose }: {
  draft: Draft; onSave: (value: Pick<Stamp, "text" | "size" | "color" | "image" | "width" | "height">) => void;
  onDelete: () => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const pad = useRef<HTMLCanvasElement>(null);
  const originalImage = useRef<HTMLImageElement>(null);
  const [hasNewInk, setHasNewInk] = useState(false);
  const [color, setColor] = useState<InkColor>(draft.original?.color ?? "black");
  const bounds = useRef<{ left: number; top: number; right: number; bottom: number } | null>(null);
  const [text, setText] = useState(draft.original?.text ?? "");
  const originalSignature = draft.original?.text === undefined ? draft.original : undefined;
  const [mode, setMode] = useState<"text" | "signature">(originalSignature ? "signature" : "text");
  const isText = mode === "text";
  const [sizes, setSizes] = useState({ text: draft.original?.text !== undefined ? draft.original.size : 14,
    signature: originalSignature?.size ?? 100 });
  const size = sizes[mode];
  const [error, setError] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);

  function ink(event: PointerEvent<HTMLCanvasElement>, start: boolean) {
    const canvas = event.currentTarget;
    if (!event.isPrimary || (start ? event.button !== 0 : !canvas.hasPointerCapture(event.pointerId))) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    if (start) {
      setHasNewInk(true);
      canvas.setPointerCapture(event.pointerId);
      ctx.beginPath(); ctx.moveTo(x - 0.1, y);
    }
    ctx.strokeStyle = inkColors[color].hex;
    ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineTo(x, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y);
    const b = bounds.current ?? { left: x, top: y, right: x, bottom: y };
    bounds.current = { left: Math.min(b.left, x), top: Math.min(b.top, y), right: Math.max(b.right, x), bottom: Math.max(b.bottom, y) };
  }

  function save() {
    try {
      if (isText) {
        if (!text.trim()) throw new Error("请输入填写内容。");
        onSave({ ...textImage(text, size, color), text, size, color });
        return;
      }
      const b = bounds.current;
      if (!b && originalSignature) {
        let image = originalSignature.image;
        if (color !== originalSignature.color) {
          const original = originalImage.current;
          if (!original?.naturalWidth) throw new Error("签名正在加载，请稍后重试。");
          const copy = document.createElement("canvas");
          copy.width = original.naturalWidth;
          copy.height = original.naturalHeight;
          const ctx = copy.getContext("2d");
          if (!ctx) throw new Error("无法创建图片画布。");
          ctx.drawImage(original, 0, 0);
          tintInk(ctx, color);
          image = copy.toDataURL();
        }
        onSave({ image, size, color, width: size, height: size * originalSignature.height / originalSignature.width });
        return;
      }
      if (!b || !pad.current) throw new Error("请先在签名框内书写。");
      const x = Math.max(0, Math.floor(b.left) - 3), y = Math.max(0, Math.floor(b.top) - 3);
      const crop = document.createElement("canvas");
      crop.width = Math.max(1, Math.min(pad.current.width, Math.ceil(b.right) + 3) - x);
      crop.height = Math.max(1, Math.min(pad.current.height, Math.ceil(b.bottom) + 3) - y);
      const ctx = crop.getContext("2d");
      if (!ctx) throw new Error("无法创建图片画布。");
      ctx.drawImage(pad.current, -x, -y);
      onSave({ image: crop.toDataURL(), size, color, width: size, height: size * crop.height / crop.width });
    } catch (e) { setError((e as Error).message); }
  }

  return <dialog ref={dialog} aria-label={t("填写内容")} onCancel={onClose} className="pdf-fill-dialog">
    <header className="flex items-center justify-between gap-2">
      <ToolSegments label={t("填写方式")} value={mode} options={[
        { value: "text", label: t("填写文字") }, { value: "signature", label: t("手写签名") },
      ]} onChange={value => { setMode(value === "signature" ? "signature" : "text"); setError(""); }} />
      {!isText && <Button variant="ghost" size="sm" aria-label={t("重写")} title={t("重写")} disabled={!hasNewInk} onClick={() => {
        pad.current?.getContext("2d")?.clearRect(0, 0, 800, 320);
        bounds.current = null; setHasNewInk(false);
      }}><RotateCcw aria-hidden="true" /><span>{t("重写")}</span></Button>}
    </header>
    <div className="pdf-fill-editor">
      <div className="pdf-fill-paper">
        {isText && <textarea aria-label={t("填写内容")} placeholder={t("填写内容")} autoFocus rows={3} maxLength={500}
          style={{ color: inkColors[color].hex }} value={text} onChange={e => setText(e.target.value)} />}
        <div hidden={isText}>
          {originalSignature && <p className="px-3 pt-2 text-xs text-muted-foreground">{t("重新书写可替换原签名。")}</p>}
          <div className="pdf-sign-pad">
            {originalSignature && !hasNewInk && <div aria-hidden="true" className="pointer-events-none absolute inset-4"
              style={{ backgroundColor: inkColors[color].hex, mask: `url("${originalSignature.image}") center / contain no-repeat` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={originalImage} src={originalSignature.image} alt="" hidden />
            </div>}
            <canvas ref={pad} width={800} height={320} aria-label={t("手写签名")} className="relative block w-full touch-none"
              onPointerDown={e => ink(e, true)} onPointerMove={e => ink(e, false)} onPointerUp={e => ink(e, false)} />
          </div>
        </div>
        <div className="pdf-fill-settings">
          <div className="pdf-fill-size-control">
            <label htmlFor="pdf-fill-size">{t(isText ? "字号" : "签名宽度")}</label>
            <select id="pdf-fill-size" value={size} onChange={e => setSizes({ ...sizes, [mode]: Number(e.target.value) })}>
              {(isText ? [8, 10, 12, 14, 16, 20, 24, 32] : [50, 75, 100, 150, 200]).map(n => <option key={n} value={n}>{n} pt</option>)}
            </select>
          </div>
          <div className="pdf-ink-group">
            <span id="pdf-ink-title">{t("笔迹颜色")}</span>
            <div className="pdf-ink-options" role="radiogroup" aria-labelledby="pdf-ink-title">
              {inkOptions.map(option => <input key={option} type="radio" name="ink-color" className="pdf-ink-dot"
                aria-label={t(inkColors[option].label)} title={t(inkColors[option].label)}
                style={{ color: inkColors[option].hex }} checked={option === color} onChange={() => {
                  const ctx = pad.current?.getContext("2d");
                  if (ctx && bounds.current) tintInk(ctx, option);
                  setColor(option);
                }} />)}
            </div>
          </div>
        </div>
      </div>
      <ToolFeedback error>{t(error)}</ToolFeedback>
    </div>
    <footer className="flex flex-wrap items-center justify-end gap-2">
      {draft.original && <Button variant="ghost" className="mr-auto" onClick={onDelete}>{t("删除")}</Button>}
      <Button variant="outline" onClick={onClose}>{t("取消")}</Button>
      <Button variant="gradient" onClick={save}>{t("确定")}</Button>
    </footer>
  </dialog>;
}
