/** A long text in parts. `{name}`, `{email}` and `{app}` stand for the operator's details. */
export interface LegalText {
  readonly title: string;
  readonly intro: string;
  readonly sections: readonly {
    readonly title: string;
    readonly paragraphs: readonly string[];
  }[];
}

export function fillIn(text: string, details: Readonly<Record<string, string>>): string {
  return text.replaceAll(
    /\{(\w+)\}/g,
    (placeholder, name: string) => details[name] ?? placeholder,
  );
}
