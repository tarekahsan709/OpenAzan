import { expect, it } from 'vitest';
import arabic from '../src/i18n/messages/ar.json';
import english from '../src/i18n/messages/en.json';

interface Tree {
  readonly [key: string]: string | Tree;
}

/** Each message with the details it uses, like `next.title` with `prayer` and `time`. */
function detailsByMessage(tree: Tree, prefix = ''): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[prefix + key, detailsIn(value)]]
        : Object.entries(detailsByMessage(value, `${prefix}${key}.`)),
    ),
  );
}

/** The names in `{name}` and `{name, plural, …}`. */
function detailsIn(text: string): string[] {
  const names = [...text.matchAll(/\{(\w+)(?=[,}])/g)].map(([, name = '']) => name);
  return [...new Set(names)].sort();
}

it('says everything in both languages, with the same details', () => {
  expect(detailsByMessage(arabic)).toEqual(detailsByMessage(english));
});
