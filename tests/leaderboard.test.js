const { bootGame } = require('./helpers/memoryDb');

function jsonResponse(data, status = 200) {
  return Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(data)) });
}

describe('world leaderboard service', () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; delete global.fetch; });

  test('is disabled without Supabase keys', async () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    await bootGame();
    const service = require('../src/services/WorldLeaderboardService');
    expect(service.isWorldLeaderboardConfigured()).toBe(false);
    await expect(service.joinWorldLeaderboard('A', 10)).rejects.toThrow('не подключён');
    await expect(service.getWorldLeaderboard('A', 10)).rejects.toThrow('Сначала подключись');
  });

  test('join creates a guest session, syncs XP and stores the joined flag', async () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co/';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    const db = await bootGame();
    const calls = [];
    global.fetch = jest.fn((url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/auth/v1/signup')) return jsonResponse({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user: { id: 'u1' } });
      if (url.includes('/rpc/sync_world_reputation')) return jsonResponse(null);
      if (url.includes('world_badges')) return jsonResponse([]);
      if (url.includes('player_id=eq.u1')) return jsonResponse([{ player_id: 'u1', place: 3 }]);
      return jsonResponse([{ player_id: 'x', place: 1 }]);
    });
    const service = require('../src/services/WorldLeaderboardService');
    const result = await service.joinWorldLeaderboard('Sana', 123.9);
    expect(result.me).toMatchObject({ place: 3 });
    const rpc = calls.find((c) => c.url.includes('sync_world_reputation'));
    expect(rpc.url).toBe('https://example.supabase.co/rest/v1/rpc/sync_world_reputation');
    expect(JSON.parse(rpc.options.body)).toEqual({ p_display_name: 'Sana', p_reputation: 123 });
    expect(rpc.options.headers).toMatchObject({ Authorization: 'Bearer tok', apikey: 'anon-key' });
    expect(await service.isWorldLeaderboardJoined()).toBe(true);
    const stored = JSON.parse((await db.getFirstAsync("SELECT value FROM app_settings WHERE key = 'world_leaderboard_auth'")).value);
    expect(stored).toMatchObject({ access_token: 'tok', user_id: 'u1' });
  });

  test('server errors are surfaced with the server message', async () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    await bootGame();
    global.fetch = jest.fn(() => jsonResponse({ msg: 'Anonymous sign-ins are disabled' }, 422));
    const service = require('../src/services/WorldLeaderboardService');
    await expect(service.joinWorldLeaderboard('A', 1)).rejects.toThrow('Anonymous sign-ins are disabled');
  });
});
