import { Converter } from "opencc-js";

export type ChineseSource = "cn" | "tw" | "twp" | "hk";
export type ChineseTarget = "cn" | "tw" | "twp" | "hk";
const converters = new Map<string, (text: string) => string>();
export function convertChinese(input: string, from: ChineseSource, to: ChineseTarget) {
  if (!input.trim()) throw new Error("请输入需要转换的文本。");
  if (input.length > 200000) throw new Error("最多支持 20 万字符，请缩小输入范围。");
  if (!["cn", "tw", "twp", "hk"].includes(from) || !["cn", "tw", "twp", "hk"].includes(to)) throw new Error("不支持的简繁转换模式。");
  const key = `${from}:${to}`;
  let converter = converters.get(key);
  if (!converter) { converter = Converter({ from, to }); converters.set(key, converter); }
  return converter(input);
}
