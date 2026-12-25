import { randomUUID } from 'node:crypto';

/** A pretend Echo, and whether it is plugged in. */
export interface PretendEcho {
  readonly deviceId: string;
  readonly room: string;
  isPluggedIn: boolean;
}

/** Someone with an Amazon account and a home full of pretend Echos. */
export interface PretendCustomer {
  readonly userId: string;
  readonly email: string;
  readonly echos: PretendEcho[];
  /** Whether they have saved the routine that opens the skill when the sensor trips. */
  hasRoutine: boolean;
  /** What our own token endpoint gave Alexa for this person. Missing while unlinked. */
  accountToken?: string;
  isSensorMoving: boolean;
  /** What their Echos have done, newest first. */
  readonly history: string[];
}

interface Grant {
  readonly customer: PretendCustomer;
  readonly redirectUri?: string;
}

/** Amazon's memory: who exists, and which codes and tokens stand for whom. */
export class PretendAccounts {
  readonly #customers = new Map<string, PretendCustomer>();
  readonly #codes = new Map<string, Grant>();
  readonly #tokens = new Map<string, PretendCustomer>();

  get customers(): PretendCustomer[] {
    return [...this.#customers.values()];
  }

  /** Everyone who signs in exists from that moment on, with two Echos. */
  customerWith(email: string): PretendCustomer {
    const existing = this.#customers.get(email);
    if (existing) return existing;
    const customer: PretendCustomer = {
      // The same address always gets the same ID, so you stay yourself after a restart.
      userId: `amzn1.account.${email}`,
      email,
      echos: ['Kitchen', 'Bedroom'].map((room) => ({
        deviceId: `amzn1.ask.device.${email}.${room}`,
        room,
        isPluggedIn: true,
      })),
      hasRoutine: true,
      isSensorMoving: false,
      history: [],
    };
    this.#customers.set(email, customer);
    return customer;
  }

  issueCode(customer: PretendCustomer, redirectUri?: string): string {
    const code = randomUUID();
    this.#codes.set(code, { customer, ...(redirectUri && { redirectUri }) });
    return code;
  }

  /** Works once for each code, and only with the address it was issued for. */
  redeemCode(code: string, redirectUri?: string): PretendCustomer | undefined {
    const grant = this.#codes.get(code);
    this.#codes.delete(code);
    return grant?.redirectUri === redirectUri ? grant?.customer : undefined;
  }

  issueToken(customer: PretendCustomer): string {
    const token = `pretend.${Buffer.from(customer.email).toString('base64url')}.${randomUUID()}`;
    this.#tokens.set(token, customer);
    return token;
  }

  /** Tokens name their owner, so those in the database still work after a restart. */
  findByToken(token: string): PretendCustomer | undefined {
    const known = this.#tokens.get(token);
    if (known) return known;
    const [prefix, owner] = token.split('.');
    if (prefix !== 'pretend' || !owner) return undefined;
    return this.customerWith(Buffer.from(owner, 'base64url').toString());
  }
}
