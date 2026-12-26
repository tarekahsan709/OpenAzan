import type { ComponentProps } from 'react';

interface CheckFieldProps extends Omit<ComponentProps<'input'>, 'className' | 'type'> {
  readonly label: string;
}

/** A checkbox whose whole row can be pressed. */
export function CheckField({ label, ...props }: CheckFieldProps) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3">
      <input {...props} type="checkbox" className="size-6 shrink-0 accent-cobalt" />
      {label}
    </label>
  );
}
