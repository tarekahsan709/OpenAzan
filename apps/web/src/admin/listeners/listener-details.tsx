import type { ListenerId, ListenerOverview } from '@openazan/core';
import { website } from '@/server/website.ts';
import { deleteListener } from './actions.ts';

/** What it takes to help one listener, and nothing more. */
export async function ListenerDetails({ id }: { id: ListenerId }) {
  const overview = await website.getOverview.run(id);
  if (!overview) return <p role="status">This listener has left.</p>;

  return (
    <article>
      <h2>{overview.listener.email}</h2>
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
