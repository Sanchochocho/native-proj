import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useGameStore } from '../store/gameStore';

const CHECK_MS = 10 * 1000;

// Current time for countdowns, updated every few seconds and as soon as the
// app returns to the foreground.
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, CHECK_MS);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') tick(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);
  return now;
}

// Mounted once for the whole app: replaces missions when their 24 h / 168 h
// run out, even if the player never leaves the app.
export function QuestClock() {
  const now = useNow();
  const refreshQuests = useGameStore((s) => s.refreshQuests);
  useEffect(() => { Promise.resolve(refreshQuests()).catch(() => {}); }, [now, refreshQuests]);
  return null;
}
