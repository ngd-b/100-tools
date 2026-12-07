"use client";

import { formatImageBytes } from "@/lib/local-images";
import { OriginalImageInfo } from "@/components/OriginalImageInfo";
import { useI18n } from "@/components/LanguageProvider";
import { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUploadZone } from "@/components/ImageUploadZone";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ImageResizer() {
  const { t } = useI18n();
  const [sourceBytes, setSourceBytes] = useState(0);
  const [imageUrl, setImageUrl] = useState("");
  const [originalWidth, setOriginalWidth] = useState(0);
  const [readFailed, setReadFailed] = useState(false);
  const [originalHeight, setOriginalHeight] = useState(0);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [keepRatio, setKeepRatio] = useState(true);
  const [resultUrl, setResultUrl] = useState("");
  const [resultSize, setResultSize] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ratioRef = useRef(1);

  const handleFile = useCallback((file: File) => {
    setResultUrl("");
    setResultSize(0);
    const url = URL.createObjectURL(file);
    setSourceBytes(file.size);
    setReadFailed(false);
    setWidth(0);
    setHeight(0);
    setImageUrl(url);
  }, []);

  useEffect(() => {
    if (!imageUrl) return;
    const img = new Image();
    img.onload = () => {
      setOriginalWidth(img.width);
      setOriginalHeight(img.height);
      setWidth(img.width);
      setHeight(img.height);
      ratioRef.current = img.width / img.height;
    };
    img.onerror = () => setReadFailed(true);
    img.src = imageUrl;
    return () => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const handleWidthChange = (w: number) => {
    setWidth(w);
    if (keepRatio) setHeight(Math.round(w / ratioRef.current));
  };

  const handleHeightChange = (h: number) => {
    setHeight(h);
    if (keepRatio) setWidth(Math.round(h * ratioRef.current));
  };

  const handleResize = useCallback(() => {
    if (!imageUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob) {
          if (resultUrl) URL.revokeObjectURL(resultUrl);
          setResultUrl(URL.createObjectURL(blob));
          setResultSize(blob.size);
        }
      });
    };
    img.src = imageUrl;
  }, [imageUrl, width, height, resultUrl]);

  const handleDownload = useCallback(() => {
    if (!resultUrl) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = `resized_${width}x${height}.png`;
    a.click();
  }, [resultUrl, width, height]);

  const presets = [
    { label: "50%", factor: 0.5 },
    { label: "25%", factor: 0.25 },
    { label: "10%", factor: 0.1 },
  ];

  return (
    <div>
      <canvas ref={canvasRef} className="hidden" />

      {!imageUrl ? (
        <div className="glass-card mb-6">
          <ImageUploadZone onFile={handleFile} />
        </div>
      ) : (
        <>
          <div className="glass-card mb-6">
            <p className="text-sm text-muted-foreground"><OriginalImageInfo bytes={sourceBytes} {...(readFailed ? { unavailable: true } : { width: originalWidth, height: originalHeight })} /></p>
          </div>

          <div className="glass-card mb-6">
            <Label className="mb-3 block">{t("目标尺寸")}</Label>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1">
                <span className="text-xs text-gray-500 mb-1 block">{t("宽度 (px)")}</span>
                <Input type="number" className="font-mono text-sm" value={width}
                  onChange={(e) => handleWidthChange(Number(e.target.value))} />
              </div>
              <span className="mt-5 text-gray-400">×</span>
              <div className="flex-1">
                <span className="text-xs text-gray-500 mb-1 block">{t("高度 (px)")}</span>
                <Input type="number" className="font-mono text-sm" value={height}
                  onChange={(e) => handleHeightChange(Number(e.target.value))} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={keepRatio} onCheckedChange={(v) => setKeepRatio(v as boolean)} />
              {t("锁定宽高比")}</label>
          </div>

          <div className="glass-card mb-6">
            <Label className="mb-3 block">{t("快速预设")}</Label>
            <div className="flex gap-2">
              {presets.map((p) => (
                <Button key={p.label} variant="secondary" className="flex-1 text-sm"
                  onClick={() => handleWidthChange(Math.round(originalWidth * p.factor))}>
                  {t(p.label)}
                </Button>
              ))}
            </div>
          </div>

          <Button variant="gradient" className="w-full mb-6" disabled={!originalWidth || !width || !height} onClick={handleResize}>{t("调整尺寸")}</Button>

          {resultUrl && (
            <div className="glass-card mb-6">
              <Label className="mb-3 block">{t("调整结果")}</Label>
              <img src={resultUrl} alt="resized" className="max-h-[200px] w-full rounded-xl object-contain bg-gray-50" />
              <p className="mt-2 text-xs text-gray-500">
                {width} × {height} px · {formatImageBytes(resultSize)}
              </p>
            </div>
          )}

          <div className="flex gap-3">
            <Button variant="gradient" className="flex-1" onClick={handleDownload} disabled={!resultUrl}>{t("下载")}</Button>
            <Button variant="secondary" onClick={() => {
              setImageUrl(""); setResultUrl(""); setOriginalWidth(0); setOriginalHeight(0);
            }}>
              {t("更换图片")}</Button>
          </div>
        </>
      )}

      <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/50 px-5 py-4 text-xs leading-relaxed text-gray-500">
        {t("💡 锁定宽高比后，修改宽度会自动计算对应高度，防止图片变形。")}</div>
    </div>
  );
}
