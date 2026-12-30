/**
 * EU country codes based on ISO 3166-1 alpha-2 standard
 */
export const EU_COUNTRIES = [
  "AT", // Austria
  "BE", // Belgium
  "BG", // Bulgaria
  "HR", // Croatia
  "CY", // Cyprus
  "CZ", // Czech Republic
  "DK", // Denmark
  "EE", // Estonia
  "FI", // Finland
  "FR", // France
  "DE", // Germany
  "GR", // Greece
  "HU", // Hungary
  "IE", // Ireland
  "IT", // Italy
  "LV", // Latvia
  "LT", // Lithuania
  "LU", // Luxembourg
  "MT", // Malta
  "NL", // Netherlands
  "PL", // Poland
  "PT", // Portugal
  "RO", // Romania
  "SK", // Slovakia
  "SI", // Slovenia
  "ES", // Spain
  "SE", // Sweden
];

/**
 * EEA (European Economic Area) and other EU-friendly countries
 */
export const EU_FRIENDLY_COUNTRIES = [
  "CH", // Switzerland
  "NO", // Norway
  "IS", // Iceland
  "LI", // Liechtenstein
  "GB", // United Kingdom
  "UK", // United Kingdom, not an ISO code but in use
  "MC", // Monaco
  "SM", // San Marino
  "VA", // Vatican City
  "AD", // Andorra
];

export function getCountryEUStatus(countryCode: string): {
  isEU: boolean;
  euFriendly: boolean;
} {
  const code = countryCode.toUpperCase();
  return {
    isEU: EU_COUNTRIES.includes(code),
    euFriendly: EU_FRIENDLY_COUNTRIES.includes(code),
  };
}
