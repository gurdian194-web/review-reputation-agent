import type { SqlDb } from "../db";

export function durableObjectSql(stub: {
  sqlAll(sql: string, params: unknown[]): Promise<Record<string, unknown>[]>;
  sqlRun(sql: string, params: unknown[]): Promise<void>;
  sqlExec(sql: string): Promise<void>;
}): SqlDb {
  return {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          params = values.map((value) => (value === undefined ? null : value));
          return statement;
        },
        async first<T = Record<string, unknown>>() {
          const rows = await stub.sqlAll(sql, params);
          return (rows[0] as T | undefined) ?? null;
        },
        async all<T = Record<string, unknown>>() {
          return { results: (await stub.sqlAll(sql, params)) as T[] };
        },
        async run() {
          await stub.sqlRun(sql, params);
          return { success: true };
        },
      };
      return statement;
    },
    async exec(sql: string) {
      await stub.sqlExec(sql);
    },
  };
}
