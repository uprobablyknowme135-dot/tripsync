// Shared helpers for dates, money, currencies and small formatting tasks.

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------------------------------------------------------------- dates (YYYY-MM-DD)

const pad2 = (n: number) => (n < 10 ? '0' + n : String(n));

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseISO(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const p = parseISO(iso) || new Date();
  return toISO(new Date(p.getFullYear(), p.getMonth(), p.getDate() + days));
}

/** Whole days from today until an ISO date (negative when in the past, null when invalid). */
export function daysUntil(iso: string): number | null {
  const p = parseISO(iso);
  if (!p) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((p.getTime() - today.getTime()) / 86400000);
}

/** Trip length in days, counting both the first and last day. 0 when the dates are invalid or reversed. */
export function tripDays(startISO: string, endISO: string): number {
  const a = parseISO(startISO);
  const b = parseISO(endISO);
  if (!a || !b) return 0;
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  return diff >= 0 ? diff + 1 : 0;
}

export function formatDate(iso: string, opts: { year?: boolean; weekday?: boolean; month?: 'short' | 'long' } = {}): string {
  const d = parseISO(iso);
  if (!d) return iso || '';
  const parts: Intl.DateTimeFormatOptions = {
    month: opts.month || 'short',
    day: 'numeric',
    ...(opts.year === false ? {} : { year: 'numeric' }),
    ...(opts.weekday ? { weekday: 'short' } : {}),
  };
  try {
    return new Intl.DateTimeFormat('en-US', parts).format(d);
  } catch {
    return iso;
  }
}

export function formatDateRange(startISO: string, endISO: string): string {
  if (!parseISO(startISO) || !parseISO(endISO)) return 'Dates not set';
  return `${formatDate(startISO, { year: false })} – ${formatDate(endISO)}`;
}

export function relativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return formatDate(toISO(new Date(ts)), { year: false });
}

// ---------------------------------------------------------------- money and currencies

/** Supported currencies with display names, symbols and fixed reference rates per 1 USD. */
export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  rate: number;
}

export const CURRENCY_INFO: CurrencyInfo[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', rate: 1 },
  { code: 'EUR', name: 'Euro', symbol: '€', rate: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', rate: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rate: 156 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: 'CN¥', rate: 7.2 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', rate: 1.37 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', rate: 1.52 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', rate: 1.64 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ', rate: 0.88 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', rate: 83.2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', rate: 3.67 },
  { code: 'MWK', name: 'Malawian Kwacha', symbol: 'MK ', rate: 1740 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', rate: 18.5 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', rate: 1500 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh ', rate: 130 },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵', rate: 15 },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', rate: 48 },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD ', rate: 10 },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh ', rate: 2600 },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'USh ', rate: 3800 },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK', rate: 26 },
  { code: 'BWP', name: 'Botswana Pula', symbol: 'P', rate: 13.6 },
  { code: 'MZN', name: 'Mozambican Metical', symbol: 'MT', rate: 64 },
  { code: 'RWF', name: 'Rwandan Franc', symbol: 'FRw ', rate: 1300 },
  { code: 'ETB', name: 'Ethiopian Birr', symbol: 'Br', rate: 57 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR ', rate: 3.75 },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QAR ', rate: 3.64 },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KWD ', rate: 0.31 },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: 'BHD ', rate: 0.38 },
  { code: 'OMR', name: 'Omani Rial', symbol: 'OMR ', rate: 0.38 },
  { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JOD ', rate: 0.71 },
  { code: 'ILS', name: 'Israeli Shekel', symbol: '₪', rate: 3.7 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', rate: 32.5 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', rate: 1.35 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', rate: 4.7 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', rate: 36.5 },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', rate: 16000 },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱', rate: 58 },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫', rate: 25400 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', rate: 1380 },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', rate: 7.8 },
  { code: 'TWD', name: 'Taiwan Dollar', symbol: 'NT$', rate: 32 },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', rate: 278 },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', rate: 117 },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs ', rate: 300 },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: 'Rs ', rate: 133 },
  { code: 'KZT', name: 'Kazakhstani Tenge', symbol: '₸', rate: 470 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr ', rate: 10.5 },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr ', rate: 10.7 },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr ', rate: 6.9 },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł ', rate: 4.0 },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč ', rate: 23.2 },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft ', rate: 360 },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei ', rate: 4.6 },
  { code: 'BGN', name: 'Bulgarian Lev', symbol: 'лв ', rate: 1.8 },
  { code: 'RSD', name: 'Serbian Dinar', symbol: 'din ', rate: 108 },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴', rate: 41 },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽', rate: 92 },
  { code: 'GEL', name: 'Georgian Lari', symbol: '₾', rate: 2.7 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', rate: 5.4 },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$', rate: 17 },
  { code: 'ARS', name: 'Argentine Peso', symbol: 'ARS ', rate: 900 },
  { code: 'CLP', name: 'Chilean Peso', symbol: 'CLP ', rate: 940 },
  { code: 'COP', name: 'Colombian Peso', symbol: 'COL$', rate: 4000 },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/', rate: 3.75 },
];

export const CURRENCIES: string[] = CURRENCY_INFO.map((x) => x.code);

const CURRENCY_SYMBOLS: Record<string, string> = CURRENCY_INFO.reduce((acc, x) => { acc[x.code] = x.symbol; return acc; }, {} as Record<string, string>);

/** Fixed reference rates per 1 USD, used for estimates when converting between currencies. */
export const REFERENCE_RATES: Record<string, number> = CURRENCY_INFO.reduce((acc, x) => { acc[x.code] = x.rate; return acc; }, {} as Record<string, number>);

export function currencyName(code: string): string {
  const found = CURRENCY_INFO.find((x) => x.code === code);
  return found ? found.name : code || 'Currency';
}

export function convertCurrency(amount: number, from: string, to: string): number {
  const a = Number(amount) || 0;
  if (!from || !to || from === to) return a;
  const rf = REFERENCE_RATES[from];
  const rt = REFERENCE_RATES[to];
  if (!rf || !rt) return a;
  return (a / rf) * rt;
}

export function formatMoney(amount: number, currency: string, decimals = 0): string {
  const n = Number.isFinite(amount) ? amount : 0;
  const sym = CURRENCY_SYMBOLS[currency] || `${currency} `;
  const digits = Math.max(0, decimals);
  let num: string;
  try {
    num = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  } catch {
    num = Math.abs(n).toFixed(digits);
  }
  return `${n < 0 ? '-' : ''}${sym}${num}`;
}

// ---------------------------------------------------------------- misc

export function initialsOf(name: string): string {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return (words[0][0] + (words[1] ? words[1][0] : '')).toUpperCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.latitude - a.latitude) / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(r(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number): string {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  if (km < 100) return `${km.toFixed(1)} km away`;
  return `${Math.round(km).toLocaleString('en-US')} km away`;
}
