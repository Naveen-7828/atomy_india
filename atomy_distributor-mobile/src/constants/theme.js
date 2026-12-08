export const COLORS = {
  primary: '#08267E',
  primaryDark: '#051A57',
  primaryLight: '#EEF2FF',
  primaryBorder: '#C7D2FE',
  accentGold: '#F59E0B',
  accentOrange: '#EA580C',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  textDark: '#0F172A',
  textBody: '#334155',
  textMuted: '#64748B',
  textLight: '#94A3B8',
  emerald: '#10B981',
  emeraldDark: '#059669',
  emeraldBg: '#ECFDF5',
  emeraldBorder: '#A7F3D0',
  amber: '#D97706',
  amberBg: '#FFFBEB',
  amberBorder: '#FDE68A',
  rose: '#DC2626',
  roseBg: '#FEF2F2',
  roseBorder: '#FECACA',
};

export function formatInr(amount, decimals = 2) {
  return Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
