import createLanguageProxy from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing.ts';

const chooseLanguage = createLanguageProxy(routing);

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const isAdminPanel = pathname === '/admin' || pathname.startsWith('/admin/');
  return isAdminPanel ? guardAdminPanel(request) : chooseLanguage(request);
}

/** Tells the two-factor check which page it guards. */
function guardAdminPanel(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  if (url.searchParams.get('back')?.startsWith('/admin/reset/')) {
    // A password link works only once, so there is no going back to it.
    url.searchParams.delete('back');
    return NextResponse.redirect(url);
  }

  // This replaces whatever the browser sent, so nobody can pretend to be on the page where
  // the code is entered.
  const headers = new Headers(request.headers);
  headers.set('x-pathname', url.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Every page, but no API route, sign-in step or file.
  matcher: ['/((?!api/|auth/|oauth/|_next/|_vercel/|.*\\..*).*)'],
};
