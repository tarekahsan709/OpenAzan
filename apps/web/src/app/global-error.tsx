'use client';

const MESSAGES = {
  en: {
    title: 'Something went wrong',
    text: 'Your azans aren’t affected. Please try again in a minute.',
    retry: 'Try again',
  },
  ar: {
    title: 'حدث خطأ ما',
    text: 'لا يؤثر هذا في أذانك. يُرجى المحاولة بعد دقيقة.',
    retry: 'حاول مرة أخرى',
  },
} as const;

/**
 * The last resort, for when even the layout fails. It uses nothing else of ours, because that
 * may be what is broken, and so it speaks every language at once.
 */
export default function GlobalErrorPage({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          maxWidth: 480,
          margin: '0 auto',
          padding: '64px 20px',
          background: '#f5f8fd',
          color: '#14204a',
          font: '18px/1.6 system-ui, sans-serif',
        }}
      >
        <title>{`OpenAzan – ${MESSAGES.en.title}`}</title>
        {Object.entries(MESSAGES).map(([locale, { title, text, retry: label }]) => (
          <section key={locale} lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <h1>{title}</h1>
            <p>{text}</p>
            <button
              onClick={retry}
              style={{
                minHeight: 48,
                padding: '0 24px',
                marginBottom: 32,
                border: 0,
                background: '#2340a8',
                color: '#fff',
                font: 'inherit',
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          </section>
        ))}
      </body>
    </html>
  );
}
