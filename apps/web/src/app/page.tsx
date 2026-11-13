import Link from 'next/link';
import { CourseGrid } from '@/components/CourseGrid';
import { CourseCard, Paged, serverGet } from '@/lib/api';

function HeroArt() {
  return (
    // Theme variables only: violet for the brand, the accent to mint gradient for the progress
    // bar, peach for the streak badge (a reward).
    <svg className="hero-art" viewBox="0 0 320 260" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hero-progress" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--accent)' }} />
          <stop offset="1" style={{ stopColor: 'var(--mint)' }} />
        </linearGradient>
      </defs>
      <circle cx="250" cy="60" r="46" style={{ fill: 'var(--accent-soft)' }} opacity="0.35" />
      <circle cx="60" cy="200" r="34" style={{ fill: 'var(--accent-soft)' }} opacity="0.3" />
      <rect x="50" y="50" width="200" height="130" rx="16" style={{ fill: 'var(--surface)' }} />
      <rect x="50" y="50" width="200" height="26" rx="16" style={{ fill: 'var(--accent-soft)' }} />
      <circle cx="68" cy="63" r="4" style={{ fill: 'var(--accent)' }} />
      <circle cx="82" cy="63" r="4" style={{ fill: 'var(--accent-soft-text)' }} />
      <circle cx="96" cy="63" r="4" style={{ fill: 'var(--muted)' }} />
      <path d="M120 105l44 24-44 24z" style={{ fill: 'var(--accent)' }} />
      <rect x="180" y="108" width="52" height="8" rx="4" style={{ fill: 'var(--accent-soft)' }} />
      <rect x="180" y="124" width="40" height="8" rx="4" style={{ fill: 'var(--border)' }} />
      <rect x="70" y="158" width="160" height="8" rx="4" style={{ fill: 'var(--accent-soft)' }} />
      <rect x="70" y="158" width="104" height="8" rx="4" fill="url(#hero-progress)" />
      <g transform="translate(206 150)">
        <rect width="92" height="64" rx="14" style={{ fill: 'var(--reward-soft)', stroke: 'var(--reward)' }} strokeWidth="2" />
        <text x="46" y="28" textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: 'var(--reward-soft-text)' }} fontFamily="system-ui, sans-serif">STREAK</text>
        <text x="46" y="50" textAnchor="middle" fontSize="20" fontWeight="700" style={{ fill: 'var(--reward-soft-text)' }} fontFamily="system-ui, sans-serif">5 days</text>
      </g>
    </svg>
  );
}

export default async function Home() {
  const data = await serverGet<Paged<CourseCard>>('/courses?pageSize=8').catch(() => null);
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <h1 id="hero-title">Learn skills that get you hired</h1>
          <p>Short video lessons, quizzes and certificates from people who do this work every day.</p>
          <ul className="chips" aria-label="Popular topics">
            <li>Web development</li>
            <li>Data and AI</li>
            <li>Design</li>
            <li>Interview prep</li>
          </ul>
          <div className="actions">
            <Link className="btn" href="/courses">Browse courses</Link>
            <Link className="btn secondary" href="/register">Start free</Link>
          </div>
        </div>
        <HeroArt />
      </section>
      <div className="stats">
        <div className="stat"><strong>Free to start</strong>Many courses cost nothing</div>
        <div className="stat"><strong>Go at your pace</strong>Pick up where you left off</div>
        <div className="stat reward"><strong>Get certified</strong>Share proof of what you learned</div>
      </div>
      <h2>Popular courses</h2>
      {data ? <CourseGrid courses={data.items} /> : <p className="error" role="alert">Could not reach the API. Is it running on port 4000?</p>}
    </>
  );
}
