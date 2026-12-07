export const SUPPORTED_CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (₹)' },
  { code: 'USD', symbol: '$', name: 'US Dollar ($)' },
  { code: 'EUR', symbol: '€', name: 'Euro (€)' },
  { code: 'GBP', symbol: '£', name: 'British Pound (£)' },
  { code: 'AED', symbol: 'AED ', name: 'UAE Dirham (AED)' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht (฿)' },
] as const

export type SupportedCurrencyCode = (typeof SUPPORTED_CURRENCIES)[number]['code']

export function getCurrencySymbol(currency: string = 'INR'): string {
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === currency.toUpperCase())
  return found ? found.symbol : `${currency.toUpperCase()} `
}

/**
 * Parses a decimal string or number (e.g. "2400", "100.50", "₹1,200.75")
 * into exact integer paise (minor units) without floating-point rounding drift.
 * Throws an Error if invalid or negative.
 */
export function parseMajorToPaise(raw: string | number): number {
  const cleaned = String(raw)
    .trim()
    .replaceAll(',', '')
    .replace(/^[^\d.-]+/, '')

  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error('Enter a valid amount with up to 2 decimal places.')
  }

  const [wholePart, fracPart = ''] = cleaned.split('.')
  const whole = Number(wholePart)
  const paiseFraction = Number(fracPart.padEnd(2, '0'))
  const totalPaise = whole * 100 + paiseFraction

  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0) {
    throw new Error('Amount is out of supported range.')
  }

  return totalPaise
}

/**
 * Formats integer paise into a human-readable currency string.
 * Uses Indian numbering grouping for INR (e.g. ₹1,00,000) and drops ".00" by default when whole.
 */
export function formatPaise(
  paise: number,
  currency: string = 'INR',
  options?: { showSign?: boolean; alwaysShowDecimals?: boolean }
): string {
  const safePaise = Math.trunc(paise)
  const isNegative = safePaise < 0
  const absPaise = Math.abs(safePaise)
  const whole = Math.floor(absPaise / 100)
  const frac = absPaise % 100

  const upper = currency.toUpperCase()
  const locale = upper === 'INR' ? 'en-IN' : 'en-US'
  const formattedWhole = whole.toLocaleString(locale)
  const showDecimals = options?.alwaysShowDecimals || frac !== 0
  const decimalPart = showDecimals ? `.${String(frac).padStart(2, '0')}` : ''

  const symbol = getCurrencySymbol(upper)
  const sign = isNegative ? '-' : options?.showSign && safePaise > 0 ? '+' : ''

  return `${sign}${symbol}${formattedWhole}${decimalPart}`
}

/**
 * Converts integer paise back to a plain string for prefilling number inputs.
 */
export function paiseToMajorInput(paise: number): string {
  const absPaise = Math.abs(Math.trunc(paise))
  const whole = Math.floor(absPaise / 100)
  const frac = absPaise % 100
  if (frac === 0) return String(whole)
  return `${whole}.${String(frac).padStart(2, '0')}`
}
