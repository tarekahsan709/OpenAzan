import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

export type Gateway = (request: object) => Promise<unknown>;

const TEMPLATE = new URL('../../../../infra/alexa-gateway.yaml', import.meta.url);

/** Runs the code that is written inside the CloudFormation template, as AWS would. */
export function loadGateway(env: Readonly<Record<string, string>>): Gateway {
  const template = readFileSync(TEMPLATE, 'utf8');
  const [, code = ''] = /ZipFile: \|\n((?: {10}.*\n|\n)+)/.exec(template) ?? [];
  const exports: { handler?: Gateway } = {};
  const { AbortSignal, Date, Error, JSON, Promise, setTimeout } = globalThis;
  const fetchNow: typeof fetch = (...request) => fetch(...request);
  const globals = {
    AbortSignal,
    Date,
    Error,
    JSON,
    Promise,
    setTimeout,
    fetch: fetchNow,
  };
  runInNewContext(code, { ...globals, exports, process: { env } });
  if (!exports.handler) throw new Error('The template has no handler');
  return exports.handler;
}
