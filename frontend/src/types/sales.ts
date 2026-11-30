export type SalesSummary = {
    wonRevenue: number;
    lostRevenue: number;
    wonCount: number;
    lostCount: number;
    winRate: number | null;
    openDealCount: number;
    pipelineTotal: number;
    weightedPipeline: number;
    quarterTarget: number | null;
    quarterWonRevenue: number;
    stageWeights: Record<string, number>;
  };
  
  export type ForecastMonth = {
    month: string;
    raw: number;
    weighted: number;
    count: number;
  };
  
  export type RepPerformance = {
    user: { id: string; name: string; email: string; role: string };
    wonRevenue: number;
    wonCount: number;
    openDealCount: number;
    pipelineTotal: number;
    weightedPipeline: number;
  };
  
  export type StagePipeline = {
    stage: string;
    count: number;
    value: number;
    isOpen: boolean;
  };
  
  export type WonTrendPoint = { month: string; revenue: number };
  
  export type LeadFunnel = {
    total: number;
    contact: number;
    client: number;
    archived: number;
  };