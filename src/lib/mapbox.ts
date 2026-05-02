import Constants from 'expo-constants';

type ExpoExtra = {
  mapboxPublicApiKey?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;
const mapboxPublicApiKey =
  extra.mapboxPublicApiKey ||
  (Constants as any)?.manifest2?.extra?.expoClient?.extra?.mapboxPublicApiKey ||
  (Constants as any)?.manifest?.extra?.mapboxPublicApiKey ||
  process.env.EXPO_PUBLIC_MAPBOX_PUBLIC_API_KEY ||
  '';

export type AddressSuggestion = {
  id: string;
  label: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
};

const pickString = (...values: unknown[]): string => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
};

export async function searchAddressSuggestions(query: string): Promise<AddressSuggestion[]> {
  if (query.trim().length < 3) return [];
  if (!mapboxPublicApiKey) {
    console.warn('[Mapbox] Missing mapboxPublicApiKey from expo.extra.');
    return [];
  }
  const endpoint =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query.trim())}.json` +
    `?autocomplete=true&limit=5&types=address,place&country=US&access_token=${encodeURIComponent(
      mapboxPublicApiKey,
    )}`;
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.warn(`[Mapbox] Autocomplete request failed (${res.status}): ${body}`);
    return [];
  }
  const json: any = await res.json();
  const features = Array.isArray(json?.features) ? json.features : [];
  return features
    .map((feature: any): AddressSuggestion | null => {
      const context = Array.isArray(feature?.context) ? feature.context : [];
      const city = pickString(
        context.find((x: any) => String(x?.id || '').startsWith('place'))?.text,
        context.find((x: any) => String(x?.id || '').startsWith('locality'))?.text,
      );
      const state = pickString(context.find((x: any) => String(x?.id || '').startsWith('region'))?.short_code)
        .replace(/^us-/, '')
        .toUpperCase();
      const zipCode = pickString(context.find((x: any) => String(x?.id || '').startsWith('postcode'))?.text);
      const number = pickString(feature?.address);
      const streetName = pickString(feature?.text);
      const streetAddress = pickString(
        [number, streetName].filter(Boolean).join(' '),
        pickString(feature?.place_name).split(',')[0],
      );
      const label = pickString(feature?.place_name, streetAddress);
      if (!label) return null;
      return {
        id: pickString(feature?.id, label),
        label,
        streetAddress,
        city,
        state,
        zipCode,
      };
    })
    .filter((x: AddressSuggestion | null): x is AddressSuggestion => Boolean(x));
}
