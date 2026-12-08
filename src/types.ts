export type RoomCategory = 'solo' | 'shared' | 'bedspace';

export interface RoomType {
  name: string;
  details: string;
  price: number;
  openCount: number;
  category: RoomCategory;
}

export interface UploadedDoc {
  name: string;
  type: string;
  url: string;
}

export interface AccreditationLog {
  id: number;
  houseId?: number;
  status: string;
  reviewerName: string;
  note: string;
  createdAt: string;
}

export type AccreditationStatus =
  | 'Submitted'
  | 'Under review'
  | 'Inspection scheduled'
  | 'Accredited'
  | 'Needs changes';

export interface BoardingHouse {
  id: number;
  ownerId: number | null;
  isDemo: boolean;
  name: string;
  ownerName: string;
  contactNumber: string;
  address: string;
  landmark: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  accredited: boolean;
  accreditationRef: string;
  accreditationValidUntil: string;
  accreditationStatus: AccreditationStatus;
  inspectionDate: string;
  adminNotes: string;
  minPrice: number;
  maxPrice: number;
  roomsOpen: number;
  availabilityLabel: string;
  roomTypes: RoomType[];
  inclusions: string[];
  houseRules: string;
  ownerNote: string;
  houseType: 'Any' | 'Girls only' | 'Boys only';
  vibe: 'Quiet' | 'Social' | 'Calm';
  curfew: string;
  photos: string[];
  docs: UploadedDoc[];
  iconVariant: number;
  status: string;
  lastUpdated: string;
  createdAt: string;
  commentCount?: number;
  logs?: AccreditationLog[];
}

export interface CommentItem {
  id: number;
  houseId: number;
  studentName: string;
  studentProgram: string;
  tag: string;
  comment: string;
  createdAt: string;
}

export interface ProblemReport {
  id: number;
  house_id: number;
  house_name: string;
  reason: string;
  details: string;
  reporter_name: string;
  status: string;
  created_at: string;
}

export interface FilterState {
  search: string;
  minBudget: number;
  maxBudget: number;
  maxDistanceMeters: number;
  onlyOpen: boolean;
  roomTypes: RoomCategory[];
  inclusions: string[];
  houseType: 'Any' | 'Girls only' | 'Boys only';
  sortBy: 'near-campus' | 'cheapest' | 'open-rooms' | 'near-me';
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'student';
  phone: string;
}

export interface DemoAccount {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'admin';
  house_name: string | null;
}

export interface StudentState {
  name: string;
  program: string;
  visitedHouseIds: number[];
  contactedHouseIds: number[];
  savedHouseIds: number[];
  compareHouseIds: number[];
  kuyaOutfit: 'csu-green' | 'golden-sun' | 'midnight-blue' | 'crimson-scholar';
  quizDone: boolean;
  onboardingDone: boolean;
}

export type AppTab = 'explore' | 'map' | 'saved' | 'me';
export type PortalView = 'student' | 'owner' | 'admin';
