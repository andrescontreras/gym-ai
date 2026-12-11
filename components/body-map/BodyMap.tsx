'use client';

import { useState } from 'react';
import { Button } from '@/components/shared';
import { INJURY_ZONES } from '@/lib/constants';
import type { BodyMapProps, InjuryZone } from '@/types';

const positions: Record<InjuryZone, { left: string; top: string }> = {
  neck: { left: '50%', top: '15%' },
  shoulder: { left: '30%', top: '25%' },
  elbow: { left: '23%', top: '34%' },
  wrist: { left: '18%', top: '43%' },
  lower_back: { left: '50%', top: '45%' },
  hip: { left: '39%', top: '55%' },
  knee: { left: '39%', top: '72%' },
  ankle: { left: '39%', top: '91%' },
};

const label = (zone: string) => zone.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export function BodyMap(props: BodyMapProps) {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const zones = INJURY_ZONES.filter((zone) => side === 'back' || zone !== 'lower_back');
  const values = props.mode === 'heatmap'
    ? INJURY_ZONES.map((zone) => props.valuesByZone[zone]).filter(Number.isFinite)
    : [];
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;

  function color(value: number | undefined) {
    if (value === undefined || !Number.isFinite(value)) return '#cbd5e1';
    const intensity = max === min ? 0.65 : 0.25 + 0.75 * (value - min) / (max - min);
    return `rgb(${Math.round(203 - 174 * intensity)} ${Math.round(213 - 135 * intensity)} ${Math.round(225 - 9 * intensity)})`;
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2" aria-label="Body view">
        {(['front', 'back'] as const).map((view) => (
          <Button key={view} type="button" aria-pressed={side === view} variant={side === view ? 'primary' : 'secondary'} style={side === view ? { color: 'var(--primary-foreground)' } : undefined} onClick={() => setSide(view)}>
            {label(view)}
          </Button>
        ))}
      </div>
      <div className="relative mx-auto h-96 w-56" aria-label={`${label(side)} body map`}>
        <svg aria-hidden="true" viewBox="0 0 224 384" className="h-full w-full" fill="#cbd5e1">
          <circle cx="112" cy="27" r="20" />
          <path d="M101 48h22l5 14 29 9 14 26 15 64-14 4-20-54-4 44 14 48-15 58-5 80-19 1-8-83-3-39-3 39-8 83-19-1-5-80-15-58 14-48-4-44-20 54-14-4 15-64 14-26 29-9z" />
          {side === 'back' && <path d="M112 68v84M88 91l24 17 24-17" fill="none" stroke="#94a3b8" strokeWidth="2" />}
        </svg>
        {zones.map((zone) => {
          if (props.mode === 'selection') {
            const selected = props.selectedZones.includes(zone);
            return <button key={zone} type="button" aria-label={label(zone)} aria-pressed={selected} onClick={() => props.onToggleZone(zone)} className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-primary" style={positions[zone]}>
              <span className="h-5 w-5 rounded-full border-2 border-slate-900" style={{ backgroundColor: selected ? '#1d4ed8' : '#fff' }} />
            </button>;
          }
          return <span key={zone} aria-hidden="true" className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900" style={{ ...positions[zone], backgroundColor: color(props.valuesByZone[zone]) }} />;
        })}
      </div>
      {props.mode === 'heatmap' && (
        <div>
          <p className="text-sm">{values.length ? `Relative scale: ${min} to ${max}. Gray means no value.` : 'No values available.'}</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {INJURY_ZONES.map((zone) => {
              const value = props.valuesByZone[zone];
              return <li key={zone} className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-slate-900" style={{ backgroundColor: color(value) }} />{label(zone)}: {Number.isFinite(value) ? value : 'No value'}</li>;
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
