"use client";

import { useI18n } from "@/components/LanguageProvider";
import { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function generatePalette(baseHue: number, count: number): string[] {
  const colors: string[] = [];
  for (let i = 0; i < count; i++) {
    const h = (baseHue + i * 30) % 360;
    const s = 60 + Math.random() * 30;
    const l = 45 + Math.random() * 25;
    colors.push(hslToHex(h, s, l));
  }
  return colors;
}

const palettes = [
  { label: "春", hue: 120 },
  { label: "夏", hue: 200 },
  { label: "秋", hue: 30 },
  { label: "冬", hue: 210 },
  { label: "日落", hue: 15 },
  { label: "海洋", hue: 195 },
];

export function RandomPalette() {
  const { t } = useI18n();
  const [colors, setColors] = useState(() => generatePalette(Math.random() * 360, 6));
  const [count, setCount] = useState(6);
  const [message, setMessage] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);

  async function copyColor(color: string, index: number) {
    setCopiedIndex(null);
    setMessage("");
    try {
      await navigator.clipboard.writeText(color);
      setCopiedIndex(index);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedIndex(null), 1500);
    } catch { setMessage(t("复制失败，请手动复制。")); }
  }

  const handleGenerate = useCallback(() => {
    setColors(generatePalette(Math.random() * 360, count));
  }, [count]);

  const applyTheme = (hue: number) => {
    setColors(generatePalette(hue, count));
  };

  return (
    <div>
      <div className="glass-card mb-6 text-center">
        <Label className="mb-4 block">{t("生成调色板")}</Label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {colors.map((c, i) => (
            <button
              key={i}
              className="h-20 rounded-xl transition-transform hover:scale-105 cursor-pointer flex flex-col items-center justify-end pb-2"
              style={{ backgroundColor: c }}
              onClick={() => void copyColor(c, i)}
            >
              <span className="font-mono text-xs bg-white/70 rounded px-1">{copiedIndex === i ? t("已复制") : c}</span>
            </button>
          ))}
        </div>
        <Button variant="gradient" onClick={handleGenerate}>{t("🎲 随机生成")}</Button>
      </div>

      <div className="glass-card mb-6">
        <Label className="mb-3 block">{t("主题预设")}</Label>
        <div className="flex flex-wrap gap-2">
          {palettes.map((p) => {
            const previewColors = generatePalette(p.hue, 5);
            return (
              <Button key={p.label}
                variant="secondary"
                className="text-sm"
                onClick={() => applyTheme(p.hue)}
                style={{
                  background: `linear-gradient(90deg, ${previewColors[0]}, ${previewColors[2]}, ${previewColors[4]})`,
                  color: "#fff",
                  textShadow: "0 1px 2px rgba(0,0,0,0.3)",
                }}>
                {t(p.label)}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="glass-card mb-6">
        <Label className="mb-3 block">{t("颜色数量")}</Label>
        <div className="flex gap-2">
          {[3, 4, 5, 6, 8].map((n) => (
            <Button key={n}
              variant={count === n ? "gradient" : "secondary"}
              className="flex-1 text-sm"
              onClick={() => { setCount(n); setColors(generatePalette(Math.random() * 360, n)); }}>
              {n} {t("色")}</Button>
          ))}
        </div>
      </div>

      <div className="glass-card mb-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <Label>{t("CSS 变量")}</Label>
          <Button variant="secondary" size="sm" onClick={async () => {
            try {
              await navigator.clipboard.writeText(`:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}`);
              setMessage(t("已复制"));
            } catch { setMessage(t("复制失败，请手动复制。")); }
          }}>{t("复制 CSS 变量")}</Button>
        </div>
        <code className="rounded-xl bg-gray-50 px-4 py-3 font-mono text-xs block whitespace-pre-wrap">
          {colors.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}
        </code>
      </div>

      <p role="status" className="text-xs text-gray-500">{message}</p>

      <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/50 px-5 py-4 text-xs leading-relaxed text-gray-500">
        {t("💡 点击任意颜色即可复制 HEX 值。CSS 变量格式可直接粘贴到 :root 中使用。")}</div>
    </div>
  );
}
