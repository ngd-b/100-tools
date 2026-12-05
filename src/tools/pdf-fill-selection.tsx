"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useI18n } from "@/components/LanguageProvider";
import type { Viewport } from "@/lib/pdf-fill";

type Point = { x: number; y: number };
export type FillArea = Point & { bounds?: { width: number; height: number } };

export function FillSelection({ url, number, view, onSelect }: {
  url: string; number: number; view: Viewport; onSelect: (area: FillArea) => void;
}) {
  const { t } = useI18n();
  const start = useRef<(Point & { pointerId: number }) | null>(null);
  const [box, setBox] = useState<FillArea | null>(null);

  function point(e: PointerEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x: x * view.width, y: y * view.height };
  }

  function area(e: PointerEvent<HTMLButtonElement>): FillArea | null {
    const origin = start.current;
    if (!origin || e.pointerId !== origin.pointerId) return null;
    const end = point(e);
    const width = Math.abs(end.x - origin.x), height = Math.abs(end.y - origin.y);
    const rect = e.currentTarget.getBoundingClientRect();
    if (width * rect.width / view.width < 3 || height * rect.height / view.height < 3) {
      return { x: origin.x, y: origin.y };
    }
    return { x: Math.min(origin.x, end.x), y: Math.min(origin.y, end.y), bounds: { width, height } };
  }

  function clear() { start.current = null; setBox(null); }

  return <>
    <button type="button" aria-label={t("在此页添加内容")} className="block w-full cursor-crosshair touch-pinch-zoom select-none"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { ...point(e), pointerId: e.pointerId };
      }}
      onPointerMove={e => { if (start.current?.pointerId === e.pointerId) setBox(area(e)); }}
      onPointerUp={e => {
        const result = area(e);
        if (result) { clear(); onSelect(result); }
      }}
      onPointerCancel={clear} onLostPointerCapture={clear}
      onKeyDown={e => { if (e.key === "Escape") clear(); }}
      onClick={e => { if (e.detail === 0) onSelect({ x: view.width / 2, y: view.height / 2 }); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={t("第 {0} 页", [number])} draggable={false} className="pointer-events-none block w-full" />
    </button>
    {box?.bounds && <div aria-hidden="true" className="pointer-events-none absolute z-10 border-2 border-dashed border-blue-600 bg-blue-500/15"
      style={{ left: box.x / view.width * 100 + "%", top: box.y / view.height * 100 + "%",
        width: box.bounds.width / view.width * 100 + "%", height: box.bounds.height / view.height * 100 + "%" }} />}
  </>;
}
