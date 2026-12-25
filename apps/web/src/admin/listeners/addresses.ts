export const LISTENERS = '/admin/listeners';

/** Brings an owner whose session has ended back here once they have signed in again. */
export const SIGN_IN = `/admin/login?redirect=${encodeURIComponent(LISTENERS)}`;
