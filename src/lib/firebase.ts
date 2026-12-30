import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AUDIENCES, type AudienceName, type GlobalGuides, type SavedBuildRecord } from '../types/newsletter';
import { parseMiddlewareBuildResponse } from '../utils/middlewareResponse';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationTypeValue = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationTypeValue;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationTypeValue,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadGlobalGuidesFromCloud(
  uid: string
): Promise<GlobalGuides | null> {
  const path = `globalGuides/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'globalGuides', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      styleGuide: String(data.styleGuide || '').slice(0, 12000),
      layoutGuide: String(data.layoutGuide || '').slice(0, 12000),
      audienceVoices: {
        'Morning Report': String(data.audienceMorningReport || '').slice(0, 4000),
        'Page Six': String(data.audiencePageSix || '').slice(0, 4000),
        'California Morning Report': String(data.audienceCalifornia || '').slice(0, 4000),
        Sports: String(data.audienceSports || '').slice(0, 4000),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGlobalGuidesToCloud(
  uid: string,
  guides: GlobalGuides
): Promise<void> {
  const path = `globalGuides/${uid}`;
  try {
    const ref = doc(db, 'globalGuides', uid);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      styleGuide: guides.styleGuide.slice(0, 12000),
      layoutGuide: guides.layoutGuide.slice(0, 12000),
      audienceMorningReport: guides.audienceVoices['Morning Report'].slice(0, 4000),
      audiencePageSix: guides.audienceVoices['Page Six'].slice(0, 4000),
      audienceCalifornia: guides.audienceVoices['California Morning Report'].slice(0, 4000),
      audienceSports: guides.audienceVoices.Sports.slice(0, 4000),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function chunkString(str: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks;
}

export async function saveBuildToCloud(
  uid: string,
  record: SavedBuildRecord
): Promise<void> {
  const safeId =
    (record.id || record.editionId || record.buildId)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 120) || `build-${Date.now()}`;
  const path = `editions/${safeId}`;
  try {
    const ref = doc(db, 'editions', safeId);
    const existing = await getDoc(ref);
    const serialized = chunkString(JSON.stringify(record.response), 2500).slice(0, 20);
    const safeAudience: AudienceName = AUDIENCES.includes(record.audience)
      ? record.audience
      : 'Morning Report';

    await setDoc(ref, {
      ownerId: uid,
      topicName: (record.topicName || record.editionId || 'Untitled Build').slice(0, 200),
      audience: safeAudience,
      editorPrompt: (record.editorPrompt || '').slice(0, 4000),
      articleUrls: (record.articleUrls || []).slice(0, 15).map((u) => String(u).slice(0, 500)),
      subjectLine: (record.editionId || safeId).slice(0, 300),
      preheader: (record.buildId || safeId).slice(0, 400),
      heroHeadline: (record.topicName || record.editionId || 'Build').slice(0, 300),
      heroSubhead: (record.response?.visualPlan?.scenes?.[0]?.motionSummary || record.response?.status || '').slice(0, 600),
      leadBody: serialized,
      pullQuote: '',
      quickHits: (record.response?.warnings || []).slice(0, 12).map((w) => String(w).slice(0, 500)),
      signOff: (record.response?.status || 'built').slice(0, 600),
      emailHtml: (record.webIndexHtml || '').slice(0, 240000),
      status: record.status || 'ready',
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listBuildsFromCloud(uid: string): Promise<SavedBuildRecord[]> {
  const path = 'editions';
  try {
    const q = query(
      collection(db, 'editions'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const results: SavedBuildRecord[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      const updated = data.updatedAt?.toDate
        ? data.updatedAt.toDate().toISOString()
        : new Date().toISOString();
      const joined = Array.isArray(data.leadBody) ? data.leadBody.join('') : '';
      const parsed = parseMiddlewareBuildResponse(joined);
      if (!parsed.ok) continue;
      const safeAudience: AudienceName = AUDIENCES.includes(data.audience as AudienceName)
        ? (data.audience as AudienceName)
        : 'Morning Report';
      results.push({
        id: d.id,
        buildId: parsed.data.buildId,
        editionId: parsed.data.editionId,
        audience: safeAudience,
        topicName: String(data.topicName || parsed.data.topicName || parsed.data.editionId),
        editorPrompt: String(data.editorPrompt || ''),
        articleUrls: Array.isArray(data.articleUrls) ? data.articleUrls : [],
        status: data.status || 'ready',
        response: parsed.data,
        webIndexHtml: typeof data.emailHtml === 'string' && data.emailHtml ? data.emailHtml : undefined,
        updatedAt: updated,
      });
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteEditionFromCloud(editionId: string): Promise<void> {
  const path = `editions/${editionId}`;
  try {
    await deleteDoc(doc(db, 'editions', editionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
