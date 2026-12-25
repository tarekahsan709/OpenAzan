import { DefaultTemplate } from '@payloadcms/next/templates';
import { Gutter } from '@payloadcms/ui';
import type { AdminViewServerProps } from 'payload';
import type { ListenerOverview } from '@openazan/core';
import { website } from '@/server/website.ts';
import { isSignedIn } from '../access.ts';
import { deleteListener } from './delete-listener.ts';

/**
 * Helps one listener who has written in. There is deliberately no list to browse: an owner
 * needs the address someone wrote from, and sees only what it takes to help.
 */
export async function ListenersView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { req, permissions, locale, visibleEntities } = initPageResult;
  const isAllowed = await isSignedIn(req, 'owner');
  const email = typeof searchParams?.email === 'string' ? searchParams.email.trim() : '';

  return (
    <DefaultTemplate
      i18n={req.i18n}
      payload={req.payload}
      permissions={permissions}
      visibleEntities={visibleEntities}
      {...(locale && { locale })}
      {...(params && { params })}
      {...(searchParams && { searchParams })}
      {...(req.user && { user: req.user })}
    >
      <Gutter className="listeners">
        <h1>Listeners</h1>
        {isAllowed ? (
          <>
            <form className="listeners__search">
              <label>
                Email address of the listener
                <input name="email" type="email" defaultValue={email} required />
              </label>
              <button type="submit">Find</button>
            </form>
            {searchParams?.deleted && <p role="status">The listener has been deleted.</p>}
            {email && <SearchResult email={email} />}
          </>
        ) : (
          <p>Only owners can look up listeners.</p>
        )}
      </Gutter>
    </DefaultTemplate>
  );
}

async function SearchResult({ email }: { email: string }) {
  const listener = await website.ports.listeners.findByEmail(email);
  const overview = listener && (await website.getOverview.run(listener.id));
  if (!overview) return <p role="status">No listener has signed up with this address.</p>;

  return (
    <article>
      <dl>
        <dt>Signed up</dt>
        <dd>{overview.listener.consentedAt.toLocaleDateString('en-GB')}</dd>
        <dt>Setup</dt>
        <dd>{overview.setupStep ? `Stopped at “${overview.setupStep}”` : 'Finished'}</dd>
        <dt>Alexa</dt>
        <dd>{overview.isLinked ? 'Connected' : 'Not connected'}</dd>
        <dt>Speakers</dt>
        <dd>{overview.speakers.length}</dd>
        <dt>Azans in the last week</dt>
        <dd>{countHistory(overview)}</dd>
      </dl>
      <form action={deleteListener}>
        <input type="hidden" name="listenerId" value={overview.listener.id} />
        <label>
          <input type="checkbox" name="confirmed" required /> Delete this listener and
          everything we keep about them. This can’t be undone.
        </label>
        <button type="submit">Delete listener</button>
      </form>
    </article>
  );
}

function countHistory({ history }: ListenerOverview): string {
  const missed = history.filter(({ play }) => play.outcome === 'missed').length;
  return `${history.length - missed} played, ${missed} missed`;
}
