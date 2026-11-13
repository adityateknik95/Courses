import type { Metadata } from 'next';
import { AuthProvider } from '@/lib/auth';
import { Sidebar } from '@/components/Sidebar';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Courses', template: '%s · Courses' },
  description: 'Learn from expert instructors.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <a className="skip-link" href="#main">Skip to content</a>
          <div className="shell">
            <Sidebar />
            <main id="main" className="container" tabIndex={-1}>
              {children}
            </main>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
