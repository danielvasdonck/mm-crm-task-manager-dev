import { DealStage } from '@prisma/client';

export const STAGE_WIN_PROBABILITY: Record<DealStage, number> = {
  [DealStage.LEAD]: 10,
  [DealStage.QUALIFIED]: 25,
  [DealStage.PROPOSAL]: 50,
  [DealStage.NEGOTIATION]: 75,
  [DealStage.WON]: 100,
  [DealStage.LOST]: 0,
};

export function effectiveProbability(
  stage: DealStage,
  probability: number | null,
): number {
  if (probability != null) return Math.min(100, Math.max(0, probability));
  return STAGE_WIN_PROBABILITY[stage];
}

export function isOpenStage(stage: DealStage): boolean {
  return stage !== DealStage.WON && stage !== DealStage.LOST;
}
