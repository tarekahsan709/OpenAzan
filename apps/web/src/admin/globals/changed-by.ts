import type { Field, GlobalBeforeChangeHook } from 'payload';

/** Shows who made the last change, and each one before it in the page's versions. */
export const changedByField: Field = {
  name: 'changedBy',
  label: 'Last changed by',
  type: 'text',
  admin: { readOnly: true, position: 'sidebar' },
};

export const noteWhoChanged: GlobalBeforeChangeHook = ({ data, req }) => ({
  ...(data as object),
  changedBy: req.user?.email ?? 'OpenAzan',
});
