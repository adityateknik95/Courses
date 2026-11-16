'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { PreviewButton } from './PreviewButton';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open(): void };
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Razorpay Checkout'));
    document.body.appendChild(s);
  });
}

interface OrderResponse {
  orderId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
}

export function EnrollButton(props: {
  courseId: string;
  slug: string;
  pricePaise: number;
  title: string;
  previewLessonId?: string;
}) {
  const { user, ready, api } = useAuth();
  const router = useRouter();
  const [enrolled, setEnrolled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState('');

  // The course page is cached/public, so check enrollment on the client.
  useEffect(() => {
    if (!user) return;
    api<{ enrolled: boolean }>(`/courses/${props.slug}`).then((c) => setEnrolled(c.enrolled)).catch(() => {});
  }, [user, api, props.slug]);

  if (!ready) return null;
  if (enrolled) {
    return (
      <button className="btn btn-lg btn-block" onClick={() => router.push(`/learn/${props.slug}`)}>
        Go to course
      </button>
    );
  }

  const start = async () => {
    if (!user) return router.push(`/login?next=/courses/${props.slug}`);
    setBusy(true);
    setStatus(null);
    setError(null);
    try {
      if (props.pricePaise === 0) {
        await api(`/courses/${props.courseId}/enroll`, { method: 'POST' });
        router.push(`/learn/${props.slug}`);
        return;
      }
      const order = await api<OrderResponse>('/orders', {
        method: 'POST',
        body: JSON.stringify({ courseIds: [props.courseId], couponCode: coupon || undefined }),
      });
      await loadCheckout();
      new window.Razorpay!({
        key: order.keyId,
        order_id: order.razorpayOrderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'Courses',
        description: props.title,
        prefill: { name: user.name, email: user.email },
        // Payment success here is only a hint; enrollment comes from the webhook. Poll for it.
        handler: () => waitForPaid(order.orderId),
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const waitForPaid = async (orderId: string) => {
    setStatus('Confirming payment');
    for (let i = 0; i < 20; i++) {
      const o = await api<{ status: string }>(`/orders/${orderId}`);
      if (o.status === 'PAID') return router.push(`/learn/${props.slug}`);
      if (o.status === 'FAILED') break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    setStatus('Payment is still processing. It will appear in My learning shortly.');
    setBusy(false);
  };

  return (
    <div className="stack">
      {props.pricePaise > 0 && (
        <label className="field">
          Coupon code (optional)
          <input value={coupon} onChange={(e) => setCoupon(e.target.value)} autoComplete="off" />
        </label>
      )}
      <div className="actions">
        <button className="btn btn-lg" disabled={busy} onClick={start}>
          {props.pricePaise === 0 ? 'Enroll for free' : 'Buy now'}
        </button>
        {props.previewLessonId && <PreviewButton lessonId={props.previewLessonId} slug={props.slug} />}
      </div>
      <p role="status" className="muted">{status}</p>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}
