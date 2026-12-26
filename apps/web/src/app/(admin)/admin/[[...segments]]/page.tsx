import config from '@payload-config';
import { generatePageMetadata, RootPage } from '@payloadcms/next/views';
import type { Metadata } from 'next';
import { importMap } from '../importMap.js';

interface AdminPageProps {
  readonly params: Promise<{ segments: string[] }>;
  readonly searchParams: Promise<Record<string, string | string[]>>;
}

export function generateMetadata(props: AdminPageProps): Promise<Metadata> {
  return generatePageMetadata({ ...props, config });
}

export default function AdminPage(props: AdminPageProps) {
  return RootPage({ ...props, config, importMap });
}
