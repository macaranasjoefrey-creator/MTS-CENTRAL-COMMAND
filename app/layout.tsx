import type { Metadata } from 'next';
import { Manrope, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-display',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'MTS Agent — Central Command',
  description:
    'Centralized Windows automation, secure device enrollment, policy-gated remediation, and intelligent diagnostics console for the MTS Agent ecosystem.',
  openGraph: {
    title: 'MTS Agent — Central Command',
    description:
      'Centralized Windows automation, secure device enrollment, policy-gated remediation, and intelligent diagnostics console for the MTS Agent ecosystem.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MTS Agent — Central Command',
    description:
      'Centralized Windows automation, secure device enrollment, policy-gated remediation, and intelligent diagnostics console for the MTS Agent ecosystem.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans antialiased selection:bg-blue-600/15 selection:text-blue-900"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
