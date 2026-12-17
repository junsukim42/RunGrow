import { Platform } from 'react-native';
import { createMemoryDb } from './db/memoryDb';
import { createSqliteDb } from './db/sqliteDb';
import { createMockRecorder } from './mocks/mockRecorder';
import { createMockSocial } from './mocks/mockSocial';
import { createNativeRecorder } from './nativeRecorder';
import { isSupabaseConfigured } from './supabase/client';
import { createSupabaseBackend } from './supabase/supabaseBackend';
import { createSupabaseSocial } from './supabase/supabaseSocial';
import { createSyncQueue, type SyncQueue } from './sync/syncQueue';

const recorder = createNativeRecorder() ?? createMockRecorder();
// 웹의 SQLite는 아직 알파라서 메모리 저장소를 쓴다.
const db = Platform.OS === 'web' ? createMemoryDb() : createSqliteDb();
// 서버가 없으면 업로드하지 않는다. 가짜 백엔드로 보내면 기록이 '업로드 완료'로 잘못 표시된다.
const syncQueue: SyncQueue = isSupabaseConfigured
  ? createSyncQueue(db, createSupabaseBackend())
  : { async flush() { return { synced: [], failed: [] }; }, async pull() { return 0; } };
const social = isSupabaseConfigured ? createSupabaseSocial() : createMockSocial();

export const services = { recorder, db, syncQueue, social };
export type Services = typeof services;
