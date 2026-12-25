import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { LegalPage } from '@/listener/legal/legal-page.tsx';
import { TERMS } from '@/listener/legal/terms.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: TERMS[await getLocale()].title };
}

export default async function TermsPage() {
  return <LegalPage text={TERMS[await getLocale()]} />;
}
