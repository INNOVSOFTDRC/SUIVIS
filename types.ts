export enum Decision {
  Accepted = "Accepté Jésus",
  AlreadyAccepted = "Déjà accepté Jésus Christ",
  NoPosition = "Pas de position",
}

export enum SoulStatus {
  Met = "Rencontré",
  Absent = "Absent",
  Busy = "Occupé",
}

export interface Soul {
  id: string;
  createdAt: string; // ISO string
  fullName: string;
  address: string;
  phone: string;
  homeChurch: string;
  decision: Decision;
}

export interface Availability {
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
  sunday: boolean;
}

export interface Evangelist {
  id: string; // Firebase Auth UID
  fullName: string;
  whatsappNumber: string;
  address: string; // Evangelist's home address
  email: string; // Stored for display/reference
  availability?: Availability; // Optional weekly availability
  lastAvailabilityUpdate?: string; // ISO string of last update
}

export interface OutreachEntry {
  soulId: string;
  status: SoulStatus;
  story: string;
}

export interface Report {
  id: string;
  date: string; // ISO string
  evangelists: string[];
  outreachEntries: OutreachEntry[];
  generalComment: string;
}

export type View = 
  | { type: 'DASHBOARD' }
  | { type: 'REPORTS_LIST' }
  | { type: 'REPORT_FORM'; reportId?: string }
  | { type: 'REPORT_DETAIL'; reportId: string }
  | { type: 'SOULS_LIST' }
  | { type: 'SOUL_FORM'; soulId?: string }
  | { type: 'SOUL_DETAIL'; soulId: string }
  | { type: 'EVANGELISTS_LIST' } // New view for listing evangelists
  | { type: 'EVANGELIST_AVAILABILITY_FORM'; evangelistId: string }; // New view for evangelist availability