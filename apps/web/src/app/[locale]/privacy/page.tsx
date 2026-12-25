import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { LegalPage } from '@/listener/legal/legal-page.tsx';
import { PRIVACY } from '@/listener/legal/privacy.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: PRIVACY[await getLocale()].title };
}

export default async function PrivacyPage() {
  return <LegalPage text={PRIVACY[await getLocale()]} />;
}
