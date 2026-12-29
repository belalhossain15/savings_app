import type { Metadata } from 'next';
import { ChallengeView } from '@/components/challenge/ChallengeView';

export const metadata: Metadata = {
  title: '365 Challenge',
  description:
    'Save ৳1–৳365 in any order, one amount per calendar day. Strike off each number and reach ৳66,795 in 365 days.',
};

export default function ChallengePage() {
  return <ChallengeView />;
}
