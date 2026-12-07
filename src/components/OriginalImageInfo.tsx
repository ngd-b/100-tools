"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { formatImageBytes } from "@/lib/local-images";

function SourceDimensions({ src }: { src: string }) {
  const { t } = useI18n();
  const [dimensions, setDimensions] = useState<string | null>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => setDimensions(`${image.naturalWidth} × ${image.naturalHeight} px`);
    image.onerror = () => setDimensions("");
    image.src = src;
    return () => { image.onload = null; image.onerror = null; };
  }, [src]);
  if (dimensions === null) return null;
  return <> · {dimensions || t("无法读取尺寸")}</>;
}

type ImageInfoProps = { bytes: number } & (
  { src: string } | { width: number; height: number } | { unavailable: boolean }
);

export function OriginalImageInfo(props: ImageInfoProps) {
  const { t } = useI18n();
  return <span>
    {t("原图")} · {formatImageBytes(props.bytes)}
    {"src" in props && <SourceDimensions key={props.src} src={props.src} />}
    {"width" in props && props.width > 0 && props.height > 0 && ` · ${props.width} × ${props.height} px`}
    {"unavailable" in props && props.unavailable && ` · ${t("无法读取尺寸")}`}
  </span>;
}
