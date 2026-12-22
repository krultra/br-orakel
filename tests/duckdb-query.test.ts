import assert from 'node:assert/strict';
import test from 'node:test';
import { DuckDbQueryQueue } from '../src/data/duckdb-query.js';

test('DuckDB-køen bevarer dato og bigint og fortsetter etter en spørringsfeil', async () => {
  const queue = new DuckDbQueryQueue();
  const failing = queue.query('SELECT * FROM nonexistent_table');
  const succeeding = queue.query("SELECT 9007199254740993::BIGINT AS n, DATE '2025-03-18' AS d");
  await assert.rejects(failing);
  const rows = await succeeding;
  assert.equal(rows[0]?.n, 9007199254740993n);
  assert.deepEqual(rows[0]?.d, new Date('2025-03-18T00:00:00.000Z'));
});
