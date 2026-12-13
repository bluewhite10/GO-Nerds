import type { Timestamp } from 'firebase/firestore';

export interface DeveloperProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  skills: string[];
  avatarUrl: string;
  githubUrl: string;
  contributionsCount: number;
  isPublic: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
