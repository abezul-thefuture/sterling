/**
 * RealEstateAPI (realestateapi.com) — property enrichment with aggressive client-side caching.
 *
 * Design goals:
 * - Call the API only when cache is missing or older than 21 days (unless forceRefresh).
 * - Never rely on “always fetch on mount”; callers pass addresses explicitly when needed.
 * - On failure, fall back to SQLite cache when possible.
 *
 * Endpoint: POST https://api.realestateapi.com/v2/PropertySearch with `{ address, size: 1 }`
 * (single round-trip; Property Detail can be added later if richer fields are required).
 */

import * as SQLite from 'expo-sqlite';
import { Alert } from 'react-native';
import Constants from 'expo-constants';

const db = SQLite.openDatabaseSync('properties.db');

/** Dedicated cache table so legacy Zillow rows in `properties` are ignored. */
db.execSync(`
  CREATE TABLE IF NOT EXISTS reapi_property_cache (
    address TEXT PRIMARY KEY NOT NULL,
    apiData TEXT NOT NULL,
    lastUpdated INTEGER NOT NULL
  );
`);

const CACHE_TABLE = 'reapi_property_cache';
const TWENTY_ONE_DAYS_MS = 21 * 24 * 60 * 60 * 1000;
const API_BASE = 'https://api.realestateapi.com';

/** Single-flight map: same cache key + force flag won't trigger duplicate network calls. */
const inflightLoads = new Map<string, Promise<RealEstatePropertyData | null>>();

/**
 * Canonical SQLite/cache lookup key so minor spacing/casing differences still hit the same row.
 */
export function normalizeAddressForCacheKey(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function inflightDedupeKey(cacheKey: string, forceRefresh: boolean): string {
  return `${cacheKey}__${forceRefresh ? 'force' : 'cached'}`;
}

type ExpoExtra = {
  realEstateApiSecretKey?: string;
};

/** Normalized shape consumed by Operations UI (field names kept for drop-in replacement). */
export interface RealEstatePropertyData {
  beds: number;
  baths: number;
  yearBuilt: number;
  /** Market / automated valuation style estimate from API (`estimatedValue`). */
  zestimate: number;
  /** Monthly rent estimate (`suggestedRent` / `rentAmount`). */
  rentZestimate: number;
  sqft: number;
  propertyType: string;
  address: string;
}

/** @deprecated Use {@link RealEstatePropertyData}; kept for existing imports. */
export type ZillowPropertyData = RealEstatePropertyData;
/** @deprecated Alias kept for existing imports. */
export type ZillowData = RealEstatePropertyData;

type PropertySearchHit = {
  bedrooms?: number | string | null;
  bathrooms?: number | string | null;
  yearBuilt?: number | string | null;
  estimatedValue?: number | string | null;
  suggestedRent?: number | string | null;
  rentAmount?: number | string | null;
  squareFeet?: number | string | null;
  propertyType?: string | null;
  propertyUse?: string | null;
  address?: { address?: string | null } | null;
  mailAddress?: { address?: string | null } | null;
};

type PropertySearchResponse = {
  statusCode?: number;
  statusMessage?: string;
  data?: PropertySearchHit[];
};

function getSecretApiKey(): string {
  const extra = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;
  const key = String(extra.realEstateApiSecretKey ?? '').trim();
  return key;
}

function toPositiveNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function mapSearchHitToRow(hit: PropertySearchHit, fallbackAddress: string): RealEstatePropertyData {
  const displayAddress =
    hit.address?.address ?? hit.mailAddress?.address ?? fallbackAddress;

  return {
    address: String(displayAddress).trim() || fallbackAddress,
    beds: toPositiveNumber(hit.bedrooms),
    baths: toPositiveNumber(hit.bathrooms),
    yearBuilt: Math.round(toPositiveNumber(hit.yearBuilt)),
    zestimate: toPositiveNumber(hit.estimatedValue),
    rentZestimate: toPositiveNumber(hit.suggestedRent ?? hit.rentAmount),
    sqft: Math.round(toPositiveNumber(hit.squareFeet)),
    propertyType: String(hit.propertyType ?? hit.propertyUse ?? 'Unknown'),
  };
}

/**
 * Calls RealEstateAPI Property Search (single result). Uses secret key from `app.json` → `extra.realEstateApiSecretKey`.
 */
async function fetchPropertyViaSearch(address: string): Promise<RealEstatePropertyData | null> {
  const apiKey = getSecretApiKey();
  if (!apiKey) {
    console.warn(
      '[RealEstateAPI] Missing `expo.extra.realEstateApiSecretKey` — set it in app.json (never commit production secrets).',
    );
    return null;
  }

  const url = `${API_BASE}/v2/PropertySearch`;
  console.log('[RealEstateAPI] Calling API (PropertySearch, size=1):', address);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'x-api-key': apiKey,
    },
    body: JSON.stringify({
      address,
      size: 1,
      resultIndex: 0,
    }),
  });

  const json = (await response.json()) as PropertySearchResponse;

  if (!response.ok) {
    console.error('[RealEstateAPI] HTTP error', response.status, JSON.stringify(json).slice(0, 500));
    throw new Error(`RealEstateAPI request failed: HTTP ${response.status}`);
  }

  if (json.statusCode != null && json.statusCode !== 200) {
    console.error('[RealEstateAPI] statusCode', json.statusCode, json.statusMessage);
    throw new Error(json.statusMessage ?? `RealEstateAPI error: ${json.statusCode}`);
  }

  const hit = json.data?.[0];
  if (!hit) {
    console.log('[RealEstateAPI] No property match for address:', address);
    return null;
  }

  return mapSearchHitToRow(hit, address);
}

function readCacheRow(addressKey: string): { apiData: string; lastUpdated: number } | undefined {
  const row = db.getFirstSync(`SELECT apiData, lastUpdated FROM ${CACHE_TABLE} WHERE address = ?`, [
    addressKey,
  ]) as { apiData?: string; lastUpdated?: number } | undefined;
  if (!row?.apiData) return undefined;
  const lastUpdated = Number(row.lastUpdated ?? 0);
  return { apiData: String(row.apiData), lastUpdated };
}

/** Prefer normalized key; fall back to legacy raw row written before normalization existed. */
function readCachedEntry(cacheKey: string, legacyTrimmed: string) {
  let row = readCacheRow(cacheKey);
  if (!row && legacyTrimmed && legacyTrimmed !== cacheKey) {
    row = readCacheRow(legacyTrimmed);
  }
  return row;
}

function parseCachedPayload(apiData: string): RealEstatePropertyData | null {
  try {
    return JSON.parse(apiData) as RealEstatePropertyData;
  } catch {
    return null;
  }
}

/**
 * Returns cached property enrichment when fresh; otherwise calls RealEstateAPI at most once per 21 days per address.
 */
export async function getOrFetchPropertyData(
  address: string,
  forceRefresh: boolean = false,
): Promise<RealEstatePropertyData | null> {
  const safeAddress = String(address ?? '').trim();
  if (!safeAddress) return null;

  const cacheKey = normalizeAddressForCacheKey(safeAddress);
  const dedupeKey = inflightDedupeKey(cacheKey, forceRefresh);
  const existingFlight = inflightLoads.get(dedupeKey);
  if (existingFlight) {
    console.log('[RealEstateAPI] Reusing in-flight request:', cacheKey.slice(0, 56));
    return existingFlight;
  }

  const promise = loadPropertyDataOnce(safeAddress, cacheKey, forceRefresh);
  inflightLoads.set(dedupeKey, promise);
  promise.finally(() => inflightLoads.delete(dedupeKey));

  return promise;
}

async function loadPropertyDataOnce(
  safeAddress: string,
  cacheKey: string,
  forceRefresh: boolean,
): Promise<RealEstatePropertyData | null> {
  const now = Date.now();
  const existing = readCachedEntry(cacheKey, safeAddress);

  if (existing && !forceRefresh) {
    const ageMs = now - existing.lastUpdated;
    if (Number.isFinite(existing.lastUpdated) && ageMs < TWENTY_ONE_DAYS_MS) {
      const cached = parseCachedPayload(existing.apiData);
      if (cached) {
        console.log(
          `[RealEstateAPI] Using cached data (${(ageMs / (1000 * 60 * 60 * 24)).toFixed(1)} days old) -> ${cacheKey.slice(0, 56)}`,
        );
        return cached;
      }
    }
  }

  if (!forceRefresh && existing) {
    const stale = parseCachedPayload(existing.apiData);
    if (stale) {
      const ageMs = now - existing.lastUpdated;
      console.log(
        `[RealEstateAPI] Cache stale (${(ageMs / (1000 * 60 * 60 * 24)).toFixed(1)} days); refreshing -> ${cacheKey.slice(0, 56)}`,
      );
    }
  } else if (forceRefresh) {
    console.log('[RealEstateAPI] forceRefresh=true — calling API ->', cacheKey.slice(0, 56));
  }

  try {
    const data = await fetchPropertyViaSearch(safeAddress);

    if (data) {
      db.runSync(`INSERT OR REPLACE INTO ${CACHE_TABLE} (address, apiData, lastUpdated) VALUES (?, ?, ?)`, [
        cacheKey,
        JSON.stringify(data),
        now,
      ]);
      return data;
    }

    if (existing) {
      const stale = parseCachedPayload(existing.apiData);
      if (stale) {
        console.warn('[RealEstateAPI] API returned no match; using stale cache ->', cacheKey.slice(0, 56));
        return stale;
      }
    }

    console.warn('[RealEstateAPI] No data and no usable cache ->', cacheKey.slice(0, 56));
    Alert.alert('Property data', 'No property record was found for this address.');
    return null;
  } catch (error) {
    console.error('[RealEstateAPI] Fetch failed:', error);

    if (existing) {
      const stale = parseCachedPayload(existing.apiData);
      if (stale) {
        console.warn('[RealEstateAPI] Using cached data after API failure ->', cacheKey.slice(0, 56));
        return stale;
      }
    }

    Alert.alert('Property data', 'Could not refresh property details. Check your connection and try again.');
    return null;
  }
}

export function getLastUpdatedText(lastUpdated: number): string {
  const days = Math.floor((Date.now() - lastUpdated) / (1000 * 60 * 60 * 24));
  if (days <= 0) return 'Updated today';
  if (days === 1) return 'Updated yesterday';
  return `Updated ${days} days ago`;
}
