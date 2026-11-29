import { cn } from '@/lib/utils'
import { type BmiThresholds, SCALE } from './guidance'

/*
 * The BMI scale: four coloured bands (underweight, healthy, overweight, obesity) on the thresholds in use, with a
 * marker at the person's BMI. Decoration only (aria-hidden): the figure and category are in text beside it, and the
 * thresholds in a table. Colours are existing semantic tokens; each band is labelled, so colour is never the only cue.
 */

const share = (bmi: number) => (Math.min(SCALE.max, Math.max(SCALE.min, bmi)) - SCALE.min) / (SCALE.max - SCALE.min)

export function BmiScale({ bmi, thresholds }: { bmi: number; thresholds: BmiThresholds }) {
  const bands = [
    { label: 'Under', from: SCALE.min, to: thresholds.healthy, fill: 'bg-group-home' },
    { label: 'Healthy', from: thresholds.healthy, to: thresholds.overweight, fill: 'bg-positive' },
    { label: 'Over', from: thresholds.overweight, to: thresholds.obesity1, fill: 'bg-group-food' },
    { label: 'Obesity', from: thresholds.obesity1, to: SCALE.max, fill: 'bg-danger' },
  ]
  const at = share(bmi) * 100
  return (
    <div aria-hidden="true" data-bmi-scale className="flex flex-col gap-1.5 pt-6">
      <div className="relative">
        <div className="absolute -top-6 flex -translate-x-1/2 flex-col items-center motion-safe:transition-all" style={{ left: `${at}%` }}>
          <span className="rounded bg-text px-1.5 text-xs font-semibold text-surface tabular-nums">{bmi.toFixed(1)}</span>
          <span className="h-0 w-0 border-x-4 border-t-4 border-x-transparent border-t-text" />
        </div>
        <div className="flex h-3 overflow-hidden rounded-full">
          {bands.map((b) => (
            <div key={b.label} className={cn('h-full', b.fill)} style={{ width: `${(share(b.to) - share(b.from)) * 100}%` }} />
          ))}
        </div>
      </div>
      <div className="flex text-xs text-text-muted">
        {bands.map((b) => (
          <span key={b.label} className="truncate" style={{ width: `${(share(b.to) - share(b.from)) * 100}%` }}>
            {b.label}
          </span>
        ))}
      </div>
    </div>
  )
}
