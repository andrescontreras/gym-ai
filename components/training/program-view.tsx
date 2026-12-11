'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { WorkoutPlan } from '@/types';

function dateForOffset(startDate: string, offset: number): string {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function ProgramView({ plan }: { plan: WorkoutPlan }) {
  const t = useTranslations('program');
  const locale = useLocale();
  const [weekIndex, setWeekIndex] = useState(0);
  const [selectedDate, setSelectedDate] = useState(plan.microcycles[0].sessions[0].date);
  const week = plan.microcycles[weekIndex];
  const sessions = week.sessions.filter((session) => session.date === selectedDate);
  const summary = plan.aiRationale.split(/(?<=[.!?])\s|\n/)[0];
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  function selectWeek(index: number) {
    setWeekIndex(index);
    setSelectedDate(plan.microcycles[index].sessions[0].date);
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 p-5 sm:p-8">
      <Link href="/routines" className="text-sm underline">{t('backToPlans')}</Link>
      <header className="space-y-3">
        <p className="text-sm font-medium">{t('savedLabel')}</p>
        <h1 className="text-3xl font-semibold">{plan.name}</h1>
        <p className="text-muted-foreground">{t('duration', { count: plan.durationWeeks })}</p>
        <p className="rounded-lg border border-border bg-muted p-4 text-sm">{t('safetyNotice')}</p>
        <p>{summary}</p>
        <details className="rounded-lg border border-border p-4">
          <summary className="cursor-pointer font-semibold">{t('whyPlan')}</summary>
          <p className="mt-3 whitespace-pre-wrap">{plan.aiRationale}</p>
          <p className="mt-3 text-sm text-muted-foreground">{t('storedRationale')}</p>
        </details>
      </header>

      <section className="space-y-4" aria-labelledby="week-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="week-heading" className="text-xl font-semibold">{t('weekTitle', { number: week.weekNumber })}</h2>
            <p className="text-sm text-muted-foreground">{t(`focus.${week.focus}`)}</p>
          </div>
          <label className="text-sm font-medium">
            {t('selectWeek')}
            <select className="ml-2 rounded-md border border-input bg-background p-2" value={weekIndex} onChange={(event) => selectWeek(Number(event.target.value))}>
              {plan.microcycles.map((item, index) => (
                <option key={item.weekNumber} value={index}>{t('weekTitle', { number: item.weekNumber })}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-sm">{week.rationale}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" aria-label={t('selectDay')}>
          {Array.from({ length: 7 }, (_, index) => {
            const date = dateForOffset(week.startDate, index);
            const daySessions = week.sessions.filter((session) => session.date === date);
            const selected = date === selectedDate;
            return (
              <button
                key={date}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedDate(date)}
                className={`min-h-20 rounded-lg border p-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted'}`}
              >
                <span className="block font-semibold">{dateFormatter.format(new Date(`${date}T00:00:00Z`))}</span>
                <span className="mt-1 block">{daySessions.length ? daySessions.map((session) => session.name).join(', ') : t('restDay')}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="session-heading">
        <h2 id="session-heading" className="text-xl font-semibold">{t('sessionDetail')}</h2>
        {sessions.length === 0 ? <p>{t('noSession')}</p> : sessions.map((session, sessionIndex) => (
          <article key={`${session.date}-${sessionIndex}`} className="space-y-4 rounded-lg border border-border p-5">
            <h3 className="text-lg font-semibold">{session.name}</h3>
            <p>{session.rationale}</p>
            <p className="text-sm text-muted-foreground">{t('catalogUnavailable')}</p>
            <ol className="space-y-3">
              {session.exercises.map((exercise, index) => (
                <li key={`${exercise.exerciseId}-${index}`} className="space-y-2 rounded-md bg-muted p-4">
                  <p className="font-medium">{t('exerciseNumber', { number: index + 1 })}</p>
                  <p className="break-all text-sm">{t('exerciseId', { id: exercise.exerciseId })}</p>
                  <p>{t('prescription', { sets: exercise.sets, reps: exercise.reps, rir: exercise.rir, rest: exercise.restSeconds })}</p>
                  <p>{exercise.weight === null ? t('unknownWeight') : t('weight', { weight: exercise.weight })}</p>
                  <p className="text-sm">{exercise.rationale}</p>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </section>
      <section className="space-y-2 rounded-lg border border-border p-5" aria-labelledby="volume-heading">
        <h2 id="volume-heading" className="text-xl font-semibold">{t('volumeTitle')}</h2>
        <p className="text-muted-foreground">{t('volumeUnavailable')}</p>
      </section>
    </main>
  );
}
