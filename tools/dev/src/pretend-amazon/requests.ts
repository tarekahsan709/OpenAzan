import type { Context } from 'hono';
import { z } from 'zod';
import type { PretendAccounts, PretendCustomer } from './accounts.ts';

const formSchema = z.record(z.string(), z.string());

export async function readForm(context: Context): Promise<Record<string, string>> {
  return formSchema.parse(await context.req.parseBody());
}

/** Whose token came with the request, if we ever gave it out. */
export function customerOf(
  context: Context,
  accounts: PretendAccounts,
): PretendCustomer | undefined {
  const token = context.req.header('authorization') ?? '';
  return accounts.findByToken(token.replace(/^Bearer /, ''));
}
