import path from 'path';

export const NODE_ENV = process.env.NODE_ENV || 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';

export const PORT = Number(process.env.PORT) || 4000;

export const DB_PATH =
  process.env.DB_PATH || path.resolve(__dirname, '..', 'data', 'notenest.sqlite');

export const DATABASE_URL = (process.env.DATABASE_URL ?? '').trim();
export const DATABASE_SSL = (process.env.DATABASE_SSL ?? '').trim().toLowerCase();

export const DEFAULT_DEV_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

function buildCorsOrigins(): string[] {
  const configured = new Set<string>();

  if (process.env.FRONTEND_URL) {
    for (const part of process.env.FRONTEND_URL.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) configured.add(normalized);
    }
  }

  if (process.env.CORS_ORIGIN) {
    for (const part of process.env.CORS_ORIGIN.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) configured.add(normalized);
    }
  }

  if (!IS_PRODUCTION || configured.size === 0) {
    for (const devOrigin of DEFAULT_DEV_CORS_ORIGINS) {
      configured.add(devOrigin);
    }
  }

  return Array.from(configured);
}

export const CORS_ORIGINS = buildCorsOrigins();

export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: string[],
): boolean {
  if (!origin) {
    return true;
  }
  const normalized = normalizeOrigin(origin);
  return allowedOrigins.some((allowed) => normalizeOrigin(allowed) === normalized);
}

export const DEFAULT_COLOUR = '#ffffff';

export const PRESET_COLOURS = [
  '#ffffff',
  '#fef9c3',
  '#dcfce7',
  '#e0f2fe',
  '#ede9fe',
  '#ffedd5',
  '#ffe4e6',
  '#e2e8f0',
] as const;

export const MAX_TITLE_LENGTH = 160;
export const MAX_CONTENT_LENGTH = 50_000;
export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 32;
