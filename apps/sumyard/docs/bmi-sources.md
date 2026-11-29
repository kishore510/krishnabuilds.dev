# BMI calculator: sources to verify

Every figure the BMI page uses is in `src/calculators/bmi/guidance.ts`. They were written from the guidance below **without checking the live pages**, because NICE and NHS hosts were not reachable from the build environment. Check each one, then set `GUIDANCE_VERIFIED_ON` in that file.

| Value | Source to check |
| --- | --- |
| Adult BMI thresholds (18.5, 25, 30, 35, 40) | NICE NG246; WHO adult BMI classification |
| Lower thresholds (overweight 23, obesity 27.5, classes 2 and 3 at 32.5 and 37.5) and the backgrounds they apply to | NICE NG246, recommendations on ethnicity and BMI |
| Waist-to-height ratio bands (0.5, 0.6) and use with BMI under 35 | NICE NG246 |
| Waist size by sex (women 80 / 88 cm, men 94 / 102 cm) | NHS waist size guidance; WHO |
| A first goal of 5% weight loss; 0.5 to 1 kg a week | NHS weight loss guidance |
| 150 minutes of moderate activity a week; strength on 2 days | UK Chief Medical Officers' physical activity guidelines (gov.uk) |
| Mifflin-St Jeor equation and activity factors | Mifflin et al. (1990); activity factors are a common convention, not official guidance |
| Adult age 18; later-life notes from 65 | NHS BMI calculators (adult vs child) |

The advice wording is general NHS-style guidance, written for this page; it is not a diagnosis.
