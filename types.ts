
export enum Role {
  USER = 'user',
  ASSISTANT = 'assistant'
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: Date;
}

export interface EmotionHeatmap {
  timestamp: number;
  happy: number;
  surprise: number;
  bored: number;
}

export interface ThumbnailCandidate {
  timestamp: string;
  reason: string;
  score: number;
}

export interface CutSegment {
  start: string;
  end: string;
  reason: string;
}

export interface GlobalMetadata {
  language: string;
  title: string;
  description: string;
  tags: string[];
}

export interface AnalysisResult {
  timeline: EmotionHeatmap[];
  retentionCurve: number[];
  thumbnails: ThumbnailCandidate[];
  alerts: { timestamp: number; message: string }[];
  advice: string;
  viralScore: number;
  viralProbability: number;
  simulatedViewers: number;
  autoCutList: CutSegment[];
  globalStrategy: GlobalMetadata[];
  script?: string;
}

export interface AppSettings {
  externalApiKey: string;
  analysisMode: 'precision' | 'performance';
  neuralProvider: 'king Brain V1' | 'Custom Uplink';
}
