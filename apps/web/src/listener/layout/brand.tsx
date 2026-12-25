/** The arch of a mihrab with the sun inside it. */
export function Brand({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2.5 font-display text-xl font-semibold text-ink">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <path d="M4 30V15C4 9 9 7 16 2c7 5 12 7 12 13v15z" className="fill-cobalt" />
        <circle cx="16" cy="18" r="5" className="fill-sun" />
      </svg>
      {name}
    </span>
  );
}
