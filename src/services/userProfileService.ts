import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { DeveloperProfile } from '../types/opencode';

const DEFAULT_AVATARS = [
  '/src/assets/images/avatar_dev_one_1797009338827.jpg',
  '/src/assets/images/avatar_dev_two_1797009339362.jpg',
  '/src/assets/images/avatar_dev_three_1797009338956.jpg',
];

export function sanitizeHandle(raw: string, fallbackUid: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  if (cleaned.length >= 2) return cleaned;
  return `dev_${fallbackUid.slice(0, 6)}`;
}

export async function ensureUserRecords(user: User): Promise<DeveloperProfile> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const profileRef = doc(db, 'profiles', uid);

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        email: (user.email || `${uid}@opencode.local`).slice(0, 254),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      return profileSnap.data() as DeveloperProfile;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Pessoa Desenvolvedora').slice(0, 80);
    const safeDisplayName = displayName.length >= 2 ? displayName : `${displayName} Dev`;
    const handle = sanitizeHandle(user.email?.split('@')[0] || safeDisplayName, uid);
    const fallbackAvatar = DEFAULT_AVATARS[uid.charCodeAt(0) % DEFAULT_AVATARS.length];
    const avatarUrl = user.photoURL && user.photoURL.length <= 500 ? user.photoURL : fallbackAvatar;

    const newProfile = {
      uid,
      displayName: safeDisplayName,
      handle,
      bio: 'Colaborando em projetos de código aberto no OpenCode.',
      skills: ['TypeScript', 'Open Source'],
      avatarUrl,
      githubUrl: '',
      contributionsCount: 0,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(profileRef, newProfile);
    const createdSnap = await getDoc(profileRef);
    return createdSnap.data() as DeveloperProfile;
  } catch (error) {
    return handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}
