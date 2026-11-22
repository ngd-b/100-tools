/** Page numbers are one-based; ranges preserve the user's order and deduplicate. */
export function parsePageSelection(input: string, pageCount: number, limit = 500): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 500) throw new Error("PDF 页数必须在 1–500 页之间。");
  if (!input.trim()) throw new Error("请输入页码，例如 1-3,5。");
  if (input.length > 5000) throw new Error("页码范围过长。");
  const pages = new Set<number>();
  for (const part of input.replaceAll("，", ",").split(",")) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error("页码格式错误，请使用 1-3,5 这样的格式。");
    const start = Number(match[1]), end = Number(match[2] ?? match[1]);
    if (start < 1 || end < start || end > pageCount) throw new Error("页码超出范围或范围顺序错误。");
    for (let page = start; page <= end; page++) {
      pages.add(page);
      if (pages.size > limit) throw new Error("一次最多处理 {0} 页。".replace("{0}", String(limit)));
    }
  }
  return [...pages];
}

export type PdfPageEdit = { page: number; rotation: number };
export function validatePageEdits(edits: PdfPageEdit[], pageCount: number) {
  if (!edits.length) throw new Error("请至少保留一页。");
  if (edits.length > 500 || new Set(edits.map((edit) => edit.page)).size !== edits.length) throw new Error("页面不能重复，最多保留 500 页。");
  for (const edit of edits) {
    if (!Number.isInteger(edit.page) || edit.page < 1 || edit.page > pageCount) throw new Error("页码超出范围或范围顺序错误。");
    if (!Number.isInteger(edit.rotation) || edit.rotation % 90 !== 0) throw new Error("旋转角度必须是 90 度的整数倍。");
  }
}

export function pdfRenderSize(width: number, height: number, dpi: number) {
  if (![72, 144, 216].includes(dpi) || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("无效的页面尺寸或分辨率。");
  const pixelWidth = Math.ceil(width * dpi / 72), pixelHeight = Math.ceil(height * dpi / 72);
  if (pixelWidth > 8192 || pixelHeight > 8192 || pixelWidth * pixelHeight > 16000000) throw new Error("单页图片超过 1600 万像素或 8192 像素边长，请降低分辨率。");
  return { width: pixelWidth, height: pixelHeight };
}
