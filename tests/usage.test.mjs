import assert from "node:assert/strict";
import test, { after } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "100-tools-usage-"));
process.env.USAGE_DB_PATH = join(directory, "usage.sqlite");
const { getUsageCounts, incrementUsage } = await import("../src/lib/usage.ts");

after(() => rmSync(directory, { recursive: true, force: true }));

test("usage counts start empty and accumulate per tool", () => {
  assert.deepEqual(getUsageCounts(), {});
  assert.equal(incrementUsage("json-formatter"), 1);
  assert.equal(incrementUsage("json-formatter"), 2);
  assert.equal(incrementUsage("password-generator"), 1);
  assert.deepEqual(getUsageCounts(), { "json-formatter": 2, "password-generator": 1 });
});

test("merged tools retain historical counts and new visits return the combined total", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(process.env.USAGE_DB_PATH);
  try {
    const insert = db.prepare("INSERT INTO tool_usage (tool_id, count) VALUES (?, ?)");
    insert.run("image-converter", 12);
    insert.run("image-compressor", 7);
    insert.run("random-palette", 5);
    insert.run("color-tools", 3);
    assert.equal(getUsageCounts()["image-compressor"], 19);
    assert.equal(getUsageCounts()["color-tools"], 8);
    assert.equal(getUsageCounts()["image-converter"], undefined);
    assert.equal(getUsageCounts()["random-palette"], undefined);
    assert.equal(incrementUsage("image-compressor"), 20);
    assert.equal(incrementUsage("image-converter"), 21);
    assert.equal(incrementUsage("random-palette"), 9);
    assert.equal(getUsageCounts()["image-compressor"], 21);
    assert.equal(getUsageCounts()["color-tools"], 9);
    // Reading totals is idempotent and preserves the original rows.
    assert.equal(db.prepare("SELECT count FROM tool_usage WHERE tool_id = ?").get("image-converter").count, 12);
    assert.equal(getUsageCounts()["image-compressor"], 21);
  } finally { db.close(); }
});
