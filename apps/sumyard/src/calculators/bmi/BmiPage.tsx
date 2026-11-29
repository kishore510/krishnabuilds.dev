import { Activity as ActivityIcon, HeartPulse, Ruler, Users } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { AssumptionsPanel } from '@/components/AssumptionsPanel'
import { DecimalInput } from '@/components/inputs/DecimalInput'
import { NumberInput } from '@/components/inputs/NumberInput'
import { Segmented } from '@/components/inputs/Segmented'
import { Select } from '@/components/inputs/Select'
import { Toggle } from '@/components/inputs/Toggle'
import { NoTaxRulesBadge } from '@/components/NoTaxRulesBadge'
import { ResultCard, StatRow } from '@/components/ResultCard'
import { ScenarioBar } from '@/components/ScenarioBar'
import { Section } from '@/components/Section'
import { StickyResult } from '@/components/StickyResult'
import { InlineNotice } from '@/components/states'
import { useStore } from '@/lib/store'
import { sessionFor } from '../session'
import { type Advice, adviceFor } from './advice'
import { BmiScale } from './BmiScale'
import {
  ACTIVITY_LABELS,
  BACKGROUND_LABELS,
  type BmiPageInputs,
  bmiCalculator,
  boxRatio,
  CATEGORY_LABELS,
  CHOOSE_BACKGROUNDS,
  calculate,
  type DecimalField,
  formatBmi,
  formatKcal,
  formatWeight,
  REFUSAL_TEXT,
  RISK_LABELS,
  SEX_LABELS,
  UNIT_LABELS,
  type Units,
  usesLowerThresholds,
} from './definition'
import { DISPLAY_DECIMALS, GUIDANCE_SOURCES, GUIDANCE_VERIFIED_ON, LIMITS, WAIST_CM, WAIST_TO_HEIGHT } from './guidance'
import type { BmiCategory, BmiInputs, BmiResult, RiskBand } from './types'

/*
 * The BMI page at #/c/bmi. "You" (height, weight, age, sex) is always visible; family background, waist and
 * activity are sections with live summaries. Results first: the BMI on a coloured scale with its category, the
 * healthy weight range for the height, waist results, a daily energy estimate, then advice cards. Every figure is the
 * engine's (./calc.ts) through ./definition.ts.
 */

const session = sessionFor(bmiCalculator)
const set = (patch: Partial<BmiPageInputs>) => session.setInputs(patch)
const valid = (field: keyof BmiPageInputs) => (ok: boolean) => session.setFieldValid(field, ok)

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))

const CATEGORY_TONE: Record<BmiCategory, string> = {
  underweight: 'text-group-home',
  healthy: 'text-positive',
  overweight: 'text-group-food',
  'obesity-1': 'text-danger',
  'obesity-2': 'text-danger',
  'obesity-3': 'text-danger',
}

const RISK_TONE: Record<RiskBand, string> = { healthy: 'text-positive', increased: 'text-group-food', high: 'text-danger' }

const PAGE_ASSUMPTIONS = [
  'BMI is weight in kilograms divided by height in metres squared. It is a screening measure for adults, not a diagnosis: it can’t tell muscle from fat, so it can read high for muscular people and low for older people who have lost muscle.',
  'The healthy weight range runs from the underweight threshold up to the overweight threshold for your height, using the thresholds for your family background.',
  'The waist-to-height ratio is your waist divided by your height. Waist size thresholds differ by sex; with no sex given, only the ratio is shown.',
  'The daily energy estimate uses the Mifflin-St Jeor equation for resting energy, times a standard factor for your activity. It is an estimate: real needs vary from person to person.',
  'Not for children and young people under the adult age, or in pregnancy: the page says why and where to go instead.',
  'Uses no tax rules. Nothing you enter leaves your device; a saved scenario is stored on this device only.',
]

const HINTS = {
  height: 'Without shoes.',
  weight: 'Ideally first thing in the morning, in light clothes.',
  age: 'In whole years. Optional, but needed for the energy estimate and age advice.',
  sex: 'Used for waist size thresholds and the energy estimate. BMI itself is the same for everyone.',
  background: 'Some family backgrounds have a higher health risk at a lower BMI, so NICE uses lower thresholds for them. Optional.',
  lowerThresholds:
    'Turn on if any of your family background is South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean.',
  waist: 'Halfway between your lowest rib and the top of your hip bone, breathing out naturally.',
  activity: 'Your usual week, for the energy estimate.',
  pregnant: 'BMI isn’t used to judge weight during pregnancy.',
} as const

export default function BmiPage() {
  const state = useStore(session)
  const inputs = state.inputs
  const invalid = state.invalid.length > 0
  const page = useMemo(() => (invalid ? null : calculate(inputs)), [invalid, inputs])
  const result = page?.kind === 'outcome' && page.outcome.ok ? page.outcome.result : null
  const value = result ? `${formatBmi(result.bmi)} · ${CATEGORY_LABELS[result.category]}` : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="main-title" tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
          {bmiCalculator.name}
        </h1>
        <p className="text-text-muted">{bmiCalculator.summary}</p>
        <div className="hidden md:flex">
          <NoTaxRulesBadge />
        </div>
      </div>

      <StickyResult
        label="Your BMI"
        value={value}
        emptyText={invalid ? 'Fix the highlighted inputs' : 'Enter your height and weight'}
        announcement={value === null ? null : `Your BMI: ${value}`}
        controls={
          <div className="flex">
            <NoTaxRulesBadge />
          </div>
        }
        results={<Results inputs={inputs} page={page} />}
      >
        <ScenarioBar calculator={bmiCalculator} session={session} />
        <Inputs key={state.revision} inputs={inputs} invalidFields={state.invalid} />
      </StickyResult>

      {page?.kind === 'outcome' && page.outcome.ok && (
        <AdviceList advice={adviceFor(page.outcome.result, inputs, page.engine.lowerThresholds)} />
      )}

      <ThresholdTable inputs={inputs} />

      <AssumptionsPanel items={PAGE_ASSUMPTIONS}>
        <p className="text-text-muted">
          General information, not medical advice. Talk to a GP, practice nurse or pharmacist about your weight and health.
        </p>
        <p className="text-text-muted">
          Based on: {GUIDANCE_SOURCES.join('; ')}.{' '}
          {GUIDANCE_VERIFIED_ON === null
            ? 'These thresholds have not yet been checked against the live guidance.'
            : `Thresholds checked against the guidance on ${GUIDANCE_VERIFIED_ON}.`}
        </p>
      </AssumptionsPanel>
    </div>
  )
}

function Results({ inputs, page }: { inputs: BmiPageInputs; page: ReturnType<typeof calculate> | null }) {
  if (page === null) {
    return (
      <InlineNotice tone="warning" title="No results until the inputs are fixed">
        <p>Fix the highlighted inputs to see your BMI.</p>
      </InlineNotice>
    )
  }
  if (page.kind === 'missing') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface p-6 text-center">
        <HeartPulse aria-hidden="true" className="size-8 text-text-muted" />
        <p className="font-medium text-text">Enter your height and weight</p>
        <p className="text-sm text-text-muted">Add your age, sex, family background and waist for advice that fits you.</p>
      </div>
    )
  }
  if (page.kind === 'out-of-range') {
    return (
      <InlineNotice tone="warning" title="Check your measurements">
        <p>{page.message}</p>
      </InlineNotice>
    )
  }
  if (!page.outcome.ok) {
    const text = REFUSAL_TEXT[page.outcome.reason]
    return (
      <InlineNotice tone="info" title={text.title}>
        <p>{text.body}</p>
      </InlineNotice>
    )
  }
  return <Result result={page.outcome.result} engine={page.engine} inputs={inputs} />
}

function Result({ result, engine, inputs }: { result: BmiResult; engine: BmiInputs; inputs: BmiPageInputs }) {
  const units = inputs.units
  const weight = (kg: number) => formatWeight(kg, units)
  const toHealthy =
    result.toHealthy.direction === 'none'
      ? 'You’re in it'
      : `${result.toHealthy.direction === 'gain' ? 'Gain' : 'Lose'} about ${weight(result.toHealthy.kg)}`
  const energy = result.energy
  const kcal = (low: number, high: number) =>
    Math.round(low) === Math.round(high) ? formatKcal(low) : `${formatKcal(low)} to ${formatKcal(high)}`

  return (
    <>
      <section
        aria-labelledby="bmi-headline"
        data-bmi-result
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm"
      >
        <h2 id="bmi-headline" className="text-sm font-medium text-text-muted">
          Your BMI
        </h2>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-bold tracking-tight text-text tabular-nums">{formatBmi(result.bmi)}</span>
          <span className={`text-lg font-semibold ${CATEGORY_TONE[result.category]}`}>{CATEGORY_LABELS[result.category]}</span>
        </div>
        <BmiScale bmi={result.bmi} thresholds={result.thresholds} />
        <p className="text-sm text-text-muted">
          {engine.lowerThresholds ? 'Using the lower thresholds for your family background.' : 'Using the standard adult thresholds.'}
        </p>
      </section>

      <ResultCard title="Healthy weight for your height">
        <StatRow label="Healthy range" value={`${weight(result.healthyRange.minKg)} to ${weight(result.healthyRange.maxKg)}`} />
        <StatRow label="Your weight" value={weight(engine.weightKg)} />
        <StatRow label="To reach the range" value={toHealthy} />
      </ResultCard>

      {result.waistToHeight && (
        <ResultCard title="Your waist">
          <StatRow
            label="Waist-to-height ratio"
            value={result.waistToHeight.ratio.toFixed(DISPLAY_DECIMALS.ratio)}
            detail={`${RISK_LABELS[result.waistToHeight.band]}. Aim for under ${WAIST_TO_HEIGHT.increased}: a waist less than half your height.`}
          />
          {result.waistBand && inputs.sex !== 'not-said' && (
            <StatRow
              label="Waist size"
              value={RISK_LABELS[result.waistBand]}
              detail={`For ${inputs.sex === 'female' ? 'women' : 'men'}, risk rises from ${WAIST_CM[inputs.sex].increased} cm and is high from ${WAIST_CM[inputs.sex].high} cm.`}
            />
          )}
          <p className={`text-sm font-medium ${RISK_TONE[result.waistToHeight.band]}`}>
            {result.waistToHeight.band === 'healthy' ? 'Healthy central fat' : 'Raised central fat'}
          </p>
        </ResultCard>
      )}

      {energy && (
        <ResultCard title="Daily energy">
          <StatRow label="To keep your weight" value={kcal(energy.dailyLow, energy.dailyHigh)} detail={ACTIVITY_LABELS[inputs.activity]} />
          <StatRow label="At rest" value={kcal(energy.restingLow, energy.restingHigh)} detail="What your body uses doing nothing at all" />
        </ResultCard>
      )}
    </>
  )
}

const TOPIC_ICON: Record<Advice['topic'], ReactNode> = {
  weight: <HeartPulse aria-hidden="true" className="size-5 shrink-0" />,
  waist: <Ruler aria-hidden="true" className="size-5 shrink-0" />,
  background: <Users aria-hidden="true" className="size-5 shrink-0" />,
  sex: <Users aria-hidden="true" className="size-5 shrink-0" />,
  age: <Users aria-hidden="true" className="size-5 shrink-0" />,
  activity: <ActivityIcon aria-hidden="true" className="size-5 shrink-0" />,
}

function AdviceList({ advice }: { advice: readonly Advice[] }) {
  return (
    <section aria-labelledby="bmi-advice" className="flex min-w-0 flex-col gap-3">
      <h2 id="bmi-advice" className="text-base font-semibold text-text">
        Advice for you
      </h2>
      <div className="grid gap-3 md:grid-cols-2">
        {advice.map((a) => (
          <article
            key={a.topic}
            data-advice={a.topic}
            className={`flex gap-3 rounded-lg border bg-surface p-4 shadow-sm ${a.tone === 'warning' ? 'border-group-food' : 'border-border'}`}
          >
            <span className={a.tone === 'warning' ? 'text-group-food' : 'text-accent'}>{TOPIC_ICON[a.topic]}</span>
            <div className="flex min-w-0 flex-col gap-1.5">
              <h3 className="font-semibold text-text">{a.title}</h3>
              {a.body.map((p) => (
                <p key={p} className="text-sm text-text-muted">
                  {p}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

/** The thresholds in use, as a table: the scale's text fallback. */
function ThresholdTable({ inputs }: { inputs: BmiPageInputs }) {
  const lower = usesLowerThresholds(inputs)
  const page = calculate(inputs)
  const t = page.kind === 'outcome' && page.outcome.ok ? page.outcome.result.thresholds : null
  if (!t) return null
  const rows: [BmiCategory, string][] = [
    ['underweight', `Below ${t.healthy}`],
    ['healthy', `${t.healthy} to under ${t.overweight}`],
    ['overweight', `${t.overweight} to under ${t.obesity1}`],
    ['obesity-1', `${t.obesity1} to under ${t.obesity2}`],
    ['obesity-2', `${t.obesity2} to under ${t.obesity3}`],
    ['obesity-3', `${t.obesity3} and over`],
  ]
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h2 id="bmi-thresholds" className="text-base font-semibold text-text">
        BMI categories{lower ? ', lower thresholds' : ''}
      </h2>
      <table aria-labelledby="bmi-thresholds" className="w-full border-collapse rounded-lg bg-surface text-sm text-text shadow-sm">
        <tbody>
          {rows.map(([category, range]) => (
            <tr key={category} className="border-t border-border first:border-t-0">
              <th scope="row" className={`px-3 py-2 text-left font-medium ${CATEGORY_TONE[category]}`}>
                {CATEGORY_LABELS[category]}
              </th>
              <td className="px-3 py-2 text-right tabular-nums">{range}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type SectionId = 'background' | 'waist' | 'activity'

function Inputs({ inputs, invalidFields }: { inputs: BmiPageInputs; invalidFields: readonly string[] }) {
  const defaults = bmiCalculator.defaultInputs()
  const [openOnMount] = useState(() => ({
    background: inputs.background !== defaults.background,
    waist: inputs.waistCm !== null || inputs.waistIn !== null,
    activity: inputs.activity !== defaults.activity || inputs.pregnant,
  }))
  const metric = inputs.units === 'metric'
  const box = (field: DecimalField, label: string, suffix: string, hint?: string) => {
    const { min, max } = boxRatio(field)
    return (
      <DecimalInput
        key={`${field}-${inputs.units}`}
        id={`bmi-${field}`}
        label={label}
        hint={hint}
        value={inputs[field]}
        allowEmpty
        min={min}
        max={max}
        maxDecimals={DISPLAY_DECIMALS.kg}
        suffix={suffix}
        onChange={(value) => set({ [field]: value })}
        onValidityChange={valid(field)}
      />
    )
  }
  const fixing = (fields: readonly string[]) => fields.some((f) => invalidFields.includes(f))
  const summary: Record<SectionId, string> = {
    background:
      inputs.background === 'not-said'
        ? usesLowerThresholds(inputs)
          ? 'Not given; lower thresholds on'
          : 'Not given'
        : `${BACKGROUND_LABELS[inputs.background].replace(/ \(.*\)$/, '')}${usesLowerThresholds(inputs) ? '; lower thresholds' : ''}`,
    waist: fixing(['waistCm', 'waistIn'])
      ? 'Fix the highlighted input'
      : (metric ? inputs.waistCm : inputs.waistIn) === null
        ? 'Not given'
        : `${metric ? inputs.waistCm : inputs.waistIn} ${metric ? 'cm' : 'in'}`,
    activity: `${ACTIVITY_LABELS[inputs.activity].replace(/:.*$/, '')}${inputs.pregnant && inputs.sex !== 'male' ? '; pregnant' : ''}`,
  }
  const section = (id: SectionId, title: string, icon: ReactNode, children: ReactNode) => (
    <Section id={`bmi-section-${id}`} title={title} icon={icon} summary={summary[id]} defaultOpen={openOnMount[id]}>
      {children}
    </Section>
  )

  return (
    <>
      <section aria-labelledby="bmi-you" className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-sm">
        <h2 id="bmi-you" className="text-base font-semibold">
          You
        </h2>
        <Segmented<Units>
          id="bmi-units"
          label="Units"
          value={inputs.units}
          options={options(UNIT_LABELS)}
          onChange={(units) => set({ units })}
        />
        {metric ? (
          <>
            {box('heightCm', 'Height', 'cm', HINTS.height)}
            {box('weightKg', 'Weight', 'kg', HINTS.weight)}
          </>
        ) : (
          <>
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="sr-only">Height</legend>
              {box('heightFt', 'Height, feet', 'ft', HINTS.height)}
              {box('heightIn', 'and inches', 'in')}
            </fieldset>
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="sr-only">Weight</legend>
              {box('weightSt', 'Weight, stone', 'st', HINTS.weight)}
              {box('weightLb', 'and pounds', 'lb')}
            </fieldset>
          </>
        )}
        <NumberInput
          id="bmi-age"
          label="Age"
          hint={HINTS.age}
          value={inputs.age}
          allowEmpty
          min={LIMITS.age.min}
          max={LIMITS.age.max}
          suffix="years"
          onChange={(age) => set({ age })}
          onValidityChange={valid('age')}
        />
        <Segmented
          id="bmi-sex"
          label="Sex"
          hint={HINTS.sex}
          value={inputs.sex}
          options={options(SEX_LABELS)}
          onChange={(sex) => set({ sex })}
        />
      </section>

      {section(
        'background',
        'Family background',
        <Users aria-hidden="true" className="size-5" />,
        <>
          <Select
            id="bmi-background"
            label="Ethnic family background"
            hint={HINTS.background}
            value={inputs.background}
            options={options(BACKGROUND_LABELS)}
            onChange={(background) => set({ background })}
          />
          {CHOOSE_BACKGROUNDS.includes(inputs.background) && (
            <Toggle
              id="bmi-lower"
              label="Use the lower thresholds"
              hint={HINTS.lowerThresholds}
              checked={inputs.lowerThresholds}
              onChange={(lowerThresholds) => set({ lowerThresholds })}
            />
          )}
        </>,
      )}

      {section(
        'waist',
        'Waist',
        <Ruler aria-hidden="true" className="size-5" />,
        metric ? box('waistCm', 'Waist', 'cm', HINTS.waist) : box('waistIn', 'Waist', 'in', HINTS.waist),
      )}

      {section(
        'activity',
        'Activity and pregnancy',
        <ActivityIcon aria-hidden="true" className="size-5" />,
        <>
          <Select
            id="bmi-activity"
            label="How active you are"
            hint={HINTS.activity}
            value={inputs.activity}
            options={options(ACTIVITY_LABELS)}
            onChange={(activity) => set({ activity })}
          />
          {inputs.sex !== 'male' && (
            <Toggle
              id="bmi-pregnant"
              label="I’m pregnant"
              hint={HINTS.pregnant}
              checked={inputs.pregnant}
              onChange={(pregnant) => set({ pregnant })}
            />
          )}
        </>,
      )}
    </>
  )
}
