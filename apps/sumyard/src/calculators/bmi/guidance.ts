/*
 * Every figure the BMI calculator uses, in one place, with where it comes from. These are health guidance and unit
 * conversions, not tax rules, so they sit outside src/config/tax/. Kept apart from calc.ts so the engine holds no
 * figure of its own.
 *
 * NOT YET VERIFIED. Written from the published guidance named beside each value. It was not checked against the live
 * pages, which could not be reached from the build environment. Check each value against the source before you rely on
 * it, then set GUIDANCE_VERIFIED_ON (docs/bmi-sources.md lists the pages).
 */

/** The date the values below were checked against their sources, or null while unchecked. */
export const GUIDANCE_VERIFIED_ON: string | null = null

/** The guidance this calculator follows, by name (no links: the build allows gov.uk links only). */
export const GUIDANCE_SOURCES = [
  'NICE guideline NG246, Overweight and obesity management (BMI thresholds, ethnic family backgrounds, waist-to-height ratio)',
  'World Health Organization adult BMI classification',
  'NHS adult BMI calculator and waist size guidance',
  'Mifflin-St Jeor resting energy equation (1990)',
] as const

/** BMI is for adults: under this age the NHS uses BMI centiles by age and sex instead. */
export const ADULT_MIN_AGE = 18
/** From this age the advice adds notes on muscle loss and unplanned weight loss. */
export const OLDER_ADULT_AGE = 65

/** Lower bound of each category (kg/m²). Below `healthy` is underweight. */
export interface BmiThresholds {
  readonly healthy: number
  readonly overweight: number
  readonly obesity1: number
  readonly obesity2: number
  readonly obesity3: number
}

/** WHO and NICE adult thresholds. */
export const STANDARD_THRESHOLDS: BmiThresholds = { healthy: 18.5, overweight: 25, obesity1: 30, obesity2: 35, obesity3: 40 }

/**
 * NICE: for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family
 * background, overweight from 23 and obesity from 27.5, with the obesity classes lowered by the same 2.5.
 */
export const LOWER_THRESHOLDS: BmiThresholds = { healthy: 18.5, overweight: 23, obesity1: 27.5, obesity2: 32.5, obesity3: 37.5 }

/** NICE waist-to-height ratio: below `increased` is healthy, from `high` the risk is high. */
export const WAIST_TO_HEIGHT = { increased: 0.5, high: 0.6 } as const
/** NICE uses the waist-to-height ratio alongside BMI for adults with a BMI below this. */
export const WAIST_TO_HEIGHT_MAX_BMI = 35

/** NHS and WHO waist size (cm) by sex: from `increased` the risk is raised, from `high` it is high. */
export const WAIST_CM = {
  female: { increased: 80, high: 88 },
  male: { increased: 94, high: 102 },
} as const

/** The NHS's modest first goal for weight loss: this share of body weight. */
export const MODEST_LOSS_SHARE = 0.05

/** The Mifflin-St Jeor equation: resting kcal a day = weight × kg + height × cm − age × years + sex constant. */
export const MIFFLIN = { kg: 10, cm: 6.25, years: 5, female: -161, male: 5 } as const

/** Activity factors (multiples of resting energy) commonly used with Mifflin-St Jeor. */
export const ACTIVITY_FACTORS = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, extra: 1.9 } as const

/** Unit conversions (exact by definition). */
export const UNITS = { cmPerInch: 2.54, inchesPerFoot: 12, kgPerPound: 0.45359237, poundsPerStone: 14, cmPerMetre: 100 } as const

/** What the inputs accept. Input bounds, not guidance. */
export const LIMITS = {
  heightCm: { min: 100, max: 250 },
  weightKg: { min: 25, max: 350 },
  age: { min: 2, max: 120 },
  waistCm: { min: 40, max: 250 },
} as const

/** The BMI scale the page's bar shows, from `min` to `max`. Display only. */
export const SCALE = { min: 15, max: 45 } as const

/** BMI and waist-to-height ratio are shown to one and two decimal places. */
export const DISPLAY_DECIMALS = { bmi: 1, ratio: 2, kg: 1 } as const

/** Imperial input bounds. Input bounds, not guidance; the metric bounds above still apply after converting. */
export const IMPERIAL_LIMITS = {
  feet: { min: 3, max: 8 },
  inches: { max: 11.99 },
  stone: { min: 3, max: 55 },
  pounds: { max: 13.99 },
  waistIn: { min: 16, max: 100 },
} as const

/** UK Chief Medical Officers: adults should aim for at least this much moderate activity a week, with strength work on this many days. */
export const ACTIVITY_GUIDE = { moderateMinutesAWeek: 150, strengthDaysAWeek: 2 } as const

/** NHS: a safe, steady rate of weight loss, kg a week. */
export const STEADY_LOSS_KG_A_WEEK = { low: 0.5, high: 1 } as const
