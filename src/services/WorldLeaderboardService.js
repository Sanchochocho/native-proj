import { getDatabase } from '../database/connection';

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
const AUTH_STORAGE_KEY = 'world_leaderboard_auth';
const JOINED_STORAGE_KEY = 'world_leaderboard_joined';
const REQUEST_TIMEOUT_MS = 8000;

export function isWorldLeaderboardConfigured() {
  return Boolean(supabaseUrl && supabaseKey);
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${supabaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { apikey: supabaseKey, 'Content-Type': 'application/json', ...options.headers },
    });
    const body = await response.text();
    let data = null;
    try { data = body ? JSON.parse(body) : null; } catch (_) { data = null; }
    if (!response.ok) throw new Error(data?.msg || data?.message || data?.error_description || `HTTP ${response.status}`);
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Сервер рейтинга долго не отвечает. Попробуй ещё раз.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function readStoredAuth() {
  const row = await getDatabase().getFirstAsync('SELECT value FROM app_settings WHERE key = ?', AUTH_STORAGE_KEY);
  if (!row?.value) return null;
  try { return JSON.parse(row.value); } catch (_) { return null; }
}

async function storeAuth(session) {
  const value = JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    user_id: session.user?.id,
    expires_at: Date.now() + (Number(session.expires_in) || 3600) * 1000,
  });
  await getDatabase().runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', AUTH_STORAGE_KEY, value
  );
  return JSON.parse(value);
}

async function getAuthSession() {
  if (!isWorldLeaderboardConfigured()) throw new Error('Мировой рейтинг пока не подключён. Нужны ключи Supabase в .env.');
  const stored = await readStoredAuth();
  if (stored?.access_token && stored?.user_id && stored.expires_at > Date.now() + 60_000) return stored;

  let session = null;
  if (stored?.refresh_token) {
    try {
      session = await request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: JSON.stringify({ refresh_token: stored.refresh_token }),
      });
    } catch (_) { session = null; }
  }
  if (!session?.access_token) {
    session = await request('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ data: {} }) });
  }
  if (!session?.access_token || !session?.user?.id) throw new Error('Supabase не создал гостевой профиль. Проверь Anonymous Sign-Ins в настройках Auth.');
  return storeAuth(session);
}

async function authedRequest(path, session, options = {}) {
  return request(path, {
    ...options,
    headers: { Authorization: `Bearer ${session.access_token}`, Prefer: 'return=representation', ...options.headers },
  });
}

export async function syncWorldReputation(nickname, reputation) {
  const session = await getAuthSession();
  await authedRequest('/rest/v1/rpc/sync_world_reputation', session, {
    method: 'POST',
    body: JSON.stringify({ p_display_name: nickname || 'Player', p_reputation: Math.max(0, Math.floor(Number(reputation) || 0)) }),
  });
}

async function readWorldLeaderboard(session) {
  const headers = { Authorization: `Bearer ${session.access_token}` };
  const [leaders, me, badges] = await Promise.all([
    request('/rest/v1/world_leaderboard?select=player_id,display_name,reputation,place,updated_at&order=place.asc&limit=50', { headers }),
    request(`/rest/v1/world_leaderboard?select=player_id,display_name,reputation,place,updated_at&player_id=eq.${session.user_id}&limit=1`, { headers }),
    request(`/rest/v1/world_badges?select=badge_code,week_start,earned_at&player_id=eq.${session.user_id}&order=earned_at.desc`, { headers }),
  ]);
  return { leaders: leaders || [], me: me?.[0] || null, badges: badges || [] };
}

export async function isWorldLeaderboardJoined() {
  const row = await getDatabase().getFirstAsync('SELECT value FROM app_settings WHERE key = ?', JOINED_STORAGE_KEY);
  return row?.value === 'true';
}

export async function joinWorldLeaderboard(nickname, reputation) {
  const session = await getAuthSession();
  await syncWorldReputation(nickname, reputation);
  await getDatabase().runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', JOINED_STORAGE_KEY, 'true');
  return readWorldLeaderboard(session);
}

export async function getWorldLeaderboard(nickname, reputation) {
  if (!await isWorldLeaderboardJoined()) throw new Error('Сначала подключись к мировому рейтингу.');
  const session = await getAuthSession();
  await syncWorldReputation(nickname, reputation);
  return readWorldLeaderboard(session);
}

export async function leaveWorldLeaderboard() {
  const session = await getAuthSession();
  await authedRequest('/rest/v1/rpc/leave_world_leaderboard', session, { method: 'POST', body: '{}' });
  await getDatabase().runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', JOINED_STORAGE_KEY, 'false');
}
