import {
  ACTIVITY_FACTORS,
  ADULT_MIN_AGE,
  type BmiThresholds,
  LOWER_THRESHOLDS,
  MIFFLIN,
  MODEST_LOSS_SHARE,
  STANDARD_THRESHOLDS,
  UNITS,
  WAIST_CM,
  WAIST_TO_HEIGHT,
  WAIST_TO_HEIGHT_MAX_BMI,
} from './guidance'
import type { BmiCategory, BmiInputs, BmiOutcome, RiskBand } from './types'

/*
 * The BMI engine: pure, metric in, results out. BMI is weight in kilograms over height in metres squared. Every
 * threshold and factor comes from ./guidance.ts. Plain floating point is fine here: these are body measurements, not
 * money, and every figure is rounded only for display.
 */

export const bmiOf = (weightKg: number, heightCm: number): number => {
  const metres = heightCm / UNITS.cmPerMetre
  return weightKg / (metres * metres)
}

/** The weight that gives `bmi` at this height. */
export const weightAt = (bmi: number, heightCm: number): number => {
  const metres = heightCm / UNITS.cmPerMetre
  return bmi * metres * metres
}

export const thresholdsFor = (lower: boolean): BmiThresholds => (lower ? LOWER_THRESHOLDS : STANDARD_THRESHOLDS)

export function categoryOf(bmi: number, t: BmiThresholds): BmiCategory {
  if (bmi < t.healthy) return 'underweight'
  if (bmi < t.overweight) return 'healthy'
  if (bmi < t.obesity1) return 'overweight'
  if (bmi < t.obesity2) return 'obesity-1'
  if (bmi < t.obesity3) return 'obesity-2'
  return 'obesity-3'
}

const band = (value: number, increased: number, high: number): RiskBand =>
  value >= high ? 'high' : value >= increased ? 'increased' : 'healthy'

const resting = (inputs: BmiInputs, age: number, sex: 'female' | 'male') =>
  MIFFLIN.kg * inputs.weightKg + MIFFLIN.cm * inputs.heightCm - MIFFLIN.years * age + MIFFLIN[sex]

export function calculateBmi(inputs: BmiInputs): BmiOutcome {
  if (inputs.age !== null && inputs.age < ADULT_MIN_AGE) return { ok: false, reason: 'under-adult-age' }
  if (inputs.pregnant) return { ok: false, reason: 'pregnant' }

  const bmi = bmiOf(inputs.weightKg, inputs.heightCm)
  const thresholds = thresholdsFor(inputs.lowerThresholds)
  const category = categoryOf(bmi, thresholds)
  const minKg = weightAt(thresholds.healthy, inputs.heightCm)
  const maxKg = weightAt(thresholds.overweight, inputs.heightCm)
  const toHealthy =
    inputs.weightKg < minKg
      ? { direction: 'gain' as const, kg: minKg - inputs.weightKg }
      : inputs.weightKg >= maxKg
        ? { direction: 'lose' as const, kg: inputs.weightKg - maxKg }
        : { direction: 'none' as const, kg: 0 }

  const waistToHeight =
    inputs.waistCm === null
      ? null
      : (() => {
          const ratio = inputs.waistCm / inputs.heightCm
          return { ratio, band: band(ratio, WAIST_TO_HEIGHT.increased, WAIST_TO_HEIGHT.high), applies: bmi < WAIST_TO_HEIGHT_MAX_BMI }
        })()

  const waistBand =
    inputs.waistCm === null || inputs.sex === 'not-said'
      ? null
      : band(inputs.waistCm, WAIST_CM[inputs.sex].increased, WAIST_CM[inputs.sex].high)

  const energy =
    inputs.age === null
      ? null
      : (() => {
          const age = inputs.age
          const low = inputs.sex === 'male' ? resting(inputs, age, 'male') : resting(inputs, age, 'female')
          const high = inputs.sex === 'female' ? low : resting(inputs, age, 'male')
          const factor = ACTIVITY_FACTORS[inputs.activity]
          return { restingLow: low, restingHigh: high, dailyLow: low * factor, dailyHigh: high * factor }
        })()

  return {
    ok: true,
    result: {
      bmi,
      category,
      thresholds,
      healthyRange: { minKg, maxKg },
      toHealthy,
      modestLossKg: toHealthy.direction === 'lose' ? inputs.weightKg * MODEST_LOSS_SHARE : null,
      waistToHeight,
      waistBand,
      energy,
    },
  }
}
