export type OperationsSubTab = 'properties' | 'requests';

export type PropertyUseCaseId =
  | 'realtor'
  | 'investor'
  | 'flipper'
  | 'manager'
  | 'rental'
  | 'shortTerm'
  | 'other';

export type OperationsProperty = {
  id: string;
  name: string;
  address: string;
  status?: string;
  useCases: PropertyUseCaseId[];
  propertyType?: string;
  notes?: string;
  beds?: number;
  baths?: number;
  sqft?: number;
  yearBuilt?: number;
  imageUrl?: string;
  updatedAt?: string;
};

export type PropertyDraft = {
  name: string;
  address: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  unitApt: string;
  status: string;
  propertyType: string;
  photos: string;
  beds: string;
  baths: string;
  sqft: string;
  notes: string;
  listingPrice: string;
  listingStatus: string;
  capRate: string;
  cashFlow: string;
  rehabBudget: string;
  arv: string;
  unitCount: string;
  occupancy: string;
  tenantProfile: string;
};
