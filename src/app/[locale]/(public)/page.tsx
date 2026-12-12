import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link } from '@/i18n/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { Logo } from '@/components/brand/logo';

// Landing page (Task J2): static, server-rendered explanation of the product
// from docs/SRS.md. The display preview below is a labelled HTML/CSS sample,
// not a screenshot. No statistics or claims beyond the SRS.

const STEPS = [
  { key: 'stepSetup', time: '12:30–12:40', minutes: 10, kind: 'muted' },
  { key: 'stepRound1', time: '12:40–12:47', minutes: 7, kind: 'round' },
  { key: 'stepTransition', time: '12:47–12:48', minutes: 1, kind: 'muted' },
  { key: 'stepRound2', time: '12:48–12:55', minutes: 7, kind: 'round' },
  { key: 'stepTransition', time: '12:55–12:56', minutes: 1, kind: 'muted' },
  { key: 'stepRound3', time: '12:56–13:03', minutes: 7, kind: 'round' },
  { key: 'stepExit', time: '13:03–13:08', minutes: 5, kind: 'muted' },
  { key: 'stepTest', time: '13:08–13:13', minutes: 5, kind: 'muted' },
  { key: 'stepFeedback', time: '13:13–13:15', minutes: 2, kind: 'muted' },
] as const;

const PREVIEW_GROUPS = [
  { group: 'A', now: 'stationMovement', next: 'stationWriting' },
  { group: 'B', now: 'stationWriting', next: 'digital' },
  { group: 'C', now: 'digital', next: 'stationMovement' },
] as const;

const ROTATION: { group: string; stations: ('digital' | 'stationMovement' | 'stationWriting')[] }[] = [
  { group: 'A', stations: ['digital', 'stationMovement', 'stationWriting'] },
  { group: 'B', stations: ['stationMovement', 'stationWriting', 'digital'] },
  { group: 'C', stations: ['stationWriting', 'digital', 'stationMovement'] },
];

const KPIS = ['kpi1', 'kpi2', 'kpi3', 'kpi4'] as const;
const TRUST_POINTS = ['trust1', 'trust2', 'trust3', 'trust4'] as const;

function ShieldOutline({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 76" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M32 3 58 11v23c0 18-10 30-26 39C16 64 6 52 6 34V11L32 3Z" />
      <path d="M22 30l6 6-6 6M42 30l-6 6 6 6" />
    </svg>
  );
}

function DigitalIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M10 8.2 15 10.2l-5 2z" fill="currentColor" stroke="none" />
      <path d="M9 20h6M12 16v4" />
    </svg>
  );
}

function MovementIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.5 10.5a6.5 6.5 0 0 1 9 0M4.8 6.8a11 11 0 0 1 14.4 0" />
      <circle cx="12" cy="14.5" r="2.2" fill="currentColor" stroke="none" />
      <path d="M4 21h16" />
    </svg>
  );
}

function WritingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9 13h6M9 17h4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 text-brand-700 dark:text-brand-300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </svg>
  );
}

export default function HomePage() {
  const t = useTranslations('landing');
  const locale = useLocale();
  const primaryButton =
    'min-h-12 rounded-xl bg-brand-800 px-5 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
  const navLink = 'inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand-700';

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-surface pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-2 sm:px-8">
          <Link href="/" aria-label={t('title')} className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-brand-700">
            <Logo locale={locale} size={42} variant="mark" priority decorative />
            <span className="truncate font-bold text-ink">{t('title')}</span>
          </Link>
          <nav aria-label={t('navHow')} className="hidden items-center gap-1 md:flex">
            <a className={navLink} href="#how">{t('navHow')}</a>
            <a className={navLink} href="#stations">{t('navStations')}</a>
            <a className={navLink} href="#measurement">{t('navMeasurement')}</a>
            <a className={navLink} href="#roles">{t('navRoles')}</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />
            <LanguageSwitcher compact />
            <Link href="/login" className={`${primaryButton} hidden items-center justify-center whitespace-nowrap sm:inline-flex`}>{t('loginCta')}</Link>
            <details className="group relative md:hidden">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-line px-3 font-semibold focus-visible:outline-2 focus-visible:outline-brand-700 [&::-webkit-details-marker]:hidden">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                {t('menu')}
              </summary>
              <nav aria-label={t('menu')} className="absolute end-0 top-full z-50 mt-2 flex w-56 flex-col rounded-2xl border border-line bg-surface p-2 shadow-pop">
                <a className={navLink} href="#how">{t('navHow')}</a>
                <a className={navLink} href="#stations">{t('navStations')}</a>
                <a className={navLink} href="#measurement">{t('navMeasurement')}</a>
                <a className={navLink} href="#roles">{t('navRoles')}</a>
                <Link className={`${primaryButton} mt-2 inline-flex w-full items-center justify-center`} href="/login">{t('loginCta')}</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="dot-grid relative overflow-hidden border-b border-line">
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="text-sm font-bold text-brand-800 dark:text-brand-300">{t('eyebrow')}</p>
              <h1 className="mt-4 text-[clamp(2.1rem,5.2vw,3.9rem)] font-extrabold leading-[1.25] text-ink">{t('heroTitle')}</h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">{t('heroBody')}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/login" className={`${primaryButton} inline-flex items-center justify-center`}>{t('loginCta')}</Link>
                <Link href="/join" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 py-3 font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700">{t('studentJoin')}</Link>
              </div>
            </div>

            <figure className="relative">
              <ShieldOutline className="pointer-events-none absolute -top-12 -end-8 size-56 text-brand-700 opacity-10" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-4 -start-2 select-none font-mono text-6xl font-bold text-brand-700 opacity-15">{'</>'}</span>
              <div className="relative rounded-3xl border border-line bg-stage p-6 text-white shadow-pop sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/30 px-3 py-1 text-xs font-semibold">
                    <span aria-hidden="true" className="size-2 rounded-full bg-accent-400 motion-safe:animate-pulse" />
                    {t('previewSample')}
                  </span>
                  <span className="text-lg font-semibold">{t('previewRound')} <span dir="ltr">2</span></span>
                </div>
                <p dir="ltr" className="mt-6 text-center font-mono text-7xl font-bold tabular-nums text-accent-400 sm:text-8xl">04:32</p>
                <p className="mt-1 text-center text-sm text-white/70">{t('previewRemaining')}</p>
                <div className="mt-7 space-y-2">
                  {PREVIEW_GROUPS.map((group) => (
                    <div key={group.group} className="grid grid-cols-[2.5rem_1fr_auto_1fr] items-center gap-2 rounded-2xl bg-white/10 px-4 py-3">
                      <span className="grid size-9 place-items-center rounded-full bg-brand-700 font-bold" dir="ltr">{group.group}</span>
                      <span><span className="block text-xs text-white/60">{t('previewCurrent')}</span><span className="font-semibold">{t(group.now)}</span></span>
                      <span aria-hidden="true" className="inline-block text-white/50 rtl:-scale-x-100">→</span>
                      <span><span className="block text-xs text-white/60">{t('previewNext')}</span><span className="font-semibold">{t(group.next)}</span></span>
                    </div>
                  ))}
                </div>
              </div>
              <figcaption className="mt-3 text-sm text-muted">{t('previewSample')}</figcaption>
            </figure>
          </div>
        </section>

        {/* Join strip */}
        <section aria-labelledby="join-strip-title" className="border-b border-line bg-surface-muted">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-4 px-5 py-8 sm:px-8">
            <div className="min-w-56 flex-1">
              <h2 id="join-strip-title" className="text-xl font-bold text-ink">{t('joinStripTitle')}</h2>
              <p className="mt-1 text-sm text-muted">{t('joinStripHint')}</p>
            </div>
            <form method="get" action={`/${locale}/join`} className="flex flex-wrap items-end gap-3">
              <label className="block" htmlFor="landing-join-code">
                <span className="mb-1 block text-sm font-semibold text-ink">{t('sessionCodeLabel')}</span>
                <input id="landing-join-code" name="joinCode" autoComplete="off" autoCapitalize="characters" className="min-h-12 w-44 rounded-xl border border-line bg-surface px-4 text-ink focus-visible:outline-2 focus-visible:outline-brand-700" />
              </label>
              <label className="block" htmlFor="landing-student-code">
                <span className="mb-1 block text-sm font-semibold text-ink">{t('studentCodeLabel')}</span>
                <input id="landing-student-code" name="studentCode" autoComplete="off" autoCapitalize="characters" className="min-h-12 w-36 rounded-xl border border-line bg-surface px-4 text-ink focus-visible:outline-2 focus-visible:outline-brand-700" />
              </label>
              <button type="submit" className={`${primaryButton} inline-flex items-center justify-center`}>{t('joinButton')}</button>
            </form>
          </div>
        </section>

        {/* How a lesson works */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-24 border-b border-line">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <h2 id="how-title" className="text-[clamp(1.6rem,3.4vw,2.4rem)] font-extrabold leading-[1.3] text-ink">{t('howTitle')}</h2>
            <p className="mt-3 max-w-2xl text-lg text-muted">{t('howBody')}</p>

            <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map((step, index) => (
                <li
                  key={`${step.key}-${index}`}
                  className={`rounded-2xl border p-4 ${step.kind === 'round'
                    ? 'border-brand-700 bg-brand-50 dark:border-brand-300 dark:bg-white/5'
                    : 'border-line bg-surface'}`}
                >
                  <p className="flex items-center justify-between text-sm font-semibold text-muted">
                    <span dir="ltr">{step.time}</span>
                    <span aria-hidden="true" className="font-mono text-xs text-brand-700 dark:text-brand-300" dir="ltr">{String(index + 1).padStart(2, '0')}</span>
                  </p>
                  <p className="mt-2 font-bold text-ink">{t(step.key)}</p>
                  <p className="mt-1 text-sm font-semibold text-brand-800 dark:text-brand-300">{t('minutesLabel', { count: step.minutes })}</p>
                </li>
              ))}
            </ol>

            <figure className="mt-10 max-w-2xl">
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full min-w-96 text-start">
                  <thead>
                    <tr className="border-b border-line bg-surface-muted">
                      <th scope="col" className="p-3">{t('groupColumn')}</th>
                      <th scope="col" className="p-3">{t('round1')}</th>
                      <th scope="col" className="p-3">{t('round2')}</th>
                      <th scope="col" className="p-3">{t('round3')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ROTATION.map((row) => (
                      <tr key={row.group} className="border-b border-line last:border-0">
                        <th scope="row" className="p-3 font-bold" dir="ltr">{row.group}</th>
                        {row.stations.map((station) => <td key={station} className="p-3">{t(station)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <figcaption className="mt-3 font-semibold text-ink">{t('rotationCaption')}</figcaption>
            </figure>
          </div>
        </section>

        {/* Stations */}
        <section id="stations" aria-labelledby="stations-title" className="scroll-mt-24 border-b border-line bg-surface-muted">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <h2 id="stations-title" className="text-[clamp(1.6rem,3.4vw,2.4rem)] font-extrabold leading-[1.3] text-ink">{t('stationsTitle')}</h2>
            <p className="mt-3 max-w-2xl text-lg text-muted">{t('stationsBody')}</p>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                { Icon: DigitalIcon, title: t('digital'), purpose: t('stationDigitalPurpose'), teacher: t('stationDigitalTeacher'), student: t('stationDigitalStudent') },
                { Icon: MovementIcon, title: t('stationMovement'), purpose: t('stationMovementPurpose'), teacher: t('stationMovementTeacher'), student: t('stationMovementStudent') },
                { Icon: WritingIcon, title: t('stationWriting'), purpose: t('stationWritingPurpose'), teacher: t('stationWritingTeacher'), student: t('stationWritingStudent') },
              ].map((station) => (
                <article key={station.title} className="rounded-2xl border border-line bg-surface p-6">
                  <div className="text-brand-700 dark:text-brand-300"><station.Icon /></div>
                  <h3 className="mt-4 text-xl font-bold text-ink">{station.title}</h3>
                  <p className="mt-2 text-muted">{station.purpose}</p>
                  <dl className="mt-5 space-y-3">
                    <div><dt className="text-sm font-bold text-brand-800 dark:text-brand-300">{t('teacherDoes')}</dt><dd className="mt-1 text-ink">{station.teacher}</dd></div>
                    <div><dt className="text-sm font-bold text-brand-800 dark:text-brand-300">{t('studentDoes')}</dt><dd className="mt-1 text-ink">{station.student}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Measurement */}
        <section id="measurement" aria-labelledby="measurement-title" className="scroll-mt-24 border-b border-line">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <h2 id="measurement-title" className="text-[clamp(1.6rem,3.4vw,2.4rem)] font-extrabold leading-[1.3] text-ink">{t('measurementTitle')}</h2>
            <p className="mt-3 max-w-2xl text-lg text-muted">{t('measurementBody')}</p>
            <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {KPIS.map((kpi, index) => (
                <article key={kpi} className="bg-surface p-6">
                  <p aria-hidden="true" className="font-mono text-3xl font-bold text-brand-300 dark:text-brand-700" dir="ltr">{String(index + 1).padStart(2, '0')}</p>
                  <h3 className="mt-3 text-lg font-bold text-ink">{t(`${kpi}Title`)}</h3>
                  <p className="mt-2 text-muted">{t(`${kpi}Body`)}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 max-w-3xl font-semibold text-ink">{t('denominatorsNote')}</p>
            <p className="mt-4 max-w-3xl rounded-xl bg-accent-50 p-4 font-semibold text-accent-700 dark:bg-white/10 dark:text-accent-400">{t('referenceNote')}</p>
          </div>
        </section>

        {/* Roles */}
        <section id="roles" aria-labelledby="roles-title" className="scroll-mt-24 border-b border-line bg-surface-muted">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <h2 id="roles-title" className="text-[clamp(1.6rem,3.4vw,2.4rem)] font-extrabold leading-[1.3] text-ink">{t('rolesTitle')}</h2>
            <p className="mt-3 max-w-3xl text-lg text-muted">{t('rolesBody')}</p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {([
                { title: t('roleTeacher'), body: t('roleTeacherBody'), href: '/login', cta: t('loginCta') },
                { title: t('roleObserver'), body: t('roleObserverBody'), href: '/login', cta: t('loginCta') },
                { title: t('roleSupervisor'), body: t('roleSupervisorBody'), href: '/login', cta: t('loginCta') },
                { title: t('roleStudent'), body: t('roleStudentBody'), href: '/join', cta: t('studentJoin') },
              ] as const).map((role) => (
                <article key={role.title} className="flex flex-col rounded-2xl border border-line bg-surface p-6">
                  <h3 className="text-lg font-bold text-ink">{role.title}</h3>
                  <p className="mt-2 flex-1 text-muted">{role.body}</p>
                  <Link href={role.href} className="mt-5 inline-flex min-h-11 items-center font-semibold text-brand-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-700 dark:text-brand-300">{role.cta}</Link>
                </article>
              ))}
            </div>

            <h3 className="mt-14 text-2xl font-extrabold text-ink">{t('trustTitle')}</h3>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {TRUST_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                  <CheckIcon />
                  <span className="text-ink">{t(point)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Final CTA */}
        <section aria-labelledby="cta-title" className="relative overflow-hidden bg-brand-950 text-white">
          <ShieldOutline className="pointer-events-none absolute -bottom-16 -end-10 size-80 text-white opacity-10" />
          <div className="relative mx-auto max-w-6xl px-5 py-16 text-center sm:px-8 sm:py-20">
            <h2 id="cta-title" className="mx-auto max-w-2xl text-[clamp(1.7rem,3.6vw,2.6rem)] font-extrabold leading-[1.3]">{t('ctaTitle')}</h2>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-paper px-6 py-3 font-bold text-brand-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-400">{t('ctaStaff')}</Link>
              <Link href="/join" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 px-6 py-3 font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-400">{t('ctaStudent')}</Link>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}
