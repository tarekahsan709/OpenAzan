import type { AdminViewServerProps } from 'payload';
import { z } from 'zod';
import type { ListenerId } from '@openazan/core';
import { findListener } from './actions.ts';
import { ListenerDetails } from './listener-details.tsx';

type SearchParams = NonNullable<AdminViewServerProps['searchParams']>;

/**
 * Helps one listener who has written in. There is deliberately no list to browse: an owner
 * needs the address someone wrote from, and sees only what it takes to help.
 */
export function ListenerSearch({ searchParams }: { searchParams: SearchParams }) {
  const { listener, deleted, unknown } = searchParams;
  const { data: listenerId } = z.uuid().safeParse(listener);
  return (
    <>
      <form className="listeners__search" action={findListener}>
        <label>
          Email address of the listener
          <input name="email" type="email" autoComplete="off" required />
        </label>
        <button type="submit">Find</button>
      </form>
      {deleted && <p role="status">The listener has been deleted.</p>}
      {unknown && <p role="status">No listener has signed up with this address.</p>}
      {listenerId && <ListenerDetails id={listenerId as ListenerId} />}
    </>
  );
}
