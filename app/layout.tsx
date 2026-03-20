import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FMEA — Failure modes for your idea',
  description:
    'Paste a business idea or plan. Get a structured FMEA: top 5 failure modes, severity, triggers, prevention.'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
