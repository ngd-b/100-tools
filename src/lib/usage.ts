import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { legacyToolIds } from "../data/tools.ts";

type Statement = ReturnType<DatabaseSync["prepare"]>;

let database: DatabaseSync | null = null;
let selectStatement: Statement | null = null;
let incrementStatement: Statement | null = null;

function databaseFile(): string {
  return process.env.USAGE_DB_PATH
    ?? join(process.env.DATA_DIR ?? join(process.cwd(), "data"), "usage.sqlite");
}

function getDatabase(): DatabaseSync {
  if (database) return database;
  const file = databaseFile();
  mkdirSync(dirname(file), { recursive: true });
  const instance = new DatabaseSync(file);
  instance.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS tool_usage (
      tool_id TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0
    );
  `);
  database = instance;
  return instance;
}

export function getUsageCounts(): Record<string, number> {
  const statement = selectStatement
    ?? (selectStatement = getDatabase().prepare("SELECT tool_id, count FROM tool_usage"));
  const rows = statement.all() as { tool_id: string; count: number }[];
  // Keep historical rows intact while reporting one total for merged tools.
  const totals = new Map<string, number>();
  for (const row of rows) {
    const id = Object.hasOwn(legacyToolIds, row.tool_id) ? legacyToolIds[row.tool_id] : row.tool_id;
    totals.set(id, (totals.get(id) ?? 0) + Number(row.count));
  }
  return Object.fromEntries(totals);
}

export function incrementUsage(toolId: string): number {
  const resolvedId = Object.hasOwn(legacyToolIds, toolId) ? legacyToolIds[toolId] : toolId;
  const statement = incrementStatement
    ?? (incrementStatement = getDatabase().prepare(
      "INSERT INTO tool_usage (tool_id, count) VALUES (?, 1) ON CONFLICT(tool_id) DO UPDATE SET count = count + 1 RETURNING count",
    ));
  statement.get(resolvedId);
  return getUsageCounts()[resolvedId] ?? 0;
}
