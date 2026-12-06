import Constants from 'expo-constants';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, type Auth, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';

type FirebaseServices = { app: FirebaseApp; auth: Auth; db: Firestore };

let services: FirebaseServices | null = null;

const readConfig = () => {
  const extra = (Constants.expoConfig?.extra ?? {}) as {
    firebase?: Record<string, string>;
    outletId?: string;
  };
  return {
    firebase: {
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? extra.firebase?.apiKey ?? '',
      authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? extra.firebase?.authDomain ?? '',
      projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? extra.firebase?.projectId ?? '',
      appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? extra.firebase?.appId ?? '',
    },
    outletId: process.env.EXPO_PUBLIC_OUTLET_ID ?? extra.outletId ?? 'kemang',
  };
};

export const outletId = (): string => readConfig().outletId;

export function getFirebase(): FirebaseServices | null {
  const { firebase } = readConfig();
  if (!firebase.apiKey || !firebase.projectId || !firebase.appId) return null;
  if (services) return services;
  const app = getApps().length ? getApps()[0]! : initializeApp(firebase);
  services = { app, auth: getAuth(app), db: getFirestore(app) };
  return services;
}

export const isCloudConfigured = (): boolean => getFirebase() !== null;

export async function supervisorLogin(email: string, password: string): Promise<void> {
  const fb = getFirebase();
  if (!fb) throw new Error('Firebase belum dikonfigurasi (.env).');
  await signInWithEmailAndPassword(fb.auth, email, password);
}

export function getSupervisorUser(): User | null {
  const fb = getFirebase();
  return fb?.auth.currentUser ?? null;
}

export function onSupervisorAuthChange(cb: (user: User | null) => void): () => void {
  const fb = getFirebase();
  if (!fb) return () => {};
  return onAuthStateChanged(fb.auth, cb);
}

export async function pushBatch(
  writes: { collectionPath: string; docId: string; data: Record<string, unknown> }[],
): Promise<void> {
  const fb = getFirebase();
  if (!fb) throw new Error('Firebase belum dikonfigurasi (.env).');
  const batch = writeBatch(fb.db);
  for (const w of writes) {
    batch.set(doc(fb.db, w.collectionPath, w.docId), w.data, { merge: true });
  }
  await batch.commit();
}

export async function pullCollectionOnce(collectionPath: string, maxDocs = 500): Promise<Record<string, unknown>[]> {
  const fb = getFirebase();
  if (!fb) return [];
  const snap = await getDocs(query(collection(fb.db, collectionPath), limit(maxDocs)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
