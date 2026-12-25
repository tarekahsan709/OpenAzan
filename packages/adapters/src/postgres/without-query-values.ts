import { DrizzleQueryError } from 'drizzle-orm';
import { z } from 'zod';

/** Says that the database failed, and how, but not on whose data. */
export class DatabaseError extends Error {
  override readonly name = 'DatabaseError';
}

/**
 * Wraps a repository so that its errors can be logged. Drizzle quotes every value of a failed
 * query in its message, and ours are email addresses, account hashes and device IDs.
 */
export function withoutQueryValues<Repository extends object>(
  repository: Repository,
): Repository {
  return new Proxy(repository, {
    get(target, property) {
      const member: unknown = Reflect.get(target, property, target);
      if (typeof member !== 'function') return member;
      return async (...parameters: unknown[]): Promise<unknown> => {
        try {
          return (await Reflect.apply(member, target, parameters)) as unknown;
        } catch (error) {
          throw error instanceof DrizzleQueryError ? describe(error) : error;
        }
      };
    },
  });
}

const cause = z.object({ code: z.string(), constraint_name: z.string() }).partial();

/** Even the message of a Postgres error can quote a value, so keep only its codes. */
function describe(error: DrizzleQueryError): DatabaseError {
  const { code = 'unknown', constraint_name: constraint = '' } =
    cause.safeParse(error.cause).data ?? {};
  return new DatabaseError(`The database refused a query: ${code} ${constraint}`.trim());
}
