import { and, eq, isNotNull, lte, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { ANOTHER_AZAN_AFTER_MS, type Play, type PlayId } from '@openazan/core';
import { plays } from './schema.ts';

export function matches({ listenerId, slot }: PlayId): SQL | undefined {
  return and(eq(plays.listenerId, listenerId), eq(plays.slot, slot));
}

/** Matches a play that is over, and so much earlier that the new azan is another one. */
export function isEarlierAzanInSlotOf({ id, dueAt }: Play): SQL | undefined {
  const latest = new Date(dueAt.getTime() - ANOTHER_AZAN_AFTER_MS);
  return and(matches(id), isNotNull(plays.outcome), lte(plays.dueAt, latest));
}

export function hasTimes(column: PgColumn, count: number): SQL {
  return sql`cardinality(${column}) = ${count}`;
}

export function append(column: PgColumn, at: Date): SQL {
  return sql`array_append(${column}, ${at.toISOString()}::timestamptz)`;
}
