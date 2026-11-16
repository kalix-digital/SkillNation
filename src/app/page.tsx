const categories = [
  {
    name: 'UI/UX Design',
    blurb: 'Interfaces, design systems and product thinking.',
    gradient: 'bg-category-design',
  },
  {
    name: 'Web Development',
    blurb: 'Front-end, back-end and everything that ships.',
    gradient: 'bg-category-code',
  },
  {
    name: 'Digital Marketing',
    blurb: 'Reach, funnels and measurable growth.',
    gradient: 'bg-category-growth',
  },
  {
    name: 'Practical Learning',
    blurb: 'Hands-on projects with real feedback.',
    gradient: 'bg-category-practical',
  },
];

const stats = [
  { value: '4', label: 'Flagship courses at launch' },
  { value: '75%', label: 'Of every sale goes to the instructor' },
  { value: '7 days', label: 'Settlement to withdrawable earnings' },
];

export default function HomePage() {
  return (
    <main className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-surface-glow" aria-hidden />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-8">
        <span className="text-lg font-semibold tracking-tight">
          Skill<span className="text-ember-from">Nation</span>
        </span>
        <nav aria-label="Primary" className="hidden items-center gap-8 text-sm text-ink-secondary sm:flex">
          <a className="transition-colors hover:text-ink-primary" href="#courses">
            Courses
          </a>
          <a className="transition-colors hover:text-ink-primary" href="#instructors">
            Teach
          </a>
          <a className="transition-colors hover:text-ink-primary" href="#how">
            How it works
          </a>
          <a className="btn-primary !px-5 !py-2.5" href="#start">
            Start learning
          </a>
        </nav>
      </header>

      <section className="relative mx-auto max-w-4xl px-6 pb-16 pt-14 text-center sm:pt-24">
        <p className="mb-5 inline-flex items-center rounded-full border border-surface-line bg-surface-raised px-4 py-1.5 text-xs text-ink-secondary">
          Learn. Create. Teach. Earn.
        </p>
        <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
          Build skills that
          <span className="block bg-ember-gradient bg-clip-text text-transparent">actually get used.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          Structured courses, taught by practitioners, with feedback on real work. Learn a craft, prove it with a
          project, and keep building after the certificate.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a className="btn-primary w-full sm:w-auto" href="#start">
            Browse courses
          </a>
          <a className="btn-ghost w-full sm:w-auto" href="#instructors">
            Teach on SkillNation
          </a>
        </div>
      </section>

      <section id="courses" className="relative mx-auto max-w-6xl px-6 py-10">
        <h2 className="sr-only">Course categories</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <article
              key={category.name}
              className={`${category.gradient} flex min-h-[190px] flex-col justify-end rounded-card p-5 transition-transform duration-200 hover:-translate-y-1`}
            >
              <h3 className="text-lg font-semibold text-white">{category.name}</h3>
              <p className="mt-1 text-sm leading-snug text-white/80">{category.blurb}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how" className="relative mx-auto max-w-6xl px-6 py-10">
        <div className="card grid gap-6 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label}>
              <p className="text-3xl font-semibold tracking-tight text-ink-primary">{stat.value}</p>
              <p className="mt-1 text-sm text-ink-secondary">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="instructors" className="relative mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Your course. Your <span className="text-violet-accent">earnings.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-ink-secondary">
          Publish a course, keep 75% of every sale, and withdraw once your earnings settle. You own what you teach.
        </p>
        <a className="btn-primary mt-8" href="#start">
          Apply to teach
        </a>
      </section>

      <footer className="relative mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 border-t border-surface-line px-6 py-8 text-sm text-ink-muted sm:flex-row sm:items-center">
        <span>© 2026 SkillNation · Kalix Digital Solutions</span>
        <span id="start">Enrolment opens with the first release.</span>
      </footer>
    </main>
  );
}
