import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import arabic from '../src/i18n/messages/ar.json';
import english from '../src/i18n/messages/en.json';

interface Tree {
  readonly [key: string]: string | Tree;
}

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[prefix + key, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
}

/** The names in `{name}` and `{name, plural, …}`. */
const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)(?=[,}])/g)].map(([, name]) => name).sort();

const [en, ar] = [flatten(english), flatten(arabic)];

describe('the translations', () => {
  it('cover the same messages', () => {
    expect(Object.keys(ar)).toEqual(Object.keys(en));
  });

  it.each(Object.keys(en))('use the same details in %s', (key) => {
    expect([...new Set(placeholders(ar[key]!))]).toEqual([
      ...new Set(placeholders(en[key]!)),
    ]);
  });

  it.each([
    [1, 'جهاز واحد يعمل الآن.'],
    [2, 'جهازان يعملان الآن.'],
    [3, '3 أجهزة تعمل الآن.'],
    [11, '11 جهازًا يعمل الآن.'],
  ])('count %i speakers as Arabic does', (count, expected) => {
    const t = createTranslator({ locale: 'ar', messages: arabic, namespace: 'test' });

    expect(t('heard', { count })).toContain(expected);
  });
});
