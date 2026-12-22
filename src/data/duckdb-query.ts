import { DuckDBInstance } from '@duckdb/node-api';

// Serialize per adapter to bound native memory and threads during concurrent requests.
export class DuckDbQueryQueue {
  private pending: Promise<void> = Promise.resolve();

  query(sql: string): Promise<Record<string, unknown>[]> {
    const result = this.pending.then(() => queryDuckDb(sql));
    this.pending = result.then(() => undefined, () => undefined);
    return result;
  }
}

async function queryDuckDb(sql: string): Promise<Record<string, unknown>[]> {
  const database = await DuckDBInstance.create(':memory:');
  try {
    const connection = await database.connect();
    try {
      return (await connection.runAndReadAll(sql)).getRowObjectsJS();
    } finally {
      connection.closeSync();
    }
  } finally {
    database.closeSync();
  }
}
