import { describe, expect, it } from 'vitest';
import { keepSecondFactor } from '../src/admin/collections/keep-second-factor.ts';
import type { Admin } from '../src/admin/payload-types.ts';

const adminWith = (totpSecret: string | null) => ({ totpSecret }) as Admin;

describe("an admin's second factor", () => {
  it('can be set up, and removed again', () => {
    const added = { data: { totpSecret: 'NEW' }, originalDoc: adminWith(null) };
    const removed = { data: { totpSecret: null }, originalDoc: adminWith('OLD') };

    expect(keepSecondFactor(added)).toEqual({ totpSecret: 'NEW' });
    expect(keepSecondFactor(removed)).toEqual({ totpSecret: null });
  });

  it('does not get in the way of other changes', () => {
    const data = { name: 'New name', totpSecret: 'OLD' };

    expect(keepSecondFactor({ data, originalDoc: adminWith('OLD') })).toEqual(data);
  });

  it('cannot be swapped for another', () => {
    const swap = { data: { totpSecret: 'NEW' }, originalDoc: adminWith('OLD') };

    expect(() => keepSecondFactor(swap)).toThrow('already has a second factor');
  });
});
