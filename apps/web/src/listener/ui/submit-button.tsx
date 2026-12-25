'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Button, type ButtonLook } from './button.tsx';

interface SubmitButtonProps {
  readonly children: ReactNode;
  readonly look?: ButtonLook;
}

/** Sends its form, and can't be pressed again until the answer is back. */
export function SubmitButton({ children, look }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...(look && { look })}>
      {children}
    </Button>
  );
}
