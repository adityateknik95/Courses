'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GateCard } from '@/components/GateCard';
import { PageHeader } from '@/components/PageHeader';
import { Skeleton } from '@/components/Skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { CourseDetail, formatPrice, withNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type Step = 'details' | 'curriculum' | 'review';
const STEPS: { key: Step; label: string }[] = [
  { key: 'details', label: 'Details' },
  { key: 'curriculum', label: 'Curriculum' },
  { key: 'review', label: 'Review' },
];
const LEVELS = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
];

interface Category {
  id: string;
  name: string;
  slug: string;
}

type Api = ReturnType<typeof useAuth>['api'];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function EditCoursePage() {
  const { id } = useParams<{ id: string }>();
  const { user, ready, api } = useAuth();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('details');
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  // GET /courses/:slug returns drafts to their owner; the instructor list maps id to slug.
  const load = useCallback(async () => {
    const mine = await api<{ id: string; slug: string }[]>('/instructor/courses');
    const match = mine.find((c) => c.id === id);
    if (!match) return setState('not-found');
    setCourse(await api<CourseDetail>(`/courses/${match.slug}`));
    setState('ready');
  }, [api, id]);

  useEffect(() => {
    if (!user || user.role === 'LEARNER') return;
    load().catch((e) => {
      setError(e.message);
      setState('error');
    });
    api<Category[]>('/categories').then(setCategories).catch(() => {});
  }, [user, load, api]);

  useEffect(() => {
    if (moveFocus.current) {
      stepHeading.current?.focus();
      moveFocus.current = false;
    }
  }, [step]);

  const go = (s: Step) => {
    moveFocus.current = true;
    setStep(s);
  };

  if (!ready || (state === 'loading' && user && user.role !== 'LEARNER')) {
    return (
      <div className="container page">
        <Skeleton label="Loading course" lines={4} />
      </div>
    );
  }
  if (!user) {
    return (
      <GateCard
        title="Sign in to edit this course"
        actions={<Link className="btn" href={withNext('/login', `/instructor/${id}`)}>Sign in</Link>}
      />
    );
  }
  if (user.role === 'LEARNER') {
    return <GateCard title="Instructor accounts only" />;
  }
  if (state === 'not-found' || state === 'error' || !course) {
    return (
      <GateCard
        alert={state === 'error'}
        title={state === 'error' ? 'Something went wrong' : 'Course not found'}
        actions={<Link className="btn" href="/instructor">Back to your courses</Link>}
      >
        <p>{state === 'error' ? error : 'This course does not exist or is not yours.'}</p>
      </GateCard>
    );
  }

  const index = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="container page">
      <PageHeader
        breadcrumb={[{ label: 'Your courses', href: '/instructor' }, { label: 'Edit course' }]}
        title={course.title}
        titleAside={<StatusBadge status={course.status} />}
      />

      <nav aria-label="Course setup">
        <ol className="stepper">
          {STEPS.map((s, i) => (
            <li key={s.key} data-state={i < index ? 'complete' : i === index ? 'current' : 'upcoming'}>
              <button
                type="button"
                aria-current={s.key === step ? 'step' : undefined}
                onClick={() => go(s.key)}
              >
                <span className="step-number" aria-hidden="true">{i + 1}</span>
                <span className="step-label">{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className="card editor-step" aria-labelledby="step-title">
        <h2 id="step-title" ref={stepHeading} tabIndex={-1} className="step-title">
          Step {index + 1} of {STEPS.length}: {STEPS[index].label}
        </h2>
        {step === 'details' && <DetailsStep course={course} categories={categories} api={api} onSaved={load} />}
        {step === 'curriculum' && <CurriculumStep course={course} api={api} onChanged={load} />}
        {step === 'review' && <ReviewStep course={course} api={api} onChanged={load} onEdit={go} />}
      </section>

      <div className="actions step-nav">
        {index > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => go(STEPS[index - 1].key)}>
            Back
          </button>
        )}
        {index < STEPS.length - 1 && (
          <button type="button" className="btn" onClick={() => go(STEPS[index + 1].key)}>
            Continue to {STEPS[index + 1].label.toLowerCase()}
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- Step 1: details ---------- */

function DetailsStep(props: {
  course: CourseDetail;
  categories: Category[];
  api: Api;
  onSaved: () => Promise<void>;
}) {
  const { course, categories } = props;
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState<string | null>(null);
  const currentCategoryId = categories.find((c) => c.slug === course.category?.slug)?.id ?? '';

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setSaved('');
    setError(null);
    try {
      const categoryId = String(f.get('categoryId') || '');
      await props.api(`/courses/${course.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: String(f.get('title')),
          description: String(f.get('description') ?? ''),
          pricePaise: Math.round(Number(f.get('price') || 0) * 100),
          level: String(f.get('level')),
          ...(categoryId ? { categoryId } : {}),
        }),
      });
      await props.onSaved();
      setSaved('Details saved');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    // key: re-mount with fresh defaults when categories arrive
    <form key={categories.length} className="stack wide" onSubmit={save}>
      <label className="field">
        Course title
        <input name="title" defaultValue={course.title} minLength={3} maxLength={150} required />
      </label>
      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          name="description"
          rows={6}
          defaultValue={course.description}
          aria-describedby="desc-hint"
        />
        <span id="desc-hint" className="hint">What will learners be able to do after this course?</span>
      </div>
      <div className="field">
        <label htmlFor="price">Price in rupees</label>
        <input
          id="price"
          name="price"
          type="number"
          min={0}
          step={1}
          defaultValue={course.pricePaise / 100}
          aria-describedby="price-hint"
        />
        <span id="price-hint" className="hint">Enter 0 for a free course.</span>
      </div>
      <label className="field">
        Level
        <select name="level" defaultValue={course.level}>
          {LEVELS.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </label>
      {categories.length > 0 && (
        <label className="field">
          Category
          <select name="categoryId" defaultValue={currentCategoryId}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      )}
      <div className="actions">
        <button className="btn" disabled={busy}>Save details</button>
      </div>
      <p role="status" className="done">{saved}</p>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}

/* ---------- Step 2: curriculum ---------- */

function CurriculumStep(props: { course: CourseDetail; api: Api; onChanged: () => Promise<void> }) {
  const { course } = props;
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addSection = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const title = String(new FormData(form).get('title'));
    setBusy(true);
    setError(null);
    try {
      await props.api(`/courses/${course.id}/sections`, { method: 'POST', body: JSON.stringify({ title }) });
      await props.onChanged();
      form.reset();
      setStatus(`Section ${title} added`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack wide">
      {course.sections.length === 0 && (
        <p className="muted">Start by adding a section, then add lessons to it.</p>
      )}
      {course.sections.map((s, si) => (
        <div key={s.id} className="curriculum-section">
          <h3>
            Section {si + 1}: {s.title}
          </h3>
          {s.lessons.length === 0 ? (
            <p className="muted">No lessons yet.</p>
          ) : (
            <ol className="curriculum-lessons">
              {s.lessons.map((l) => (
                <li key={l.id}>
                  <span>{l.title}</span>
                  <span className="muted">
                    {l.type === 'VIDEO' ? 'Video' : l.type === 'ARTICLE' ? 'Article' : 'Quiz'}
                    {l.isPreview && ', free preview'}
                    {l.type === 'VIDEO' && l.videoStatus !== 'READY' && ', no video yet'}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <AddLessonForm
            sectionId={s.id}
            sectionTitle={s.title}
            api={props.api}
            onAdded={async (title) => {
              await props.onChanged();
              setStatus(`Lesson ${title} added`);
            }}
          />
        </div>
      ))}

      <form className="stack add-section" onSubmit={addSection}>
        <h3>Add a section</h3>
        <label className="field">
          Section title
          <input name="title" maxLength={150} required />
        </label>
        <div className="actions">
          <button className="btn" disabled={busy}>Add section</button>
        </div>
      </form>
      <p role="status" className="done">{status}</p>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}

function AddLessonForm(props: {
  sectionId: string;
  sectionTitle: string;
  api: Api;
  onAdded: (title: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'VIDEO' | 'ARTICLE'>('VIDEO');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Focus the title when the form opens, and return focus to the button when it closes.
  useEffect(() => {
    if (open) titleRef.current?.focus();
    else if (wasOpen.current) toggleRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const title = String(f.get('title'));
    setBusy(true);
    setError(null);
    try {
      await props.api(`/sections/${props.sectionId}/lessons`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          type,
          isPreview: f.get('isPreview') === 'on',
          ...(type === 'ARTICLE' ? { body: String(f.get('body') ?? '') } : {}),
        }),
      });
      form.reset();
      setType('VIDEO');
      setOpen(false);
      await props.onAdded(title);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button ref={toggleRef} type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        Add lesson<span className="sr-only"> to {props.sectionTitle}</span>
      </button>
    );
  }

  return (
    <form className="stack add-lesson" onSubmit={submit} aria-label={`Add lesson to ${props.sectionTitle}`}>
      <label className="field">
        Lesson title
        <input ref={titleRef} name="title" maxLength={150} required />
      </label>
      <label className="field">
        Lesson type
        <select name="type" value={type} onChange={(e) => setType(e.target.value as 'VIDEO' | 'ARTICLE')}>
          <option value="VIDEO">Video</option>
          <option value="ARTICLE">Article</option>
        </select>
      </label>
      {type === 'VIDEO' ? (
        <div className="placeholder" role="note">
          <strong>Video upload coming soon</strong>
          <p>Uploading videos is not part of this version. Save the lesson now and add its video later.</p>
        </div>
      ) : (
        <label className="field">
          Article text
          <textarea name="body" rows={6} />
        </label>
      )}
      <label className="check">
        <input name="isPreview" type="checkbox" /> Free preview (watchable before enrolling)
      </label>
      <div className="actions">
        <button className="btn" disabled={busy}>Save lesson</button>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}

/* ---------- Step 3: review ---------- */

function ReviewStep(props: {
  course: CourseDetail;
  api: Api;
  onChanged: () => Promise<void>;
  onEdit: (s: Step) => void;
}) {
  const { course } = props;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lessonCount = course.sections.reduce((n, s) => n + s.lessons.length, 0);

  const checks = [
    { ok: course.title.trim().length >= 3, text: 'Course title', step: 'details' as Step },
    { ok: course.description.trim().length > 0, text: 'Description', step: 'details' as Step },
    { ok: course.sections.length > 0, text: 'At least one section', step: 'curriculum' as Step },
    { ok: lessonCount > 0, text: 'At least one lesson', step: 'curriculum' as Step },
  ];
  const canSubmit = checks.every((c) => c.ok) && (course.status === 'DRAFT' || course.status === 'REJECTED');

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await props.api(`/courses/${course.id}/submit`, { method: 'POST' });
      await props.onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack wide">
      <dl className="summary">
        <dt>Price</dt>
        <dd>{formatPrice(course.pricePaise, course.currency)}</dd>
        <dt>Level</dt>
        <dd>{LEVELS.find((l) => l.value === course.level)?.label}</dd>
        <dt>Curriculum</dt>
        <dd>
          {plural(course.sections.length, 'section')}, {plural(lessonCount, 'lesson')}
        </dd>
      </dl>

      <h3>Before you submit</h3>
      <ul className="checklist">
        {checks.map((c) => (
          <li key={c.text}>
            <span className={c.ok ? 'done' : 'error'} aria-hidden="true">{c.ok ? '✓' : '✗'}</span>
            <span>
              {c.text}
              <span className="sr-only">{c.ok ? ', done' : ', missing'}</span>
            </span>
            {!c.ok && (
              <button type="button" className="btn btn-secondary" onClick={() => props.onEdit(c.step)}>
                Fix<span className="sr-only"> {c.text.toLowerCase()}</span>
              </button>
            )}
          </li>
        ))}
      </ul>

      <p role="status">
        {course.status === 'IN_REVIEW' && 'Your course is waiting for review. An admin will check it before it goes live.'}
        {course.status === 'PUBLISHED' && 'Your course is live.'}
      </p>
      <div className="actions">
        {(course.status === 'DRAFT' || course.status === 'REJECTED') && (
          <button type="button" className="btn" disabled={!canSubmit || busy} onClick={submit}>
            Submit for review
          </button>
        )}
        {course.status === 'PUBLISHED' && (
          <Link className="btn btn-secondary" href={`/courses/${course.slug}`}>View course page</Link>
        )}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}
