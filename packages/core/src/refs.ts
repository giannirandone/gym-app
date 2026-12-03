/** Studies behind the analysis. Every statement in the analysis points to one of these. */
export interface Reference {
  short: string;
  title: string;
  source: string;
  url: string;
}

export const REFS = {
  volume: {
    short: 'Schoenfeld et al. 2017',
    title: 'Dose-response relationship between weekly resistance training volume and increases in muscle mass',
    source: 'J Sports Sci 35(11):1073–1082',
    url: 'https://doi.org/10.1080/02640414.2016.1210197',
  },
  failure: {
    short: 'Robinson et al. 2024',
    title: 'Exploring the dose–response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy',
    source: 'Sports Med 2024',
    url: 'https://doi.org/10.1007/s40279-024-02069-2',
  },
  bulk: {
    short: 'Iraki et al. 2019',
    title: 'Nutrition recommendations for bodybuilders in the off-season',
    source: 'Sports 7(7):154',
    url: 'https://pubmed.ncbi.nlm.nih.gov/31247944/',
  },
  cut: {
    short: 'Helms et al. 2014',
    title: 'Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation',
    source: 'J Int Soc Sports Nutr 11:20',
    url: 'https://pubmed.ncbi.nlm.nih.gov/24864135/',
  },
  whtr: {
    short: 'Ashwell et al. 2012',
    title: 'Waist-to-height ratio is a better screening tool than waist circumference and BMI for adult cardiometabolic risk factors',
    source: 'Obes Rev 13(3):275–286',
    url: 'https://pubmed.ncbi.nlm.nih.gov/22106927/',
  },
  ffmi: {
    short: 'Schutz et al. 2002',
    title: 'Fat-free mass index and fat mass index percentiles in Caucasians aged 18–98 y',
    source: 'Int J Obes 26(7):953–960',
    url: 'https://pubmed.ncbi.nlm.nih.gov/12080449/',
  },
  dose: {
    short: 'Pelland et al. 2025',
    title: 'The Resistance Training Dose Response: Meta-Regressions Exploring the Effects of Weekly Volume and Frequency on Muscle Hypertrophy and Strength Gains',
    source: 'Sports Med 56:481–505',
    url: 'https://doi.org/10.1007/s40279-025-02344-w',
  },
  acsm2026: {
    short: 'ACSM 2026 (Currier et al.)',
    title: 'American College of Sports Medicine Position Stand. Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews',
    source: 'Med Sci Sports Exerc 58(4):851–872',
    url: 'https://doi.org/10.1249/MSS.0000000000003897',
  },
  recovery: {
    short: 'Garber et al. 2011 (ACSM)',
    title: 'Quantity and quality of exercise for developing and maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in apparently healthy adults',
    source: 'Med Sci Sports Exerc 43(7):1334–1359',
    url: 'https://doi.org/10.1249/MSS.0b013e318213fefb',
  },
  navy: {
    short: 'Hodgdon & Beckett 1984',
    title: 'Prediction of percent body fat for U.S. Navy men and women from body circumferences and height',
    source: 'Naval Health Research Center, Reports 84-11 and 84-29',
    url: '',
  },
} satisfies Record<string, Reference>;

export type RefKey = keyof typeof REFS;
