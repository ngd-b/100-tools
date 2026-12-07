"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  ImagePlus,
  UploadCloud,
  X,
} from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { OriginalImageInfo } from "./OriginalImageInfo";
import { ImageUploadZone } from "@/components/ImageUploadZone";
import { Button } from "@/components/ui/button";

function FileSummary({ file, index, images, detail }: { file: File; index: number; images: boolean; detail?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState<{ file: File; width: number; height: number } | null>(null);
  useEffect(() => {
    const image = ref.current;
    if (!image) return;
    const url = URL.createObjectURL(file);
    image.onload = () => setLoaded({ file, width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => setLoaded({ file, width: 0, height: 0 });
    image.src = url;
    return () => {
      image.onload = null;
      image.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  const dimensions = loaded?.file === file && loaded.width > 0
    ? { width: loaded.width, height: loaded.height }
    : { unavailable: loaded?.file === file };
  return <>
    {images ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img ref={ref} className="workspace-file-preview" alt="" />
    ) : (
      <span className="workspace-file-preview"><FileText size={20} aria-hidden="true" /></span>
    )}
    <div className="min-w-0 flex-1">
      <p className="workspace-file-name" title={file.name}>{index + 1}. {file.name}</p>
      <p className="workspace-file-meta">
        {images ? <OriginalImageInfo bytes={file.size} {...dimensions} />
          : file.size < 1048576 ? `${(file.size / 1024).toFixed(1)} KB` : `${(file.size / 1048576).toFixed(1)} MB`}
        {detail && ` · ${detail}`}
      </p>
    </div>
  </>;
}

export function LocalFileQueue({
  files,
  onChange,
  accept,
  onAdd,
  getDetail,
  getActions,
  description,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  accept: string;
  onAdd: (files: File[]) => void;
  getDetail?: (file: File) => string;
  getActions?: (file: File) => ReactNode;
  description?: string;
}) {
  const { t } = useI18n();
  const images = accept.includes("image/");
  function move(index: number, delta: number) {
    const next = [...files];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  }
  return (
    <div className="space-y-4">
      <ImageUploadZone
        accept={accept}
        multiple
        onFiles={(selected) => onAdd(Array.from(selected))}
        className="workspace-upload"
        inputLabel="添加本地文件"
        buttonLabel={null}
        title={images ? "点击添加图片，或拖到这里" : "点击添加 PDF，或拖到这里"}
        description={
          description ?? (images
            ? "PNG、JPEG、WebP · 最多 20 张 · 共 30 MB"
            : "PDF · 最多 20 个 · 共 50 MB")
        }
        icon={
          <span className="workspace-upload-icon">
            {images ? <ImagePlus size={24} /> : <UploadCloud size={24} />}
          </span>
        }
      />
      {files.length > 0 && (
        <>
          <div className="workspace-toolbar text-xs text-muted-foreground">
            <span>{t("已添加 {0} 个文件", [files.length])}</span>
            <span>{t("按列表顺序生成，可用箭头调整")}</span>
          </div>
          <ol className="workspace-file-list">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="workspace-file">
                <FileSummary file={file} index={index} images={images} detail={getDetail?.(file)} />
                <div className="workspace-file-actions">
                  {getActions?.(file)}
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={index === 0}
                    aria-label={t("上移第 {0} 项", [index + 1])}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={15} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={index === files.length - 1}
                    aria-label={t("下移第 {0} 项", [index + 1])}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={15} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t("删除第 {0} 项", [index + 1])}
                    onClick={() =>
                      onChange(files.filter((_, i) => index !== i))
                    }
                  >
                    <X size={15} />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
