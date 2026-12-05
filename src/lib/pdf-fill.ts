import { degrees } from "pdf-lib";
import type { PDFPageProxy } from "pdfjs-dist";
import { loadPdf } from "./pdf-merge.ts";

export type Viewport = ReturnType<PDFPageProxy["getViewport"]>;
export const inkColors = {
  black: { label: "黑色", hex: "#111111" },
  blue: { label: "蓝色", hex: "#1746a2" },
} as const;
export type InkColor = keyof typeof inkColors;

export type Stamp = {
  id: number;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  bounds?: { width: number; height: number };
  image: string;
  text?: string;
  size: number;
  color: InkColor;
};

// Positions use the visible, rotated viewport at scale 1 throughout the editor.
export function fitStamp(stamp: Stamp, viewport: Pick<Viewport, "width" | "height">): Stamp {
  const maxWidth = Math.min(viewport.width, stamp.bounds?.width ?? viewport.width);
  const maxHeight = Math.min(viewport.height, stamp.bounds?.height ?? viewport.height);
  const scale = Math.min(1, maxWidth / stamp.width, maxHeight / stamp.height);
  const width = stamp.width * scale, height = stamp.height * scale;
  return { ...stamp, width, height,
    x: Math.max(0, Math.min(stamp.x, viewport.width - width)),
    y: Math.max(0, Math.min(stamp.y, viewport.height - height)) };
}

export async function exportFilledPdf(bytes: Uint8Array, stamps: Stamp[], views: Map<number, Viewport>) {
  const doc = await loadPdf(bytes);
  for (const stamp of stamps) {
    const view = views.get(stamp.page)!;
    const [x, y] = view.convertToPdfPoint(stamp.x, stamp.y + stamp.height);
    const [right, top] = view.convertToPdfPoint(stamp.x + stamp.width, stamp.y + stamp.height);
    const width = Math.hypot(right - x, top - y);
    const image = await doc.embedPng(stamp.image);
    doc.getPage(stamp.page - 1).drawImage(image, { x, y, width,
      height: width * stamp.height / stamp.width, rotate: degrees(view.rotation) });
  }
  return new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" });
}

export function textImage(text: string, size: number, color: InkColor) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建图片画布。");
  const lines = text.split("\n");
  const font = `${size}px sans-serif`;
  ctx.font = font;
  const width = Math.ceil(Math.max(...lines.map(line => ctx.measureText(line).width))) + 4;
  const height = Math.ceil(size * 1.4 * lines.length) + 4;
  if (width * 3 > 8192 || height * 3 > 8192 || width * height * 9 > 16000000) throw new Error("文字过长，请分段填写。");
  canvas.width = width * 3;
  canvas.height = height * 3;
  ctx.scale(3, 3);
  ctx.font = font;
  ctx.fillStyle = inkColors[color].hex;
  lines.forEach((line, index) => ctx.fillText(line, 2, 2 + size + index * size * 1.4));
  return { image: canvas.toDataURL("image/png"), width, height };
}
