/** The arch of a mihrab with the sun inside it. The website uses the same mark. */
export function BrandIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} role="img" aria-label="OpenAzan">
      <path d="M4 30V15C4 9 9 7 16 2c7 5 12 7 12 13v15z" fill="#2340a8" />
      <circle cx="16" cy="18" r="5" fill="#fff" />
    </svg>
  );
}

export function BrandLogo() {
  return (
    <div className="brand-logo">
      <BrandIcon size={32} />
      OpenAzan
    </div>
  );
}
