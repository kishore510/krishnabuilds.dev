import { describe, expect, it } from 'vitest'
import { bmiOf, calculateBmi, categoryOf, thresholdsFor, weightAt } from './calc'
import { LOWER_THRESHOLDS, STANDARD_THRESHOLDS } from './guidance'
import type { BmiInputs } from './types'

const base: BmiInputs = {
  heightCm: 175,
  weightKg: 70,
  age: 30,
  sex: 'male',
  lowerThresholds: false,
  waistCm: null,
  activity: 'sedentary',
  pregnant: false,
}

const ok = (inputs: Partial<BmiInputs>) => {
  const outcome = calculateBmi({ ...base, ...inputs })
  if (!outcome.ok) throw new Error(outcome.reason)
  return outcome.result
}

describe('BMI', () => {
  it('is weight over height in metres squared', () => {
    expect(bmiOf(70, 175)).toBeCloseTo(22.857, 3)
    expect(bmiOf(100, 200)).toBe(25)
    expect(weightAt(25, 200)).toBe(100)
  })

  it('puts each boundary in the higher category', () => {
    const t = STANDARD_THRESHOLDS
    expect(categoryOf(t.healthy - 0.01, t)).toBe('underweight')
    expect(categoryOf(t.healthy, t)).toBe('healthy')
    expect(categoryOf(t.overweight, t)).toBe('overweight')
    expect(categoryOf(t.obesity1, t)).toBe('obesity-1')
    expect(categoryOf(t.obesity2, t)).toBe('obesity-2')
    expect(categoryOf(t.obesity3, t)).toBe('obesity-3')
  })

  it('uses the lower thresholds when asked', () => {
    expect(thresholdsFor(true)).toBe(LOWER_THRESHOLDS)
    expect(ok({ weightKg: 73.5 }).category).toBe('healthy') // BMI 24.0
    expect(ok({ weightKg: 73.5, lowerThresholds: true }).category).toBe('overweight')
    expect(ok({ weightKg: 85, lowerThresholds: true }).category).toBe('obesity-1') // BMI 27.8
  })

  it('gives the healthy weight range for the height and the distance to it', () => {
    const r = ok({ heightCm: 200, weightKg: 110 })
    expect(r.healthyRange.minKg).toBeCloseTo(74, 6)
    expect(r.healthyRange.maxKg).toBeCloseTo(100, 6)
    expect(r.toHealthy).toEqual({ direction: 'lose', kg: expect.closeTo(10, 6) })
    expect(r.modestLossKg).toBeCloseTo(5.5, 6)
    expect(ok({ heightCm: 200, weightKg: 70 }).toHealthy).toEqual({ direction: 'gain', kg: expect.closeTo(4, 6) })
    expect(ok({}).toHealthy.direction).toBe('none')
    expect(ok({}).modestLossKg).toBeNull()
  })

  it('refuses under the adult age and in pregnancy', () => {
    expect(calculateBmi({ ...base, age: 17 })).toEqual({ ok: false, reason: 'under-adult-age' })
    expect(calculateBmi({ ...base, pregnant: true })).toEqual({ ok: false, reason: 'pregnant' })
    expect(calculateBmi({ ...base, age: 18 }).ok).toBe(true)
    expect(calculateBmi({ ...base, age: null }).ok).toBe(true)
  })

  it('bands the waist-to-height ratio, and says when it applies', () => {
    expect(ok({ waistCm: 85 }).waistToHeight).toEqual({ ratio: expect.closeTo(0.486, 3), band: 'healthy', applies: true })
    expect(ok({ waistCm: 87.5 }).waistToHeight?.band).toBe('increased')
    expect(ok({ waistCm: 105 }).waistToHeight?.band).toBe('high')
    expect(ok({ weightKg: 110, waistCm: 120 }).waistToHeight?.applies).toBe(false) // BMI 35.9
    expect(ok({}).waistToHeight).toBeNull()
  })

  it('bands waist size by sex, and not without one', () => {
    expect(ok({ waistCm: 90 }).waistBand).toBe('healthy')
    expect(ok({ waistCm: 90, sex: 'female' }).waistBand).toBe('high')
    expect(ok({ waistCm: 82, sex: 'female' }).waistBand).toBe('increased')
    expect(ok({ waistCm: 90, sex: 'not-said' }).waistBand).toBeNull()
  })

  it('estimates energy by Mifflin-St Jeor', () => {
    // 10 × 70 + 6.25 × 175 − 5 × 30 + 5 = 1648.75 (male); − 161 for female = 1482.75.
    const male = ok({}).energy
    expect(male?.restingLow).toBeCloseTo(1648.75, 6)
    expect(male?.dailyLow).toBeCloseTo(1648.75 * 1.2, 6)
    expect(ok({ sex: 'female' }).energy?.restingHigh).toBeCloseTo(1482.75, 6)
    const either = ok({ sex: 'not-said', activity: 'moderate' }).energy
    expect(either?.restingLow).toBeCloseTo(1482.75, 6)
    expect(either?.restingHigh).toBeCloseTo(1648.75, 6)
    expect(either?.dailyHigh).toBeCloseTo(1648.75 * 1.55, 6)
    expect(ok({ age: null }).energy).toBeNull()
  })
})
