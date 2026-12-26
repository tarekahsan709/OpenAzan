/** Docker runs this to see whether a container still answers at the given address. */
const [, , url = ''] = process.argv;

fetch(url, { signal: AbortSignal.timeout(5000) }).then(
  ({ ok }) => process.exit(ok ? 0 : 1),
  () => process.exit(1),
);
