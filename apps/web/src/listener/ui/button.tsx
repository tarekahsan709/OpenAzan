import type { ComponentProps } from 'react';

const SHAPE =
  'inline-flex min-h-12 cursor-pointer items-center justify-center px-6 py-2.5 text-center font-medium disabled:cursor-default disabled:opacity-60';

const LOOKS = {
  primary: `${SHAPE} bg-cobalt text-on-cobalt hover:bg-ink hover:text-glaze`,
  secondary: `${SHAPE} border border-cobalt text-cobalt hover:bg-paper`,
  danger: `${SHAPE} border border-bole text-bole hover:bg-paper`,
} as const;

export type ButtonLook = keyof typeof LOOKS;

/** The class names of a button, for links that should look like one. */
export function buttonClass(look: ButtonLook = 'primary'): string {
  return LOOKS[look];
}

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
  readonly look?: ButtonLook;
}

export function Button({ look = 'primary', type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={buttonClass(look)} />;
}
