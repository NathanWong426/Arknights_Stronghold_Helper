export interface TierStyle {
  label: string;
  shortLabel: string;
  border: string;
  bg: string;
  text: string;
  bar: string;
}

const ROMAN = ['自选', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ'];

export const TIER_STYLES: Record<number, TierStyle> = {
  0: {
    label: '自选协防',
    shortLabel: '自选',
    border: 'border-teal-500/60',
    bg: 'bg-teal-950/40',
    text: 'text-teal-300',
    bar: 'bg-teal-400',
  },
  1: {
    label: 'Ⅰ 阶',
    shortLabel: 'Ⅰ',
    border: 'border-slate-500/60',
    bg: 'bg-slate-800/40',
    text: 'text-slate-300',
    bar: 'bg-slate-400',
  },
  2: {
    label: 'Ⅱ 阶',
    shortLabel: 'Ⅱ',
    border: 'border-emerald-500/60',
    bg: 'bg-emerald-950/40',
    text: 'text-emerald-300',
    bar: 'bg-emerald-400',
  },
  3: {
    label: 'Ⅲ 阶',
    shortLabel: 'Ⅲ',
    border: 'border-sky-500/60',
    bg: 'bg-sky-950/40',
    text: 'text-sky-300',
    bar: 'bg-sky-400',
  },
  4: {
    label: 'Ⅳ 阶',
    shortLabel: 'Ⅳ',
    border: 'border-violet-500/60',
    bg: 'bg-violet-950/40',
    text: 'text-violet-300',
    bar: 'bg-violet-400',
  },
  5: {
    label: 'Ⅴ 阶',
    shortLabel: 'Ⅴ',
    border: 'border-amber-400/75',
    bg: 'bg-amber-950/40',
    text: 'text-amber-300',
    bar: 'bg-amber-400',
  },
  6: {
    label: 'Ⅵ 阶',
    shortLabel: 'Ⅵ',
    border: 'border-orange-500/80',
    bg: 'bg-orange-950/45',
    text: 'text-orange-300',
    bar: 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500',
  },
};

export function getTierStyle(tier: number): TierStyle {
  return TIER_STYLES[tier] ?? TIER_STYLES[1];
}

export function getTierShort(tier: number): string {
  return ROMAN[tier] ?? `${tier}`;
}
