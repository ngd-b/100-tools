"use client";
import { useState } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { TextConversionWorkspace } from "@/components/TextConversionWorkspace";
import type { ChineseSource, ChineseTarget } from "@/lib/chinese-convert";
export function ChineseConverter() {
  const { t } = useI18n();
  const [from, setFrom] = useState<ChineseSource>("cn");
  const [to, setTo] = useState<ChineseTarget>("tw");
  return <TextConversionWorkspace settings={`${from}:${to}`} example={from === "cn" ? "汉语转换测试：软件、鼠标、里面的头发。\n保留段落与标点。" : "漢語轉換測試：軟體、滑鼠、裡面的頭髮。\n保留段落與標點。"} filename="converted.txt" convert={async (input) => (await import("@/lib/chinese-convert")).convertChinese(input, from, to)} hint="使用本地 OpenCC 字典，最多 20 万字符，保留换行与段落。台湾词汇模式会转换地区用词；部分多音多义字仍需人工校对。">
    <div className="grid gap-4 sm:grid-cols-2">
      <label>{t("原文地区")}<select value={from} onChange={(event) => setFrom(event.target.value as ChineseSource)}><option value="cn">{t("大陆简体")}</option><option value="tw">{t("台湾繁体")}</option><option value="twp">{t("台湾繁体与地区词汇")}</option><option value="hk">{t("香港繁体")}</option></select></label>
      <label>{t("目标地区")}<select value={to} onChange={(event) => setTo(event.target.value as ChineseTarget)}><option value="cn">{t("大陆简体")}</option><option value="tw">{t("台湾繁体")}</option><option value="twp">{t("台湾繁体与地区词汇")}</option><option value="hk">{t("香港繁体")}</option></select></label>
    </div>
  </TextConversionWorkspace>;
}
