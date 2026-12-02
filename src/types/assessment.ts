export type SeverityLevel = 'minimal' | 'mild' | 'moderate' | 'severe';

export interface MemberProfile {
  member_id: string;
  Email: string;
  Prefix: string;
  first_name: string;
  last_name: string;
  created_at: string;
}

export interface AssessmentScores {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  q5: number;
  q6: number;
  q7: number;
  q8: number;
  q9: number;
}

export interface AssessmentLog extends AssessmentScores {
  log_id: string;
  Email: string;
  date_time: string;
  total_score: number;
  result_text: string;
  severity_level: SeverityLevel;
  needs_hotline: boolean;
  synced_to_sheets?: boolean;
}

export interface InterpretationResult {
  level: SeverityLevel;
  resultText: string;
  shortLabel: string;
  emoji: string;
  badgeColorClass: string;
  surfaceClass: string;
  accentHex: string;
  summary: string;
  recommendations: string[];
  needsHotline1323: boolean;
  hotlineReason: string | null;
}

export interface LevelDistributionItem {
  level: SeverityLevel;
  label: string;
  range: string;
  count: number;
  percentage: number;
  color: string;
}

export interface QuestionAverageItem {
  key: keyof AssessmentScores;
  index: number;
  shortTitle: string;
  average: number;
}

export interface StatsOverview {
  totalAssessments: number;
  totalMembers: number;
  averageScore: number;
  atRiskCount: number;
  atRiskPercentage: number;
  levelDistribution: LevelDistributionItem[];
  questionAverages: QuestionAverageItem[];
}

export interface SheetsStatus {
  connected: boolean;
  mode: 'apps_script' | 'service_account' | 'none';
  webhookUrlMasked: string | null;
  spreadsheetIdMasked: string | null;
  hasEnvWebhook: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'success' | 'error';
  lastSyncMessage: string | null;
}
