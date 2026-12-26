'use client';

import Form from 'next/form';
import { useRef } from 'react';
import { usePathname } from '@/i18n/navigation.ts';
import { useLocale } from 'next-intl';
import { Button } from '../ui/button.tsx';
import { TextField } from '../ui/text-field.tsx';

const TYPING_PAUSE_MS = 350;

interface CitySearchBoxProps {
  readonly query: string;
  readonly label: string;
  readonly buttonLabel: string;
}

/** Searches while someone types. The search is part of the address, so Back works as well. */
export function CitySearchBox({ query, label, buttonLabel }: CitySearchBoxProps) {
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const action = `/${useLocale()}${usePathname()}`;

  return (
    <Form
      ref={form}
      action={action}
      replace
      scroll={false}
      className="flex items-end gap-3"
    >
      <div className="grow">
        <TextField
          id="city-search"
          name="q"
          type="search"
          label={label}
          defaultValue={query}
          autoComplete="address-level2"
          minLength={2}
          maxLength={80}
          required
          onChange={(event) => {
            clearTimeout(timer.current);
            if (event.target.value.trim().length < 2) return;
            timer.current = setTimeout(
              () => form.current?.requestSubmit(),
              TYPING_PAUSE_MS,
            );
          }}
        />
      </div>
      <Button type="submit" look="secondary">
        {buttonLabel}
      </Button>
    </Form>
  );
}
