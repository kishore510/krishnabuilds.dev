import type { ACTIVITY_FACTORS, BmiThresholds } from './guidance'

export type Sex = 'female' | 'male' | 'not-said'
export type Activity = keyof typeof ACTIVITY_FACTORS
export type BmiCategory = 'underweight' | 'healthy' | 'overweight' | 'obesity-1' | 'obesity-2' | 'obesity-3'
export type RiskBand = 'healthy' | 'increased' | 'high'

/** The engine's inputs, in metric. */
export interface BmiInputs {
  readonly heightCm: number
  readonly weightKg: number
  /** Null when not given: the adult thresholds are used, and no energy estimate is made. */
  readonly age: number | null
  readonly sex: Sex
  readonly lowerThresholds: boolean
  readonly waistCm: number | null
  readonly activity: Activity
  readonly pregnant: boolean
}

export interface BmiResult {
  readonly bmi: number
  readonly category: BmiCategory
  readonly thresholds: BmiThresholds
  /** Healthy weight for this height: from `minKg` up to (not including) `maxKg`. */
  readonly healthyRange: { readonly minKg: number; readonly maxKg: number }
  /** Weight to gain or lose to reach the healthy range; none when already in it. */
  readonly toHealthy: { readonly direction: 'gain' | 'lose' | 'none'; readonly kg: number }
  /** A modest first goal (a share of body weight), when above the healthy range. */
  readonly modestLossKg: number | null
  readonly waistToHeight: { readonly ratio: number; readonly band: RiskBand; readonly applies: boolean } | null
  /** Waist size by sex; null without a waist, or when sex is not given. */
  readonly waistBand: RiskBand | null
  /** Resting and daily energy (kcal a day). With no sex given, `low` and `high` are the female and male figures. */
  readonly energy: {
    readonly restingLow: number
    readonly restingHigh: number
    readonly dailyLow: number
    readonly dailyHigh: number
  } | null
}

export type BmiRefusalReason = 'under-adult-age' | 'pregnant'

export type BmiOutcome = { readonly ok: true; readonly result: BmiResult } | { readonly ok: false; readonly reason: BmiRefusalReason }
