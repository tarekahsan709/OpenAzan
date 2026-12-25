import type { ComponentProps } from 'react';

export const INPUT_CLASS =
  'min-h-12 w-full border border-soft-ink bg-paper px-3 py-2 text-ink placeholder:text-soft-ink';

interface TextFieldProps extends Omit<ComponentProps<'input'>, 'className' | 'id'> {
  readonly id: string;
  readonly label: string;
}

export function TextField({ id, label, ...props }: TextFieldProps) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input {...props} id={id} className={INPUT_CLASS} />
    </div>
  );
}
