export const BRAND = {
  name: 'TOURISTA AI',
  tagline: 'Your Personal AI Travel Companion',
} as const;

export const TOKENS = {
  colors: {
    forest: '#176B58',
    forestHover: '#125647',
    forestSoft: '#ECF4F2',
    white: '#FFFFFF',
    softGrey: '#F7F7F7',
    charcoal: '#222222',
    muted: '#5C636A',
    border: '#E5E7EB',
  },
  layout: {
    sidebarWidth: 264,
    headerHeight: 56,
    chatMaxWidth: 768,
  },
  limits: {
    displayNameMax: 100,
    homeAirportMax: 16,
    conversationTitleMax: 160,
    destinationMax: 120,
    previewMax: 240,
    messageMax: 4000,
    storedMessageMax: 20000,
    tripTitleMax: 160,
  },
} as const;

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'] as const;

export const TRAVEL_STYLES = [
  { value: 'balanced', label: 'Balanced Explorer' },
  { value: 'budget', label: 'Smart Budget' },
  { value: 'luxury', label: 'Curated Luxury' },
  { value: 'adventure', label: 'Outdoor & Adventure' },
  { value: 'cultural', label: 'Culture & Heritage' },
] as const;
