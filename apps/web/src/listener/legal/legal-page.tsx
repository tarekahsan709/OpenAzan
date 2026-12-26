import { config } from '@/server/website.ts';
import { Page } from '../layout/page.tsx';
import { Section } from '../ui/section.tsx';
import { fillIn, type LegalText } from './legal-text.ts';

export function LegalPage({ text }: { text: LegalText }) {
  const { name, contactEmail } = config.operator;
  const details = { name, email: contactEmail, app: new URL(config.appUrl).host };
  return (
    <Page title={text.title}>
      <p>{fillIn(text.intro, details)}</p>
      {text.sections.map(({ title, paragraphs }) => (
        <Section key={title} title={title}>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{fillIn(paragraph, details)}</p>
          ))}
        </Section>
      ))}
    </Page>
  );
}
