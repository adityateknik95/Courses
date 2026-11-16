import Link from 'next/link';
import { ContinueLearning } from '@/components/ContinueLearning';
import { CourseGrid } from '@/components/CourseGrid';
import { Icon, IconName } from '@/components/Icon';
import { Section } from '@/components/Section';
import { CourseCard, Paged, serverGet } from '@/lib/api';

const TOPICS = [
  { label: 'TypeScript', query: 'typescript' },
  { label: 'Backend', query: 'nestjs' },
  { label: 'Web development', query: 'web' },
  { label: 'Interview prep', query: 'interview' },
];

const VALUES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'tag', title: 'Free to start', text: 'Many courses cost nothing, and every course has a free preview.' },
  { icon: 'clock', title: 'Learn at your pace', text: 'Short lessons that save your place, so you can pick up where you left off.' },
  { icon: 'certificate', title: 'Earn a certificate', text: 'Finish a course and get a certificate you can share with a link.' },
];

/** Flat illustration of a lesson player. Fills come from theme classes, so it follows dark mode. */
function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 360 260" aria-hidden="true" focusable="false">
      <rect className="art-panel" x="20" y="20" width="300" height="200" rx="12" />
      <rect className="art-bar" x="21" y="21" width="298" height="34" rx="11" />
      <circle className="art-muted" cx="42" cy="38" r="5" />
      <circle className="art-muted" cx="58" cy="38" r="5" />
      <circle className="art-muted" cx="74" cy="38" r="5" />
      <rect className="art-soft" x="40" y="72" width="170" height="100" rx="8" />
      <circle className="art-brand" cx="125" cy="122" r="22" />
      <path className="art-on-brand" d="M118 111l18 11-18 11z" />
      <rect className="art-muted" x="226" y="76" width="74" height="8" rx="4" />
      <rect className="art-muted" x="226" y="94" width="56" height="8" rx="4" />
      <rect className="art-muted" x="226" y="112" width="64" height="8" rx="4" />
      <rect className="art-soft" x="40" y="190" width="260" height="8" rx="4" />
      <rect className="art-brand" x="40" y="190" width="170" height="8" rx="4" />
      <rect className="art-cert" x="250" y="160" width="86" height="76" rx="10" />
      <path className="art-cert-mark" d="M278 198l10 10 20-22" />
    </svg>
  );
}

export default async function Home() {
  const data = await serverGet<Paged<CourseCard>>('/courses?pageSize=8').catch(() => null);
  return (
    <>
      <section className="hero-band" aria-labelledby="hero-title">
        <div className="container hero">
          <div className="hero-copy">
            <h1 id="hero-title" className="display">Learn skills that get you hired</h1>
            <p className="hero-lead">
              Short video lessons, quizzes and certificates from people who do this work every day.
            </p>
            <div className="actions">
              <Link className="btn btn-lg" href="/courses">Explore courses</Link>
              <Link className="btn btn-secondary btn-lg" href="/register">Join for free</Link>
            </div>
            <ul className="chips" aria-label="Popular topics">
              {TOPICS.map((t) => (
                <li key={t.label}>
                  <Link className="chip" href={`/courses?query=${encodeURIComponent(t.query)}`}>{t.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <HeroArt />
        </div>
      </section>

      <div className="container page">
        <section className="section" aria-label="Why learn here">
          <ul className="value-props">
            {VALUES.map((v) => (
              <li key={v.title} className="value-prop">
                <Icon name={v.icon} />
                <div>
                  <h2>{v.title}</h2>
                  <p>{v.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <ContinueLearning />

        <Section id="popular" title="Popular courses" viewAll={{ href: '/courses', label: 'View all courses' }}>
          {data ? (
            <CourseGrid courses={data.items} />
          ) : (
            <p className="error" role="alert">Could not reach the API. Is it running on port 4000?</p>
          )}
        </Section>
      </div>
    </>
  );
}
