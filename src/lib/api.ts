import type { ShippingSettings } from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) {
    throw new ApiError(
      data?.error || data?.message || `Request failed (${response.status})`,
      response.status
    );
  }
  return data as T;
}

export const formatCurrency = (amount: number): string => {
  const num = Number(amount || 0);
  return `৳${Math.round(num).toLocaleString('en-US')}`;
};

export const slugify = (text: string): string =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const DEFAULT_SHIPPING_FEE = 80;

export const calculateShippingFee = (
  subtotal: number,
  settings?: Partial<ShippingSettings>
): number => {
  if (subtotal <= 0) return 0;
  return settings?.shippingFee ?? DEFAULT_SHIPPING_FEE;
};
