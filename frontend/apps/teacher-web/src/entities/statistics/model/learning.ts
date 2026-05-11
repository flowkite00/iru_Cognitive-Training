export type LearningRadarDatum = {
  area: string;
  score: number;
};

export const radarMaxScore = 100;

export const learningRadarData: LearningRadarDatum[] = [
  { area: '주의력', score: 82 },
  { area: '기억력', score: 76 },
  { area: '언어', score: 88 },
  { area: '문제해결', score: 92 },
  { area: '시각추론', score: 70 },
];

export function clampRadarScore(score: number) {
  return Math.min(Math.max(score, 0), radarMaxScore);
}
