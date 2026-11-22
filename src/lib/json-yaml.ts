import { isAlias, isMap, isScalar, isSeq, parseDocument, stringify } from "yaml";

function normalize(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > 100 || ++budget.nodes > 50000) throw new Error("结构过深或内容过多，最多 100 层、5 万个节点。");
  if (typeof value === "bigint") {
    if (value < BigInt(Number.MIN_SAFE_INTEGER) || value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("整数超出安全范围，请用字符串保存大数。");
    return Number(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) throw new Error("整数超出安全范围，请用字符串保存大数。");
    return value;
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.map((item) => normalize(item, depth + 1, budget));
  if (value && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item, depth + 1, budget)]));
  }
  throw new Error("内容包含 JSON 不支持的数据类型。");
}

export function convertJsonYaml(input: string, direction: "yaml" | "json") {
  if (!input.trim()) throw new Error("请输入需要转换的内容。");
  if (input.length > 200000) throw new Error("最多支持 20 万字符，请缩小输入范围。");
  if (direction === "yaml") {
    let value: unknown;
    try { value = JSON.parse(input); } catch (error) { throw new Error(`JSON 语法错误：${(error as Error).message}`); }
    return stringify(normalize(value), { lineWidth: 0, aliasDuplicateObjects: false, defaultKeyType: "QUOTE_DOUBLE" });
  }
  const document = parseDocument(input, { schema: "core", customTags: [], merge: false, uniqueKeys: true, intAsBigInt: true, prettyErrors: false, strict: true });
  if (document.errors.length) throw new Error(`YAML 语法错误：${document.errors[0].message}`);
  if (document.directives?.yaml.version !== "1.2") throw new Error("仅支持 YAML 1.2 文档。");
  if (document.warnings.length) throw new Error("不支持自定义 YAML 标签。");
  // Inspect the AST before constructing objects or expanding aliases.
  const stack: { node: unknown; depth: number }[] = [{ node: document.contents, depth: 0 }];
  let count = 0;
  while (stack.length) {
    const { node, depth } = stack.pop()!;
    if (depth > 100 || ++count > 50000) throw new Error("结构过深或内容过多，最多 100 层、5 万个节点。");
    if (isAlias(node)) throw new Error("不支持 YAML 锚点引用，请先展开为普通内容。");
    if (isMap(node)) {
      for (const pair of node.items) {
        if (!isScalar(pair.key) || typeof pair.key.value !== "string") throw new Error("YAML 对象的键必须是字符串。");
        if (pair.key.value === "<<" && pair.key.type === "PLAIN") throw new Error("不支持 YAML 合并键。");
        stack.push({ node: pair.value, depth: depth + 1 });
      }
    } else if (isSeq(node)) {
      for (const child of node.items) stack.push({ node: child, depth: depth + 1 });
    } else if (node !== null && !isScalar(node)) throw new Error("内容包含 JSON 不支持的数据类型。");
  }
  return JSON.stringify(normalize(document.toJS({ maxAliasCount: 0 })), null, 2);
}
