"use client";

import { useI18n } from "@/components/LanguageProvider";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ImageUploadZone } from "@/components/ImageUploadZone";
import { Slider } from "@/components/ui/slider";

type Format = "webp" | "jpeg" | "png";
type Source = { url: string; name: string; size: number };
type Result = { url: string; size: number; format: Format; quality: number; source: string };

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function ImageCompressor() {
  const { t } = useI18n();
  const [source, setSource] = useState<Source | null>(null);
  const [format, setFormat] = useState<Format>("webp");
  const [quality, setQuality] = useState(0.8);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);

  useEffect(() => {
    if (!source) return;
    let active = true;
    let outputUrl: string | undefined;
    const fail = () => { if (active) setError("图片处理失败，请更换图片或重试。"); };
    const image = new Image();
    image.onerror = fail;
    image.onload = () => {
      if (!active) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) { fail(); return; }
        // JPEG has no alpha channel; preserve the converter's white background.
        if (format === "jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(image, 0, 0);
        canvas.toBlob((blob) => {
          if (!active) return;
          if (!blob || blob.type !== `image/${format}`) { fail(); return; }
          outputUrl = URL.createObjectURL(blob);
          setResult({ url: outputUrl, size: blob.size, format, quality, source: source.url });
        }, `image/${format}`, format === "png" ? undefined : quality);
      } catch { fail(); }
    };
    image.src = source.url;
    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [source, format, quality, retry]);

  const currentResult = result?.source === source?.url && result?.format === format && result?.quality === quality ? result : null;
  const reduction = source && currentResult ? (1 - currentResult.size / source.size) * 100 : null;

  function handleFile(file: File) {
    setError("");
    setResult(null);
    setSource({ url: URL.createObjectURL(file), name: file.name.replace(/\.[^.]+$/, ""), size: file.size });
  }

  function download() {
    if (!source || !currentResult) return;
    const link = document.createElement("a");
    link.href = currentResult.url;
    link.download = `${source.name}.${currentResult.format}`;
    link.click();
  }

  return (
    <div className="flex flex-col gap-6">
      {!source ? (
        <div className="glass-card"><ImageUploadZone onFile={handleFile} /></div>
      ) : (
        <>
          <div className="glass-card">
            <Label className="mb-3 block">{t("输出格式")}</Label>
            <div className="flex gap-2" role="group" aria-label={t("输出格式")}>
              {(["webp", "jpeg", "png"] as const).map((item) => (
                <Button key={item} aria-pressed={format === item} variant={format === item ? "gradient" : "secondary"} className="flex-1" onClick={() => { if (item !== format) { setFormat(item); setResult(null); setError(""); } }}>{item.toUpperCase()}</Button>
              ))}
            </div>
            {format !== "png" && (
              <div className="mt-4">
                <div className="mb-2 flex justify-between text-xs text-gray-500"><span>{t("质量")}</span><span>{Math.round(quality * 100)}%</span></div>
                <Slider aria-label={t("质量")} value={[quality]} min={0.1} max={1} step={0.05} onValueChange={(value) => { const next = Array.isArray(value) ? value[0] : value; if (next !== quality) { setQuality(next); setResult(null); setError(""); } }} />
              </div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="glass-card text-center">
              <Label>{t("原始图片")}</Label>
              <p className="mt-2 font-mono text-sm">{formatSize(source.size)}</p>
              {/* User-provided blob URLs are previewed locally. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={source.url} alt={t("原始图片")} className="mx-auto mt-3 max-h-52 max-w-full rounded-xl object-contain" />
            </div>
            <div className="glass-card text-center" aria-busy={!currentResult && !error}>
              <Label>{t("处理结果")}</Label>
              {currentResult ? (
                <>
                  <p className="mt-2 font-mono text-sm">{currentResult.format.toUpperCase()} · {formatSize(currentResult.size)}</p>
                  {reduction !== null && <p className="mt-1 text-xs text-gray-500">{reduction >= 0 ? t("文件体积减少 {0}%", [reduction.toFixed(1)]) : t("文件体积增加 {0}%", [(-reduction).toFixed(1)])}</p>}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={currentResult.url} alt={t("处理结果")} className="mx-auto mt-3 max-h-52 max-w-full rounded-xl object-contain" />
                </>
              ) : <p role="status" className="mt-3 text-sm text-gray-500">{error ? t("暂无结果") : t("处理中…")}</p>}
            </div>
          </div>
          {error && <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm text-red-600">{t(error)}</p>
            <Button variant="secondary" onClick={() => { setError(""); setResult(null); setRetry((value) => value + 1); }}>{t("重试")}</Button>
          </div>}
          <div className="flex gap-3">
            <Button variant="gradient" className="flex-1" disabled={!currentResult || !!error} onClick={download}>{t("下载")}</Button>
            <Button variant="secondary" onClick={() => { setSource(null); setResult(null); setError(""); }}>{t("更换图片")}</Button>
          </div>
        </>
      )}
      <p className="rounded-2xl border border-amber-200 bg-amber-50/50 px-5 py-4 text-xs leading-relaxed text-gray-500">{t("PNG 为无损输出，不支持质量调节；JPEG 使用白色填充透明区域，WebP 支持透明。输出文件可能比原图更大，所有图片在本地处理。")}</p>
    </div>
  );
}
