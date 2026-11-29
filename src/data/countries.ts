export interface CountryCurrency {
  id: string;
  country: string;
  currencyCode: string;
  currencyName: string;
  symbol: string;
  flag: string;
  baseRateToUSD: number; // Conversion factor relative to USD
}

export const COUNTRY_CURRENCIES: CountryCurrency[] = [
  {
    id: 'US',
    country: 'United States',
    currencyCode: 'USD',
    currencyName: 'US Dollar',
    symbol: '$',
    flag: '🇺🇸',
    baseRateToUSD: 1.0,
  },
  {
    id: 'EU',
    country: 'Eurozone',
    currencyCode: 'EUR',
    currencyName: 'Euro',
    symbol: '€',
    flag: '🇪🇺',
    baseRateToUSD: 0.92,
  },
  {
    id: 'GB',
    country: 'United Kingdom',
    currencyCode: 'GBP',
    currencyName: 'British Pound',
    symbol: '£',
    flag: '🇬🇧',
    baseRateToUSD: 0.79,
  },
  {
    id: 'IN',
    country: 'India',
    currencyCode: 'INR',
    currencyName: 'Indian Rupee',
    symbol: '₹',
    flag: '🇮🇳',
    baseRateToUSD: 83.45,
  },
  {
    id: 'JP',
    country: 'Japan',
    currencyCode: 'JPY',
    currencyName: 'Japanese Yen',
    symbol: '¥',
    flag: '🇯🇵',
    baseRateToUSD: 155.2,
  },
  {
    id: 'CA',
    country: 'Canada',
    currencyCode: 'CAD',
    currencyName: 'Canadian Dollar',
    symbol: 'CA$',
    flag: '🇨🇦',
    baseRateToUSD: 1.36,
  },
  {
    id: 'AU',
    country: 'Australia',
    currencyCode: 'AUD',
    currencyName: 'Australian Dollar',
    symbol: 'A$',
    flag: '🇦🇺',
    baseRateToUSD: 1.51,
  },
  {
    id: 'AE',
    country: 'United Arab Emirates',
    currencyCode: 'AED',
    currencyName: 'UAE Dirham',
    symbol: 'AED',
    flag: '🇦🇪',
    baseRateToUSD: 3.67,
  },
  {
    id: 'SG',
    country: 'Singapore',
    currencyCode: 'SGD',
    currencyName: 'Singapore Dollar',
    symbol: 'S$',
    flag: '🇸🇬',
    baseRateToUSD: 1.35,
  },
];
