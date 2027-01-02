import type { Metadata } from 'next';
import { ChallengeView } from '@/components/challenge/ChallengeView';

export const metadata: Metadata = {
  title: '365 Challenge',
  description:
    'Save ৳1–৳365 in any order, as often as you like. Strike off each number, withdraw if you spend it, and reach ৳66,795.',
};

export default function ChallengePage() {
  return <ChallengeView />;
}
