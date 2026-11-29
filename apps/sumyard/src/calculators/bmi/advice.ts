import { type BmiPageInputs, CHOOSE_BACKGROUNDS, formatWeight, LOWER_BACKGROUNDS } from './definition'
import { ACTIVITY_GUIDE, OLDER_ADULT_AGE, STEADY_LOSS_KG_A_WEEK } from './guidance'
import type { BmiResult } from './types'

/*
 * Advice for a result, as short cards. General guidance from the NHS and NICE, worded for a person, never a diagnosis.
 * Figures come from ./guidance.ts or the result; the wording signposts a GP for anything that needs one.
 */

export type AdviceTopic = 'weight' | 'waist' | 'background' | 'sex' | 'age' | 'activity'

export interface Advice {
  readonly topic: AdviceTopic
  readonly title: string
  readonly body: readonly string[]
  readonly tone: 'info' | 'warning'
}

const activityLine = `Adults are advised to do at least ${ACTIVITY_GUIDE.moderateMinutesAWeek} minutes of moderate activity a week (brisk walking, cycling), and strength exercises on at least ${ACTIVITY_GUIDE.strengthDaysAWeek} days.`

function weightAdvice(result: BmiResult, inputs: BmiPageInputs): Advice {
  const units = inputs.units
  const steady = `${formatWeight(STEADY_LOSS_KG_A_WEEK.low, 'metric')} to ${formatWeight(STEADY_LOSS_KG_A_WEEK.high, 'metric')}`
  switch (result.category) {
    case 'underweight':
      return {
        topic: 'weight',
        tone: 'warning',
        title: 'Your BMI is below the healthy range',
        body: [
          `Reaching the healthy range for your height means gaining about ${formatWeight(result.toHealthy.kg, units)}.`,
          'Being underweight can mean you’re not getting enough energy or nutrients, and can be a sign of an underlying condition. A GP can help find the cause and plan a healthy way to gain weight.',
          'Gain gradually with regular meals and nourishing, energy-rich foods (wholegrains, dairy or alternatives, nuts, oily fish), not sugary or fatty snacks. Strength exercise helps the weight you gain be muscle.',
        ],
      }
    case 'healthy':
      return {
        topic: 'weight',
        tone: 'info',
        title: 'Your BMI is in the healthy range',
        body: [
          'Keep it there with a balanced diet: plenty of fruit and vegetables, wholegrain starchy foods, some protein and dairy or alternatives, and few foods high in fat, salt or sugar.',
          'Check your waist as well: fat around the middle carries risk even at a healthy BMI.',
        ],
      }
    default: {
      const serious = result.category === 'obesity-2' || result.category === 'obesity-3'
      return {
        topic: 'weight',
        tone: serious ? 'warning' : 'info',
        title: result.category === 'overweight' ? 'Your BMI is above the healthy range' : 'Your BMI is in the obesity range',
        body: [
          `Reaching the top of the healthy range for your height means losing about ${formatWeight(result.toHealthy.kg, units)}. You don’t have to get there to feel the benefit: a first goal of about ${formatWeight(result.modestLossKg ?? 0, units)} (a twentieth of your weight) can lower blood pressure and the risk of type 2 diabetes.`,
          `Aim for a steady loss of about ${steady} a week, through small changes you can keep: smaller portions, fewer sugary drinks and snacks, more fibre, and more movement each day.`,
          serious
            ? 'Talk to a GP. At this BMI you may be offered specialist weight management support, and in some cases medicines or surgery.'
            : 'A GP or pharmacist can tell you about free local weight management services and the NHS Weight Loss Plan app.',
        ],
      }
    }
  }
}

function waistAdvice(result: BmiResult): Advice | null {
  const whtr = result.waistToHeight
  if (!whtr) {
    return {
      topic: 'waist',
      tone: 'info',
      title: 'Add your waist size for a fuller picture',
      body: [
        'BMI can’t tell muscle from fat, or where fat is. Fat around the waist raises the risk of type 2 diabetes and heart disease. Measure halfway between your lowest rib and the top of your hip bone, breathing out naturally.',
      ],
    }
  }
  const worst =
    whtr.band === 'high' || result.waistBand === 'high'
      ? 'high'
      : whtr.band === 'increased' || result.waistBand === 'increased'
        ? 'increased'
        : 'healthy'
  if (worst === 'healthy') {
    return {
      topic: 'waist',
      tone: 'info',
      title: 'Your waist size is in the healthy range',
      body: ['Your waist is less than half your height. Keeping it that way lowers your risk of type 2 diabetes and heart disease.'],
    }
  }
  return {
    topic: 'waist',
    tone: 'warning',
    title: worst === 'high' ? 'Your waist size points to a high health risk' : 'Your waist size points to a raised health risk',
    body: [
      'Fat around the waist raises the risk of type 2 diabetes, heart disease and stroke, whatever your BMI. The aim is a waist less than half your height.',
      'Losing weight, cutting down on alcohol and being more active all help reduce waist fat.',
      ...(whtr.applies
        ? []
        : ['At your BMI, NICE suggests BMI alone is enough to judge health risk, so read the waist result as extra context.']),
    ],
  }
}

function backgroundAdvice(inputs: BmiPageInputs, lower: boolean): Advice | null {
  if (LOWER_BACKGROUNDS.includes(inputs.background)) {
    return {
      topic: 'background',
      tone: 'info',
      title: 'Lower thresholds for your family background',
      body: [
        'People of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family background tend to have a higher risk of type 2 diabetes and heart disease at a lower BMI. NICE uses lower BMI thresholds for overweight and obesity for them, and this result uses those.',
        'You may also be offered checks such as type 2 diabetes screening at a lower BMI. Ask a GP or pharmacist, or look for the NHS type 2 diabetes risk check.',
      ],
    }
  }
  if (CHOOSE_BACKGROUNDS.includes(inputs.background)) {
    return {
      topic: 'background',
      tone: 'info',
      title: lower ? 'Using the lower thresholds' : 'Your family background can change the thresholds',
      body: [
        'NICE uses lower BMI thresholds for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family background, who tend to have a higher health risk at a lower BMI.',
        lower
          ? 'You’ve chosen to use them. Turn them off under Family background if none of your family background is in these groups.'
          : 'If any of your family background is in these groups, turn on the lower thresholds under Family background.',
      ],
    }
  }
  return null
}

function sexAdvice(inputs: BmiPageInputs): Advice | null {
  if (inputs.sex === 'female') {
    return {
      topic: 'sex',
      tone: 'info',
      title: 'BMI for women',
      body: [
        'The BMI thresholds are the same for women and men, but women generally carry more body fat at the same BMI. Waist size thresholds are lower for women, which this result allows for.',
        'Weight can change around the menopause, often moving to the waist. If you are breastfeeding, BMI still applies, but you need more energy than the estimate here shows.',
      ],
    }
  }
  if (inputs.sex === 'male') {
    return {
      topic: 'sex',
      tone: 'info',
      title: 'BMI for men',
      body: [
        'Men tend to store more fat around the waist, which carries more risk than fat elsewhere, so your waist size is worth checking alongside BMI.',
        'If you are very muscular, BMI can read high: the waist-to-height ratio is a better guide for you.',
      ],
    }
  }
  return {
    topic: 'sex',
    tone: 'info',
    title: 'Without a sex given',
    body: [
      'BMI and the waist-to-height ratio are the same for everyone. Waist size thresholds and the energy estimate differ by sex, so the waist size result is left out and the energy estimate shows a range.',
    ],
  }
}

function ageAdvice(inputs: BmiPageInputs): Advice | null {
  if (inputs.age === null) {
    return {
      topic: 'age',
      tone: 'info',
      title: 'Add your age',
      body: ['The adult thresholds are used. With your age, you also get a daily energy estimate and advice for your age.'],
    }
  }
  if (inputs.age >= OLDER_ADULT_AGE) {
    return {
      topic: 'age',
      tone: 'info',
      title: 'BMI in later life',
      body: [
        'With age we lose muscle, so BMI can underestimate body fat. A BMI slightly above the healthy range is less of a concern in later life than being underweight or losing weight without trying.',
        'If you lose weight without meaning to, talk to a GP. Eat enough protein, and keep up strength and balance exercise to protect your muscles and lower your risk of falls.',
      ],
    }
  }
  return null
}

function activityAdvice(): Advice {
  return {
    topic: 'activity',
    tone: 'info',
    title: 'Keep moving',
    body: [
      activityLine,
      'Activity helps whatever your weight: it lowers the risk of heart disease, type 2 diabetes and some cancers, and helps sleep and mood.',
    ],
  }
}

/** The advice cards for a result, most important first. */
export function adviceFor(result: BmiResult, inputs: BmiPageInputs, lower: boolean): readonly Advice[] {
  return [
    weightAdvice(result, inputs),
    waistAdvice(result),
    backgroundAdvice(inputs, lower),
    ageAdvice(inputs),
    sexAdvice(inputs),
    activityAdvice(),
  ].filter((a): a is Advice => a !== null)
}
