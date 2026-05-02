import type { OperationsProperty, PropertyDraft, PropertyUseCaseId } from './types';

export const INITIAL_OPERATIONS_PROPERTIES: OperationsProperty[] = [];

export const PROPERTY_USE_CASE_OPTIONS: { id: PropertyUseCaseId; label: string }[] = [
  { id: 'realtor', label: 'Active Listing' },
  { id: 'flipper', label: 'Fix & Flip / Rehab' },
  { id: 'rental', label: 'Long-Term Rental' },
  { id: 'shortTerm', label: 'Short-Term / Vacation' },
  { id: 'other', label: 'Other' },
];

export const PROPERTY_USE_CASE_LABEL: Record<PropertyUseCaseId, string> = Object.fromEntries(
  PROPERTY_USE_CASE_OPTIONS.map((x) => [x.id, x.label]),
) as Record<PropertyUseCaseId, string>;

export const EMPTY_PROPERTY_DRAFT: PropertyDraft = {
  name: '',
  address: '',
  streetAddress: '',
  city: '',
  state: '',
  zipCode: '',
  unitApt: '',
  status: '',
  propertyType: '',
  photos: '',
  beds: '',
  baths: '',
  sqft: '',
  notes: '',
  listingPrice: '',
  listingStatus: '',
  capRate: '',
  cashFlow: '',
  rehabBudget: '',
  arv: '',
  unitCount: '',
  occupancy: '',
  tenantProfile: '',
};
