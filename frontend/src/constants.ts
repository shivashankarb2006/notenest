import type { ColourPreset } from './types';

export const COLOUR_PRESETS: ColourPreset[] = [
  { name: 'Paper', hex: '#ffffff', border: '#e2e8f0', accent: '#6366f1' },
  { name: 'Butter', hex: '#fef9c3', border: '#fde047', accent: '#ca8a04' },
  { name: 'Sage', hex: '#dcfce7', border: '#86efac', accent: '#16a34a' },
  { name: 'Sky', hex: '#e0f2fe', border: '#7dd3fc', accent: '#0284c7' },
  { name: 'Lavender', hex: '#ede9fe', border: '#c4b5fd', accent: '#7c3aed' },
  { name: 'Peach', hex: '#ffedd5', border: '#fdba74', accent: '#ea580c' },
  { name: 'Rose', hex: '#ffe4e6', border: '#fda4af', accent: '#e11d48' },
  { name: 'Slate', hex: '#e2e8f0', border: '#94a3b8', accent: '#475569' },
];

export const DEFAULT_COLOUR = COLOUR_PRESETS[0].hex;

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export const SOCKET_URL =
  (import.meta.env.VITE_SOCKET_URL || API_BASE_URL).replace(/\/+$/, '') || undefined;

export const MAX_TITLE_LENGTH = 160;
export const MAX_CONTENT_LENGTH = 50_000;
export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 32;

export function getColourPreset(hex: string): ColourPreset {
  const normalized = hex.trim().toLowerCase();
  return (
    COLOUR_PRESETS.find((preset) => preset.hex === normalized) ?? {
      name: 'Custom',
      hex: /^#[0-9a-f]{6}$/.test(normalized) ? normalized : DEFAULT_COLOUR,
      border: '#cbd5e1',
      accent: '#4f46e5',
    }
  );
}
