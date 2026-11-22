"use client";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { ToolPanel, ToolFeedback, ToolHint, ToolEmpty, BusyIcon } from "@/components/ToolWorkspace";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { downloadText } from "@/lib/download-text";
import { ArrowRightLeft } from "lucide-react";

type Snapshot = { input: string; settings: string };
export function TextConversionWorkspace({ settings, example, filename, convert, hint, children }: {
  settings: string; example: string; filename: string; convert: (input: string) => Promise<string>;
  hint: string; children: ReactNode;
}) {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<(Snapshot & { text: string }) | null>(null);
  const [feedback, setFeedback] = useState<(Snapshot & { message: string; error: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const current = result?.input === input && result.settings === settings ? result : null;
  const message = feedback?.input === input && feedback.settings === settings ? feedback : null;
  function update(value: string) { setInput(value); setResult(null); setFeedback(null); }
  async function run() {
    setBusy(true); setResult(null); setFeedback(null);
    try { setResult({ input, settings, text: await convert(input) }); }
    catch (error) { setFeedback({ input, settings, message: (error as Error).message, error: true }); }
    finally { setBusy(false); }
  }
  async function copy() {
    if (!current) return;
    try { await navigator.clipboard.writeText(current.text); setFeedback({ input, settings, message: "已复制", error: false }); }
    catch { setFeedback({ input, settings, message: "复制失败，可以下载结果文件。", error: true }); }
  }
  return (
    <div className="tool-workspace">
      <fieldset disabled={busy}>
        <ToolPanel title={t("转换设置")}>{children}</ToolPanel>
        <div className="workspace-grid">
          <ToolPanel title={t("输入内容")} actions={<div className="workspace-actions"><Button size="sm" variant="ghost" onClick={() => update(example)}>{t("填入示例")}</Button><Button size="sm" variant="ghost" onClick={() => update("")}>{t("清空")}</Button></div>}>
            <Textarea aria-label={t("输入内容")} value={input} maxLength={200000} onChange={(event) => update(event.target.value)} className="min-h-72 font-mono text-sm" />
            <div className="workspace-actionbar"><Button variant="gradient" onClick={run}><BusyIcon busy={busy} />{t(busy ? "处理中…" : "转换")}</Button></div>
          </ToolPanel>
          <ToolPanel title={t("转换结果")} actions={current && <div className="workspace-actions"><Button size="sm" variant="outline" onClick={copy}>{t("复制结果")}</Button><Button size="sm" variant="outline" onClick={() => downloadText(current.text, filename)}>{t("下载结果")}</Button></div>}>
            {current ? <Textarea aria-label={t("转换结果")} value={current.text} readOnly className="min-h-72 font-mono text-sm" /> : <ToolEmpty icon={<ArrowRightLeft size={28} />} title={t("转换后的内容会显示在这里")} description={t("填入内容，选择转换方向后开始转换")} />}
          </ToolPanel>
        </div>
      </fieldset>
      <ToolFeedback error={message?.error}>{t(message?.message)}</ToolFeedback>
      <ToolHint>{t(hint)}</ToolHint>
    </div>
  );
}
