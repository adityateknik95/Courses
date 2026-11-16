import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AuthProvider } from '@/lib/auth';
import { AppFooter } from '@/components/AppFooter';
import { AppHeader } from '@/components/AppHeader';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  title: { default: 'Courses', template: '%s · Courses' },
  description: 'Learn from expert instructors.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <AuthProvider>
          <a className="skip-link" href="#main">Skip to content</a>
          <AppHeader />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <AppFooter />
        </AuthProvider>
      </body>
    </html>
  );
}
