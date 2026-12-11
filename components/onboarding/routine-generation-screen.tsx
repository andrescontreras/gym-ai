'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/shared';
import type { RoutineGenerationScreenProps } from '@/types';

const stages = [
  { percent: 15, message: 'Considering your goals and schedule...' },
  { percent: 35, message: 'Considering your equipment and movement needs...' },
  { percent: 60, message: 'Working on your training structure...' },
  { percent: 85, message: 'Still working on your routine...' },
];

export function RoutineGenerationScreen({ status, onRetry, onReturn }: RoutineGenerationScreenProps) {
  if (status === 'error') {
    return (
      <main className="mx-auto w-full max-w-xl space-y-6 p-5 sm:p-8">
        <div role="alert" className="space-y-3 rounded-lg border border-border p-6">
          <h1 className="text-2xl font-semibold">Your routine could not be generated</h1>
          <p>Something went wrong. Please try again or return to review your answers.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" className="text-primary-foreground" onClick={onRetry}>Try again</Button>
          <Button type="button" variant="secondary" onClick={onReturn}>Return to review</Button>
        </div>
      </main>
    );
  }

  return <GenerationProgress key={status} retrying={status === 'retrying'} />;
}

function GenerationProgress({ retrying }: { retrying: boolean }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStage((current) => Math.min(current + 1, stages.length - 1));
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = stages[stage];

  return (
    <main className="mx-auto w-full max-w-xl p-5 sm:p-8">
      <div className="space-y-6 rounded-lg border border-border p-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">{retrying ? 'Trying again' : 'Creating your routine'}</h1>
          <p className="text-muted-foreground">
            {retrying ? 'Another attempt is in progress. Please keep this page open.' : 'Please keep this page open while we work on your routine.'}
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between gap-3 text-sm">
            <span>Illustrative progress</span>
            <span>{current.percent}%</span>
          </div>
          <progress className="w-full accent-primary" value={current.percent} max={100} aria-label="Illustrative generation progress" />
          <p className="text-sm text-muted-foreground">This animation does not measure actual completion.</p>
        </div>
        <p role="status" aria-live="polite">{current.message}</p>
      </div>
    </main>
  );
}
