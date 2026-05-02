export type CommunityCategory =
  | 'Off-Market Properties'
  | 'Fix & Flip Opportunities'
  | 'Wholesaling Deals'
  | 'New Listings'
  | 'Rental Investing'
  | 'Short-Term Rentals'
  | 'BRRRR Strategy'
  | 'Orlando Real Estate Market'
  | 'Tampa Bay Real Estate'
  | 'Market Analysis & Trends'
  | 'Property Management'
  | 'Success Stories'
  | 'Q&A / Ask the Experts'
  | '1031 Exchanges'
  | 'Distressed Properties'
  | 'Foreclosures'
  | 'Tax Liens'
  | 'Probate Properties'
  | 'Scaling Your Portfolio'
  | 'Legal & Contracts';

export type CommunityVisibility = 'public' | 'restricted' | 'private';

export type Community = {
  id: string;
  name: string;
  category: CommunityCategory;
  visibility: CommunityVisibility;
  description: string;
  memberCount: number;
  joined: boolean;
  avatarUri: string;
  bannerUri: string;
};
