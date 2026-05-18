import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anon) {
  console.warn('Supabase env not set. Copy .env.example to .env.local.');
}

export const supabase = createClient(url || '', anon || '');

export const SESSION_ID = import.meta.env.VITE_SESSION_ID || '2026-05-18-q2';
export const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'changeme';

/** 简单的本地状态：记住当前用户身份（避免每次刷新重新输名字） */
const STORAGE_KEY = 'dept-pulse-participant';

export interface LocalParticipant {
  id: string;
  display_name: string;
  group_id: number;
  is_group_leader: boolean;
}

export function saveLocal(p: LocalParticipant) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
}

export function loadLocal(): LocalParticipant | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function clearLocal() {
  localStorage.removeItem(STORAGE_KEY);
}
