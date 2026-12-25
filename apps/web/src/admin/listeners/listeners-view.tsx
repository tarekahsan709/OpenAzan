import { DefaultTemplate } from '@payloadcms/next/templates';
import { Gutter } from '@payloadcms/ui';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import { isSignedIn } from '../access.ts';
import { SIGN_IN } from './addresses.ts';
import { ListenerSearch } from './listener-search.tsx';

/** Payload's own frame around the page. Only owners get to see what is in it. */
export async function ListenersView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { req, permissions, locale, visibleEntities } = initPageResult;
  if (!req.user) redirect(SIGN_IN);
  const isAllowed = await isSignedIn(req, 'owner');

  return (
    <DefaultTemplate
      i18n={req.i18n}
      payload={req.payload}
      permissions={permissions}
      visibleEntities={visibleEntities}
      {...(locale && { locale })}
      {...(params && { params })}
      {...(searchParams && { searchParams })}
      user={req.user}
    >
      <Gutter className="listeners">
        <h1>Listeners</h1>
        {isAllowed ? (
          <ListenerSearch searchParams={searchParams ?? {}} />
        ) : (
          <p>Only owners can look up listeners.</p>
        )}
      </Gutter>
    </DefaultTemplate>
  );
}
