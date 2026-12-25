import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { MAKKAH_TIMING, exampleCity } from '@/listener/landing/example-city.ts';
import { Questions } from '@/listener/landing/questions.tsx';
import { DaySky } from '@/listener/sky/day-sky.tsx';
import { buttonClass } from '@/listener/ui/button.tsx';
import { Notice } from '@/listener/ui/notice.tsx';
import { readParam, type SearchParams } from '@/server/search-params.ts';
import { redirect } from '@/i18n/navigation.ts';
import { readSession } from '@/server/session.ts';
import { calendarDateAt, prayerTimesOn } from '@openazan/times';

const STEPS = ['city', 'link', 'routine'] as const;

export default async function LandingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const t = await getTranslations();
  const locale = await getLocale();
  const problem = await readParam(searchParams, 'problem');
  const deleted = await readParam(searchParams, 'deleted');
  const { listenerId } = await readSession();
  if (listenerId && !problem) return redirect({ href: '/home', locale });

  const city = exampleCity(locale);
  const now = new Date();
  const times = prayerTimesOn(calendarDateAt(now, city.timeZone), city, MAKKAH_TIMING);

  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-6 px-5 pt-8 sm:pt-14">
        {problem && <Notice tone="bad">{t('landing.problem')}</Notice>}
        {deleted && <Notice tone="good">{t('settings.deleted')}</Notice>}
        <h1 className="max-w-[24ch] text-4xl sm:text-6xl">{t('landing.title')}</h1>
        <p className="max-w-xl text-lg">{t('landing.intro')}</p>
        <SignIn />
      </div>

      <DaySky city={city} now={now} times={times} />
      <p className="mx-auto w-full max-w-5xl px-5 pt-3 text-soft-ink">
        {t('landing.today', { city: city.name })}
      </p>

      <div className="mx-auto grid w-full max-w-5xl gap-x-16 gap-y-14 px-5 pt-14 md:grid-cols-2">
        <HowItWorks />
        <Questions />
      </div>
    </>
  );
}

function SignIn() {
  const t = useTranslations('landing');
  return (
    <div className="grid justify-items-start gap-3">
      {/* Not a <Link>: this leaves for Amazon, so there is no page of ours to prepare. */}
      <SignInLink>{t('signIn')}</SignInLink>
      <p className="text-soft-ink">{t('signInNote')}</p>
    </div>
  );
}

async function SignInLink({ children }: { children: string }) {
  return (
    <a href={`/auth/sign-in?locale=${await getLocale()}`} className={buttonClass()}>
      {children}
    </a>
  );
}

function HowItWorks() {
  const t = useTranslations('landing');
  return (
    <section className="grid content-start gap-6">
      <h2 className="text-2xl sm:text-3xl">{t('howTitle')}</h2>
      <ol className="grid gap-6">
        {STEPS.map((step, index) => (
          <li key={step} className="grid grid-cols-[2.5rem_1fr]">
            <span aria-hidden className="font-display text-2xl font-semibold text-cobalt">
              {index + 1}
            </span>
            <div>
              <h3 className="text-xl">{t(`steps.${step}.title`)}</h3>
              <p className="mt-1 text-soft-ink">{t(`steps.${step}.text`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
