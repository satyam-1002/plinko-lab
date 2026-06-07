import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verify Round — Plinko Lab',
};

export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
