export const fmt = (n: number): string =>
  'Rp ' + Math.round(n).toLocaleString('id-ID');

export const parseRp = (str: string): number =>
  parseInt(String(str).replace(/[^\d]/g, ''), 10) || 0;
