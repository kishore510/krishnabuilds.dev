import { ratio } from '@/lib/money'
import { checkUntrustedJson, isRecord } from '@/lib/validate'
import { type CalculatorDefinition, defineCalculator, type SummaryRow } from '../registry'
import { calculateBmi } from './calc'
import { DISPLAY_DECIMALS, IMPERIAL_LIMITS, LIMITS, UNITS } from './guidance'
import type { Activity, BmiCategory, BmiInputs, BmiOutcome, RiskBand, Sex } from './types'

/*
 * The BMI calculator's registry entry (inputs version 1): what a scenario stores, its defaults, validation, the
 * metric and imperial boxes and how they map to the engine, and the compare summary. Uses no tax rules.
 */

export type Units = 'metric' | 'imperial'

export type Background =
  | 'white'
  | 'black-african'
  | 'african-caribbean'
  | 'south-asian'
  | 'chinese'
  | 'other-asian'
  | 'middle-eastern'
  | 'mixed'
  | 'other'
  | 'not-said'

/** What the page stores. Each measurement is its canonical decimal text, or null when not entered. */
export interface BmiPageInputs {
  readonly units: Units
  readonly heightCm: string | null
  readonly weightKg: string | null
  readonly waistCm: string | null
  readonly heightFt: string | null
  readonly heightIn: string | null
  readonly weightSt: string | null
  readonly weightLb: string | null
  readonly waistIn: string | null
  readonly age: number | null
  readonly sex: Sex
  readonly background: Background
  /** For a mixed, other or unstated background: use the lower thresholds anyway. */
  readonly lowerThresholds: boolean
  readonly activity: Activity
  readonly pregnant: boolean
}

export const UNIT_LABELS: Record<Units, string> = { metric: 'cm, kg', imperial: 'ft, st' }
export const SEX_LABELS: Record<Sex, string> = { female: 'Female', male: 'Male', 'not-said': 'Prefer not to say' }

export const BACKGROUND_LABELS: Record<Background, string> = {
  white: 'White',
  'black-african': 'Black African',
  'african-caribbean': 'African-Caribbean',
  'south-asian': 'South Asian (for example Indian, Pakistani, Bangladeshi, Sri Lankan)',
  chinese: 'Chinese',
  'other-asian': 'Other Asian',
  'middle-eastern': 'Middle Eastern',
  mixed: 'Mixed',
  other: 'Another background',
  'not-said': 'Prefer not to say',
}

/** Backgrounds NICE names for the lower thresholds. */
export const LOWER_BACKGROUNDS: readonly Background[] = [
  'black-african',
  'african-caribbean',
  'south-asian',
  'chinese',
  'other-asian',
  'middle-eastern',
]

/** Backgrounds where the person chooses: the lower thresholds apply if any of their family background is in the list. */
export const CHOOSE_BACKGROUNDS: readonly Background[] = ['mixed', 'other', 'not-said']

export const ACTIVITY_LABELS: Record<Activity, string> = {
  sedentary: 'Little or no exercise',
  light: 'Light: exercise one to three days a week',
  moderate: 'Moderate: exercise three to five days a week',
  very: 'Very active: hard exercise six or seven days a week',
  extra: 'Extra active: a physical job and training',
}

export const CATEGORY_LABELS: Record<BmiCategory, string> = {
  underweight: 'Underweight',
  healthy: 'Healthy weight',
  overweight: 'Overweight',
  'obesity-1': 'Obesity (class 1)',
  'obesity-2': 'Obesity (class 2)',
  'obesity-3': 'Obesity (class 3)',
}

export const RISK_LABELS: Record<RiskBand, string> = { healthy: 'Healthy', increased: 'Increased risk', high: 'High risk' }

export const usesLowerThresholds = (inputs: Pick<BmiPageInputs, 'background' | 'lowerThresholds'>): boolean =>
  LOWER_BACKGROUNDS.includes(inputs.background) || (CHOOSE_BACKGROUNDS.includes(inputs.background) && inputs.lowerThresholds)

/** Bounds for each decimal box, as the inputs take them. */
export const BOX_LIMITS = {
  heightCm: LIMITS.heightCm,
  weightKg: LIMITS.weightKg,
  waistCm: LIMITS.waistCm,
  heightFt: IMPERIAL_LIMITS.feet,
  heightIn: { min: 0, max: IMPERIAL_LIMITS.inches.max },
  weightSt: IMPERIAL_LIMITS.stone,
  weightLb: { min: 0, max: IMPERIAL_LIMITS.pounds.max },
  waistIn: IMPERIAL_LIMITS.waistIn,
} as const

export type DecimalField = keyof typeof BOX_LIMITS
const DECIMAL_FIELDS = Object.keys(BOX_LIMITS) as DecimalField[]

/** A box's bounds as the exact Ratios DecimalInput takes. */
export const boxRatio = (field: DecimalField) => {
  const { min, max } = BOX_LIMITS[field]
  const scale = UNITS.cmPerMetre
  return { min: ratio(Math.round(min * scale), scale), max: ratio(Math.round(max * scale), scale) }
}

const num = (text: string | null): number | null => (text === null ? null : Number(text))

/** Height and weight in metric from whichever boxes are in use; null while either is missing. */
export function metricOf(inputs: BmiPageInputs): { heightCm: number; weightKg: number; waistCm: number | null } | null {
  if (inputs.units === 'metric') {
    const heightCm = num(inputs.heightCm)
    const weightKg = num(inputs.weightKg)
    if (heightCm === null || weightKg === null) return null
    return { heightCm, weightKg, waistCm: num(inputs.waistCm) }
  }
  const feet = num(inputs.heightFt)
  const stone = num(inputs.weightSt)
  if (feet === null || stone === null) return null
  const inches = feet * UNITS.inchesPerFoot + (num(inputs.heightIn) ?? 0)
  const pounds = stone * UNITS.poundsPerStone + (num(inputs.weightLb) ?? 0)
  const waistIn = num(inputs.waistIn)
  return {
    heightCm: inches * UNITS.cmPerInch,
    weightKg: pounds * UNITS.kgPerPound,
    waistCm: waistIn === null ? null : waistIn * UNITS.cmPerInch,
  }
}

export type PageOutcome =
  | { readonly kind: 'missing' }
  | { readonly kind: 'out-of-range'; readonly message: string }
  | ({ readonly kind: 'outcome' } & { readonly outcome: BmiOutcome; readonly engine: BmiInputs })

const within = (value: number, limits: { min: number; max: number }) => value >= limits.min && value <= limits.max

/** The engine's inputs and outcome for valid page inputs, or why there is none. */
export function calculate(inputs: BmiPageInputs): PageOutcome {
  const metric = metricOf(inputs)
  if (!metric) return { kind: 'missing' }
  if (!within(metric.heightCm, LIMITS.heightCm))
    return { kind: 'out-of-range', message: 'That height is outside what the calculator accepts.' }
  if (!within(metric.weightKg, LIMITS.weightKg))
    return { kind: 'out-of-range', message: 'That weight is outside what the calculator accepts.' }
  if (metric.waistCm !== null && !within(metric.waistCm, LIMITS.waistCm))
    return { kind: 'out-of-range', message: 'That waist size is outside what the calculator accepts.' }
  const engine: BmiInputs = {
    ...metric,
    age: inputs.age,
    sex: inputs.sex,
    lowerThresholds: usesLowerThresholds(inputs),
    activity: inputs.activity,
    pregnant: inputs.sex !== 'male' && inputs.pregnant,
  }
  return { kind: 'outcome', outcome: calculateBmi(engine), engine }
}

/** A weight in the units in use: "70.0 kg" or "11 st 0 lb". */
export function formatWeight(kg: number, units: Units): string {
  if (units === 'metric') return `${kg.toFixed(DISPLAY_DECIMALS.kg)} kg`
  const totalPounds = Math.round(kg / UNITS.kgPerPound)
  const stone = Math.floor(totalPounds / UNITS.poundsPerStone)
  return `${stone} st ${totalPounds - stone * UNITS.poundsPerStone} lb`
}

export const formatBmi = (bmi: number) => bmi.toFixed(DISPLAY_DECIMALS.bmi)
export const formatKcal = (kcal: number) => `${Math.round(kcal).toLocaleString('en-GB')} kcal`

const OPTIONS = {
  units: Object.keys(UNIT_LABELS) as Units[],
  sex: Object.keys(SEX_LABELS) as Sex[],
  background: Object.keys(BACKGROUND_LABELS) as Background[],
  activity: Object.keys(ACTIVITY_LABELS) as Activity[],
}

const isDecimal = (value: unknown, field: DecimalField) =>
  value === null || (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value) && within(Number(value), BOX_LIMITS[field]))

function validate(raw: unknown) {
  if (!isRecord(raw) || Array.isArray(raw)) return { ok: false as const, errors: ['The inputs are not a set of BMI inputs.'] }
  const hostile = checkUntrustedJson(raw)
  if (hostile) return { ok: false as const, errors: [`The inputs are not safe to read: ${hostile}`] }
  const errors: string[] = []
  for (const field of DECIMAL_FIELDS) if (!isDecimal(raw[field], field)) errors.push(`${field} must be a number within range, or empty.`)
  for (const [field, list] of Object.entries(OPTIONS))
    if (!(list as readonly unknown[]).includes(raw[field])) errors.push(`${field} must be one of the options.`)
  const age = raw.age
  if (!(age === null || (typeof age === 'number' && Number.isSafeInteger(age) && within(age, LIMITS.age))))
    errors.push('age must be a whole number of years within range, or empty.')
  for (const field of ['lowerThresholds', 'pregnant']) if (typeof raw[field] !== 'boolean') errors.push(`${field} must be on or off.`)
  if (errors.length > 0) return { ok: false as const, errors }
  const text = (field: DecimalField) => raw[field] as string | null
  const inputs: BmiPageInputs = {
    units: raw.units as Units,
    heightCm: text('heightCm'),
    weightKg: text('weightKg'),
    waistCm: text('waistCm'),
    heightFt: text('heightFt'),
    heightIn: text('heightIn'),
    weightSt: text('weightSt'),
    weightLb: text('weightLb'),
    waistIn: text('waistIn'),
    age: age as number | null,
    sex: raw.sex as Sex,
    background: raw.background as Background,
    lowerThresholds: raw.lowerThresholds as boolean,
    activity: raw.activity as Activity,
    pregnant: raw.pregnant as boolean,
  }
  return { ok: true as const, inputs }
}

const row = (label: string, value: string): SummaryRow => ({ label, value: { kind: 'text', text: value } })

export const bmiCalculator: CalculatorDefinition<BmiPageInputs> = defineCalculator<BmiPageInputs>({
  id: 'bmi',
  name: 'BMI',
  summary:
    'Your body mass index, what it means for you, a healthy weight range for your height, your waist-to-height ratio and a daily energy estimate, with advice that allows for your age, sex and family background.',
  taxRules: 'none',
  inputsVersion: 1,
  defaultInputs: () => ({
    units: 'metric',
    heightCm: null,
    weightKg: null,
    waistCm: null,
    heightFt: null,
    heightIn: null,
    weightSt: null,
    weightLb: null,
    waistIn: null,
    age: null,
    sex: 'not-said',
    background: 'not-said',
    lowerThresholds: false,
    activity: 'sedentary',
    pregnant: false,
  }),
  validateInputs: validate,
  migrateInputs(from) {
    throw new Error(`The BMI calculator has no inputs version ${from} to migrate from`)
  },
  homeFigure(inputs) {
    const page = calculate(inputs)
    if (page.kind !== 'outcome' || !page.outcome.ok) return null
    const { bmi, category } = page.outcome.result
    return { value: { kind: 'text', text: formatBmi(bmi) }, caption: CATEGORY_LABELS[category].toLowerCase() }
  },
  summarise(inputs) {
    const metric = metricOf(inputs)
    const rows: SummaryRow[] = [
      row('Height', metric ? `${Math.round(metric.heightCm)} cm` : 'Not entered'),
      row('Weight', metric ? formatWeight(metric.weightKg, inputs.units) : 'Not entered'),
      row('Age', inputs.age === null ? 'Not entered' : String(inputs.age)),
      row('Sex', SEX_LABELS[inputs.sex]),
      row('Family background', BACKGROUND_LABELS[inputs.background]),
    ]
    const page = calculate(inputs)
    const problem = (message: string) => ({
      inputs: rows,
      results: { ok: false as const, kind: 'inputs' as const, problems: [{ field: 'result', label: 'Result', message }] },
    })
    if (page.kind === 'missing') return problem('Enter a height and weight.')
    if (page.kind === 'out-of-range') return problem(page.message)
    if (!page.outcome.ok) return problem(REFUSAL_TEXT[page.outcome.reason].title)
    const r = page.outcome.result
    return {
      inputs: rows,
      results: {
        ok: true,
        rows: [
          row('BMI', formatBmi(r.bmi)),
          row('Category', CATEGORY_LABELS[r.category]),
          row(
            'Healthy weight for your height',
            `${formatWeight(r.healthyRange.minKg, inputs.units)} to ${formatWeight(r.healthyRange.maxKg, inputs.units)}`,
          ),
        ],
      },
    }
  },
})

/** Why there is no BMI result, for the page and compare. */
export const REFUSAL_TEXT: Record<'under-adult-age' | 'pregnant', { title: string; body: string }> = {
  'under-adult-age': {
    title: 'BMI works differently for children and young people',
    body: 'Under the adult age, BMI is read on centile charts by age and sex, not against the adult thresholds. Use the NHS BMI calculator for children and young people, or ask a GP, practice nurse or school nurse.',
  },
  pregnant: {
    title: 'BMI isn’t used to judge weight in pregnancy',
    body: 'Weight gain in pregnancy is expected and varies a lot. Your midwife uses your BMI from your booking appointment, early in pregnancy. Talk to your midwife or GP about weight and diet while you’re pregnant.',
  },
}
