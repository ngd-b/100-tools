"use client";
import { useState } from "react";
import { useI18n } from "@/components/LanguageProvider";
import { ToolSegments } from "@/components/ToolWorkspace";
import { TextConversionWorkspace } from "@/components/TextConversionWorkspace";
export function JsonYaml() {
  const { t } = useI18n();
  const [direction, setDirection] = useState<"yaml" | "json">("yaml");
  return <TextConversionWorkspace settings={direction} example={direction === "yaml" ? '{"name":"工具箱","enabled":true,"items":["PDF","文本"]}' : 'name: 工具箱\nenabled: true\nitems:\n  - PDF\n  - 文本\n'} filename={`converted.${direction === "yaml" ? "yaml" : "json"}`} convert={async (input) => (await import("@/lib/json-yaml")).convertJsonYaml(input, direction)} hint="本地处理，最多 20 万字符、100 层和 5 万节点。仅转换单个 YAML 1.2 文档，不支持锚点引用、自定义标签、合并键或非字符串键。注释与排版不保留，超出安全范围的整数请使用字符串。">
    <ToolSegments label={t("转换方向")} value={direction} onChange={(value) => setDirection(value as "yaml" | "json")} options={[{ value: "yaml", label: "JSON → YAML" }, { value: "json", label: "YAML → JSON" }]} />
  </TextConversionWorkspace>;
}
