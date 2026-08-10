export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
  cached?: boolean;
  freshness?: 'live' | 'recent' | 'estimated' | 'stale' | 'fallback';
  source?: 'railradar' | 'ntes' | 'static';
}

export interface ApiError {
  message: string;
  code?: string;
  status?: number;
}
