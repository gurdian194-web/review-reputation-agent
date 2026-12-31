import type { SqlDb, SqlStatement } from "../db";

export interface SqlRunner {
  all(sql: string, params: unknown[]): Record<string, unknown>[];
  run(sql: string, params: unknown[]): void;
  exec(sql: string): void;
}

function normalizeParams(values: unknown[]): unknown[] {
  return values.map((value) => (value === undefined ? null : value));
}

export function sqlDbFromRunner(runner: SqlRunner): SqlDb {
  return {
    prepare(sql: string): SqlStatement {
      let params: unknown[] = [];
      const statement: SqlStatement = {
        bind(...values: unknown[]) {
          params = normalizeParams(values);
          return statement;
        },
        async first<T = Record<string, unknown>>() {
          const rows = runner.all(sql, params);
          return (rows[0] as T | undefined) ?? null;
        },
        async all<T = Record<string, unknown>>() {
          return { results: runner.all(sql, params) as T[] };
        },
        async run() {
          runner.run(sql, params);
          return { success: true };
        },
      };
      return statement;
    },
    async exec(sql: string) {
      runner.exec(sql);
    },
  };
}
