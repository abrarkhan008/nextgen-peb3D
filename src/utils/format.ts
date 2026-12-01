import type { CurrencyCode } from '../types/peb';

export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (currency === 'INR') {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatMoneyPlain(amount: number, currency: CurrencyCode): string {
  if (currency === 'INR') {
    return `Rs. ${Math.round(amount).toLocaleString('en-IN')}`;
  }
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatNumber(n: number, decimals = 2): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}
