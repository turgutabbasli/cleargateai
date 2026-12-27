import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'ClearGateAI: check import documents before shipping',
  description: 'Catch the error before it costs you.',
};
export const viewport: Viewport = { themeColor: '#0B1730' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
