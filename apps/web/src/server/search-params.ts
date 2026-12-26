export type SearchParams = Promise<
  Readonly<Record<string, string | string[] | undefined>>
>;

/** Reads one value from the address. A repeated one counts as missing. */
export async function readParam(
  searchParams: SearchParams,
  name: string,
): Promise<string | undefined> {
  const value = (await searchParams)[name];
  return typeof value === 'string' ? value : undefined;
}
