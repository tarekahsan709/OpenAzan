export interface Clock {
  now(): Date;
  /** Resolves at `instant`, or at once if it has passed. */
  sleepUntil(instant: Date): Promise<void>;
}

/** Never pass tokens, email addresses, account IDs or device IDs. */
export type LogFields = Readonly<Record<string, string | number | boolean>>;

export interface Logger {
  info(message: string, fields?: LogFields): void;
  error(message: string, error: unknown, fields?: LogFields): void;
}

export interface FileStorage {
  /** The HTTPS address a speaker can stream a recording from. */
  urlFor(fileKey: string): string;
}
