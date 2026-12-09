'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuthContext } from '@/contexts/AuthContext';
import { Button, Input } from '@/components/shared';
import { EQUIPMENT_TYPES, INJURY_ZONES } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import { updateOnboarding } from '@/lib/supabase/onboarding';
import { resolveSplit } from '@/lib/training/safety-validators';
import { OnboardingDraftSchema, OnboardingSchema, OnboardingWorkingCopySchema } from '@/lib/validation/onboarding';
import type { Injury, InjuryZone, KnownLift, OnboardingDraft, UserProfile } from '@/types';

const titles = ['Goal', 'Experience', 'Biometrics', 'Injuries', 'Availability', 'Equipment', 'Preferred split', 'Known lifts', 'Review'];
const fields = ['goal', 'experienceLevel', 'biometrics', 'injuries', 'availability', 'equipment', 'preferredSplit', 'knownLifts'] as const;
const labels = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const numberInput = { setValueAs: (value: string) => value === '' ? undefined : Number(value) };
const zonePositions: Record<InjuryZone, { left: string; top: string }> = {
  neck: { left: '50%', top: '15%' },
  shoulder: { left: '30%', top: '25%' },
  elbow: { left: '23%', top: '34%' },
  wrist: { left: '18%', top: '43%' },
  lower_back: { left: '50%', top: '45%' },
  hip: { left: '39%', top: '55%' },
  knee: { left: '39%', top: '72%' },
  ankle: { left: '39%', top: '91%' },
};

function firstIncomplete(draft: OnboardingDraft) {
  const index = fields.findIndex((field) => field === 'knownLifts'
    ? draft.knownLifts === undefined
    : !OnboardingSchema.shape[field].safeParse(draft[field]).success);
  return index < 0 ? 8 : index;
}

function completeSnapshot(draft: OnboardingDraft) {
  const { workingCopy: _workingCopy, ...snapshot } = draft;
  return OnboardingSchema.safeParse(snapshot);
}

export function OnboardingWizard() {
  const { user, profile, loading } = useAuthContext();
  if (loading) return <main className="p-8" role="status">Loading your profile...</main>;
  if (!user || !profile) return <main className="space-y-4 p-8" role="alert"><p>Your profile could not be loaded. Please sign in again or retry.</p><a className="underline" href="/onboarding">Retry</a> <a className="underline" href="/login">Sign in</a></main>;
  const parsed = OnboardingDraftSchema.safeParse(profile.onboarding ?? { version: 2 });
  if (!parsed.success) return <main className="p-8" role="alert">Your saved onboarding data could not be read. Contact support before changing it.</main>;
  return <WizardProvider profile={profile} initial={parsed.data} />;
}

function WizardProvider({ profile, initial }: { profile: UserProfile; initial: OnboardingDraft }) {
  const initialValues = initial.workingCopy?.values ?? initial;
  const methods = useForm<OnboardingDraft>({
    resolver: zodResolver(OnboardingDraftSchema),
    defaultValues: {
      ...initialValues,
      biometrics: initialValues.biometrics ?? { units: 'kg' },
      injuries: initialValues.injuries ?? [],
      equipment: initialValues.equipment ?? { items: [] },
      knownLifts: initialValues.knownLifts ?? {},
    },
  });
  const watched = useWatch({ control: methods.control });
  const [saved, setSaved] = useState(initial);
  const [step, setStep] = useState(() => initial.workingCopy?.step ?? firstIncomplete(initial));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(Boolean(initial.reviewConfirmedAt));
  const [unconfirmedZones, setUnconfirmedZones] = useState<InjuryZone[]>(initial.workingCopy?.unconfirmedZones ?? []);
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const savedRef = useRef(initial);
  const updatedAtRef = useRef(profile.updatedAt);
  const queue = useRef(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsaved = useRef(false);
  const revision = useRef(0);
  const previous = useRef<string | null>(null);

  const save = useCallback(async (build: (current: OnboardingDraft) => OnboardingDraft, blocking: boolean, draftRevision: number) => {
    if (blocking) setSaving(true);
    const request = queue.current.then(async () => {
      try {
        const next = build(savedRef.current);
        const updatedProfile = await updateOnboarding(createClient(), profile.id, next, updatedAtRef.current);
        updatedAtRef.current = updatedProfile.updatedAt;
        savedRef.current = next;
        setSaved(next);
        setConfirmed(Boolean(next.reviewConfirmedAt));
        if (revision.current === draftRevision) unsaved.current = false;
        setError('');
        return true;
      } catch (cause) {
        console.error('Unable to save onboarding:', cause);
        setError('Your answers could not be saved. Check your connection, or reload if your profile changed elsewhere.');
        return false;
      }
    });
    queue.current = request;
    const ok = await request;
    if (blocking) setSaving(false);
    return ok;
  }, [profile.id]);

  const workingCopy = useCallback((targetStep: number) => {
    const values = methods.getValues();
    return OnboardingWorkingCopySchema.parse({
      step: targetStep,
      values: {
        version: 2,
        goal: values.goal || undefined,
        experienceLevel: values.experienceLevel || undefined,
        biometrics: values.biometrics,
        injuries: values.injuries,
        availability: values.availability,
        equipment: values.equipment && {
          ...values.equipment,
          preset: values.equipment.preset || undefined,
        },
        preferredSplit: values.preferredSplit || undefined,
        knownLifts: values.knownLifts,
      },
      unconfirmedZones,
    });
  }, [methods, unconfirmedZones]);

  const fingerprint = JSON.stringify({
    goal: watched.goal, experienceLevel: watched.experienceLevel, biometrics: watched.biometrics,
    injuries: watched.injuries, availability: watched.availability, equipment: watched.equipment,
    preferredSplit: watched.preferredSplit, knownLifts: watched.knownLifts, unconfirmedZones,
  });

  useEffect(() => {
    if (previous.current === null) {
      previous.current = fingerprint;
      return;
    }
    if (previous.current === fingerprint) return;
    previous.current = fingerprint;
    if (step === 8) return;
    unsaved.current = true;
    const draftRevision = ++revision.current;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      timer.current = null;
      setDraftStatus('saving');
      const ok = await save((current) => ({ ...current, reviewConfirmedAt: undefined, workingCopy: workingCopy(step) }), false, draftRevision);
      setDraftStatus(ok ? 'idle' : 'error');
    }, 500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [fingerprint, save, step, workingCopy]);

  useEffect(() => {
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (unsaved.current) event.preventDefault();
    }
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, []);

  async function saveWorkingCopy(targetStep: number) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const draftRevision = revision.current;
    const ok = await save((current) => ({ ...current, reviewConfirmedAt: undefined, workingCopy: workingCopy(targetStep) }), true, draftRevision);
    setDraftStatus(ok ? 'idle' : 'error');
    return ok;
  }

  async function nextStep() {
    const field = fields[step];
    if (!field) return;
    const value = methods.getValues(field);
    const valid = await methods.trigger(field);
    const result = OnboardingSchema.shape[field].safeParse(value);
    if (!valid || !result.success || (field === 'injuries' && unconfirmedZones.length > 0)) {
      setError([
        'Choose a goal.',
        'Choose your experience level.',
        'Enter a positive age, height and bodyweight, and select your units.',
        'Check the severity and notes for each injury area.',
        'Choose your training days and session duration.',
        'Select an equipment preset or at least one item.',
        'Choose a preferred split.',
        'Enter a positive weight and whole-number rep count for each selected lift.',
      ][step]);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const draftRevision = revision.current;
    const ok = await save((current) => {
      const next = { ...current, [field]: result.data, reviewConfirmedAt: undefined, workingCopy: workingCopy(step + 1) };
      if (field === 'availability' || field === 'preferredSplit') next.splitConflictAcknowledged = false;
      return next;
    }, true, draftRevision);
    if (ok) { setDraftStatus('idle'); setStep(step + 1); }
  }

  async function confirm() {
    const result = completeSnapshot(saved);
    if (!result.success) {
      setError('Complete each step before confirming your answers.');
      return;
    }
    const split = resolveSplit(result.data.availability.daysPerWeek, result.data.preferredSplit);
    if (!split.ok && !result.data.splitConflictAcknowledged) {
      setError('Choose how to resolve the split conflict before confirming.');
      return;
    }
    await save(() => ({ ...result.data, reviewConfirmedAt: new Date().toISOString() }), true, revision.current);
  }

  async function chooseSplit(useRecommendation: boolean) {
    const result = completeSnapshot(saved);
    if (!result.success) return;
    const resolution = resolveSplit(result.data.availability.daysPerWeek, result.data.preferredSplit);
    if (useRecommendation && resolution.recommendedSplit !== 'full_body') return;
    const preferredSplit = useRecommendation ? 'full_body' : result.data.preferredSplit;
    const ok = await save((current) => ({
      ...current,
      preferredSplit,
      splitConflictAcknowledged: true,
      reviewConfirmedAt: undefined,
      workingCopy: current.workingCopy && {
        ...current.workingCopy,
        values: { ...current.workingCopy.values, preferredSplit },
      },
    }), true, revision.current);
    if (ok) methods.setValue('preferredSplit', preferredSplit);
  }

  async function goBack() {
    if (unsaved.current || savedRef.current.workingCopy) {
      if (!await saveWorkingCopy(step - 1)) return;
    }
    setError('');
    setStep(step - 1);
  }

  async function editStep(targetStep: number) {
    if (!await saveWorkingCopy(targetStep)) return;
    setError('');
    setStep(targetStep);
  }

  return (
    <FormProvider {...methods}>
      <main className="mx-auto w-full max-w-3xl space-y-6 p-5 sm:p-8">
        <header>
          <p className="text-sm text-on-surface-variant">Step {step + 1} of 9</p>
          <h1 className="text-3xl font-semibold">{titles[step]}</h1>
          <progress className="mt-4 w-full" value={step + 1} max={9} aria-label="Onboarding progress" />
        </header>
        <fieldset disabled={saving} className="rounded-lg border border-outline p-5">
          {step < 8 ? <StepContent step={step} unconfirmedZones={unconfirmedZones} setUnconfirmedZones={setUnconfirmedZones} /> : <Review draft={saved} onEdit={editStep} onSplit={chooseSplit} saving={saving} />}
        </fieldset>
        {error && <p role="alert" className="text-error">{error}</p>}
        {step < 8 && <p className="text-sm">Edits save after a short pause. Wait for saving to finish before leaving.</p>}
        {draftStatus === 'saving' && <p role="status">Saving your edits...</p>}
        {draftStatus === 'error' && <Button type="button" variant="secondary" disabled={saving} onClick={() => saveWorkingCopy(step)}>Retry saving edits</Button>}
        {confirmed && step === 8 && <p role="status">Your answers are confirmed. Routine generation is not available yet; injury safety validation is still pending.</p>}
        <div className="flex flex-wrap justify-between gap-3">
          <Button type="button" variant="secondary" disabled={saving || step === 0} onClick={goBack}>Back</Button>
          {step < 8 ? (
            <Button type="button" style={{ color: 'var(--primary-foreground)' }} loading={saving} onClick={nextStep}>Save and continue</Button>
          ) : (
            <Button type="button" style={{ color: 'var(--primary-foreground)' }} loading={saving} disabled={confirmed} onClick={confirm}>Confirm answers</Button>
          )}
        </div>
      </main>
    </FormProvider>
  );
}

function StepContent({ step, unconfirmedZones, setUnconfirmedZones }: { step: number; unconfirmedZones: InjuryZone[]; setUnconfirmedZones: (zones: InjuryZone[]) => void }) {
  const { register, control, setValue, getValues } = useFormContext<OnboardingDraft>();
  const injuries = useWatch({ control, name: 'injuries' }) ?? [];
  const items = useWatch({ control, name: 'equipment.items' }) ?? [];
  const lifts = useWatch({ control, name: 'knownLifts' }) ?? {};
  const [side, setSide] = useState<'front' | 'back'>('front');

  function toggleInjury(zone: InjuryZone, checked: boolean) {
    setValue('injuries', checked ? [...injuries, { zone, severity: 'mild' }] : injuries.filter((injury) => injury.zone !== zone));
    setUnconfirmedZones(checked ? [...unconfirmedZones, zone] : unconfirmedZones.filter((entry) => entry !== zone));
  }
  function changeInjury(zone: InjuryZone, patch: Partial<Injury>) {
    setValue('injuries', injuries.map((injury) => injury.zone === zone ? { ...injury, ...patch } : injury));
  }

  const radioClass = 'flex min-h-12 items-center gap-3 rounded border border-outline p-3';
  if (step === 0 || step === 1 || step === 6) {
    const name = step === 0 ? 'goal' : step === 1 ? 'experienceLevel' : 'preferredSplit';
    const options = step === 0 ? ['hypertrophy', 'fat_loss', 'endurance'] : step === 1 ? ['beginner', 'intermediate', 'advanced'] : ['full_body', 'upper_lower', 'ppl', 'no_preference'];
    return <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-3">Choose one</legend>{options.map((option) => <label key={option} className={radioClass}><input type="radio" value={option} {...register(name)} />{option === 'ppl' ? 'Push / Pull / Legs' : labels(option)}</label>)}</fieldset>;
  }
  if (step === 2) return <div className="grid gap-4 sm:grid-cols-2">
    <label>Age<Input aria-label="Age" type="number" min="1" {...register('biometrics.age', numberInput)} /></label>
    <label>Height (cm)<Input aria-label="Height in centimeters" type="number" min="1" step="any" {...register('biometrics.heightCm', numberInput)} /></label>
    <label>Bodyweight<Input aria-label="Bodyweight" type="number" min="0.1" step="any" {...register('biometrics.bodyweight', numberInput)} /></label>
    <label>Weight units<select className="block min-h-12 w-full rounded border border-outline p-2" {...register('biometrics.units')}><option value="kg">kg</option><option value="lb">lb</option></select></label>
    <label>Sex (optional)<Input aria-label="Sex, optional" maxLength={40} {...register('biometrics.sex', { setValueAs: (value: string) => value.trim() || undefined })} /></label>
  </div>;
  if (step === 3) return <div className="space-y-4">
    <p>Select any affected areas. The injury-to-movement mapping is awaiting approval; these answers do not yet enable safe routine generation.</p>
    <div className="flex gap-2"><Button type="button" aria-pressed={side === 'front'} style={side === 'front' ? { color: 'var(--primary-foreground)' } : undefined} variant={side === 'front' ? 'primary' : 'secondary'} onClick={() => setSide('front')}>Front</Button><Button type="button" aria-pressed={side === 'back'} style={side === 'back' ? { color: 'var(--primary-foreground)' } : undefined} variant={side === 'back' ? 'primary' : 'secondary'} onClick={() => setSide('back')}>Back</Button></div>
    <div className="relative mx-auto h-96 w-56" aria-label={`${labels(side)} injury map`}>
      <svg aria-hidden="true" viewBox="0 0 224 384" className="h-full w-full" fill="#cbd5e1">
        <circle cx="112" cy="27" r="20" />
        <path d="M101 48h22l5 14 29 9 14 26 15 64-14 4-20-54-4 44 14 48-15 58-5 80-19 1-8-83-3-39-3 39-8 83-19-1-5-80-15-58 14-48-4-44-20 54-14-4 15-64 14-26 29-9z" />
      </svg>
      {INJURY_ZONES.filter((zone) => side === 'back' || zone !== 'lower_back').map((zone) => <button
        key={zone}
        type="button"
        aria-label={`${labels(zone)}${injuries.some((injury) => injury.zone === zone) ? ', selected' : ''}`}
        aria-pressed={injuries.some((injury) => injury.zone === zone)}
        onClick={() => toggleInjury(zone, !injuries.some((injury) => injury.zone === zone))}
        className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-primary"
        style={zonePositions[zone]}
      ><span className="h-5 w-5 rounded-full" style={{ backgroundColor: injuries.some((injury) => injury.zone === zone) ? '#1d4ed8' : '#fff', border: '2px solid #0f172a' }} /></button>)}
    </div>
    <p className="text-sm">Select a marker on the {side} or use the area list below.</p>
    <div className="grid gap-3 sm:grid-cols-2">{INJURY_ZONES.filter((zone) => side === 'back' || zone !== 'lower_back').map((zone) => {
      const injury = injuries.find((entry) => entry.zone === zone);
      return <div key={zone} className="rounded border border-outline p-3"><label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={Boolean(injury)} onChange={(event) => toggleInjury(zone, event.target.checked)} />{labels(zone)}</label>{injury && <div className="space-y-2"><label>Severity<select className="block min-h-12 w-full rounded border border-outline p-2" value={unconfirmedZones.includes(zone) ? '' : injury.severity} onChange={(event) => { const severity = event.target.value; if (severity === 'mild' || severity === 'moderate' || severity === 'severe') { changeInjury(zone, { severity }); setUnconfirmedZones(unconfirmedZones.filter((entry) => entry !== zone)); } }}><option value="" disabled>Choose severity</option><option value="mild">Mild</option><option value="moderate">Moderate</option><option value="severe">Severe</option></select></label><label>Notes (optional)<Input aria-label={`${labels(zone)} notes`} maxLength={500} value={injury.notes ?? ''} onChange={(event) => changeInjury(zone, { notes: event.target.value })} /></label></div>}</div>;
    })}</div>
    {injuries.length === 0 && <p>No selected areas means no injuries reported.</p>}
  </div>;
  if (step === 4) return <div className="grid gap-4 sm:grid-cols-2">
    <label>Days per week<select className="block min-h-12 w-full rounded border border-outline p-2" {...register('availability.daysPerWeek', numberInput)}><option value="" disabled>Choose days</option>{[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
    <label>Minutes per session<select className="block min-h-12 w-full rounded border border-outline p-2" {...register('availability.minutesPerSession', numberInput)}><option value="" disabled>Choose duration</option>{[30, 45, 60, 75, 90].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
  </div>;
  if (step === 5) return <div className="space-y-4">
    <fieldset className="grid gap-3 sm:grid-cols-2"><legend>Equipment preset (optional)</legend>{['commercial', 'home', 'bodyweight'].map((preset) => <label className={radioClass} key={preset}><input type="radio" value={preset} {...register('equipment.preset', { setValueAs: (value: string) => value || undefined })} />{labels(preset)}</label>)}</fieldset>
    <fieldset className="grid gap-3 sm:grid-cols-2"><legend>Confirm available equipment</legend>{EQUIPMENT_TYPES.filter((item) => item !== 'full_gym').map((item) => <label className={radioClass} key={item}><input type="checkbox" checked={items.includes(item)} onChange={(event) => setValue('equipment.items', event.target.checked ? [...items, item] : items.filter((entry) => entry !== item))} />{labels(item)}</label>)}</fieldset>
    <p>Presets do not automatically confirm equipment. Select the items you can actually use.</p>
  </div>;
  return <div className="space-y-4"><p>Optional: enter a recent best set. Leave an exercise unchecked if you do not know it.</p>{(['squat', 'bench', 'deadlift'] as KnownLift[]).map((lift) => <div key={lift} className="rounded border border-outline p-3"><label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={lifts[lift] !== undefined} onChange={(event) => { const next = { ...getValues('knownLifts') }; if (event.target.checked) next[lift] = { weight: 0, reps: 0 }; else delete next[lift]; setValue('knownLifts', next); }} />{labels(lift)}</label>{lifts[lift] && <div className="grid gap-3 sm:grid-cols-2"><label>Weight<Input aria-label={`${labels(lift)} weight`} type="number" min="0.1" step="any" {...register(`knownLifts.${lift}.weight`, numberInput)} /></label><label>Reps<Input aria-label={`${labels(lift)} reps`} type="number" min="1" {...register(`knownLifts.${lift}.reps`, numberInput)} /></label></div>}</div>)}</div>;
}

function Review({ draft, onEdit, onSplit, saving }: { draft: OnboardingDraft; onEdit: (step: number) => void; onSplit: (recommended: boolean) => void; saving: boolean }) {
  const parsed = completeSnapshot(draft);
  if (!parsed.success) return <p role="alert">Your answers are incomplete. Go back to complete the remaining steps.</p>;
  const data = parsed.data;
  const split = resolveSplit(data.availability.daysPerWeek, data.preferredSplit);
  const summaries = [
    labels(data.goal),
    labels(data.experienceLevel),
    `${data.biometrics.age} years, ${data.biometrics.heightCm} cm, ${data.biometrics.bodyweight} ${data.biometrics.units}${data.biometrics.sex ? `, ${data.biometrics.sex}` : ''}`,
    data.injuries.length ? data.injuries.map((injury) => `${labels(injury.zone)}: ${injury.severity}${injury.notes ? ` (${injury.notes})` : ''}`).join('; ') : 'None reported',
    `${data.availability.daysPerWeek} days/week, ${data.availability.minutesPerSession} minutes/session`,
    `${data.equipment.preset ? labels(data.equipment.preset) : 'Custom'}; ${data.equipment.items.map(labels).join(', ') || 'no items confirmed'}`,
    data.preferredSplit === 'ppl' ? 'Push / Pull / Legs' : labels(data.preferredSplit),
    Object.entries(data.knownLifts ?? {}).map(([lift, best]) => `${labels(lift)}: ${best.weight} ${data.biometrics.units} × ${best.reps} (estimated 1RM ${(best.weight * (1 + best.reps / 30)).toFixed(1)} ${data.biometrics.units})`).join('; ') || 'Not provided',
  ];
  return <div className="space-y-4">
    <p>Review your answers before confirming. You can edit any section.</p>
    {summaries.map((summary, index) => <div key={titles[index]} className="flex items-start justify-between gap-3 border-b border-outline pb-3"><div><h2 className="font-semibold">{titles[index]}</h2><p className="break-words">{summary}</p></div><Button type="button" variant="ghost" disabled={saving} onClick={() => onEdit(index)}>Edit<span className="sr-only"> {titles[index]}</span></Button></div>)}
    {!split.ok && <div className="space-y-3 rounded border border-outline p-4"><h2 className="font-semibold">Split conflict</h2><p>{split.violations[0]?.message} You can use the recommendation or keep your preference.</p>{data.splitConflictAcknowledged && <p role="status">You chose to keep your preference.</p>}<div className="flex flex-wrap gap-2"><Button type="button" style={{ color: 'var(--primary-foreground)' }} disabled={saving} onClick={() => onSplit(true)}>Use Full Body</Button><Button type="button" variant="secondary" disabled={saving} onClick={() => onSplit(false)}>Keep my choice</Button></div></div>}
    <p>Routine generation is unavailable until injury safety validation is ready.</p>
  </div>;
}
