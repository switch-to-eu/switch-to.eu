// Per option: true is yes, false is no, missing is not answered. Old votes can hold a list.
export type Availability = Record<string, boolean | string[]>;

// Client-side: what gets encrypted as poll structure (admin writes only)
export interface EncryptedPollStructure {
  title: string;
  description?: string;
  location?: string;
  dates: string[]; // "2027-01-12", a local calendar date
  fixedDuration?: number; // Hours, the same for all start times
  selectedStartTimes?: string[]; // ["09:00", "16:30"]
  allowHourSelection?: boolean;
}

// Client-side: what gets encrypted per vote (each participant writes their own)
export interface EncryptedVoteData {
  name: string;
  availability: Availability;
}

export interface Participant extends EncryptedVoteData {
  id: string;
  version: number;
}

export interface DecryptedPoll extends EncryptedPollStructure {
  id: string;
  participants: Participant[];
  createdAt: string;
  expiresAt: string;
  version: number;
}
