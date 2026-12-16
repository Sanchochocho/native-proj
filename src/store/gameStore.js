import { create } from 'zustand';
import { initializeDatabase } from '../database/init';
import { getDatabase } from '../database/connection';
import { loadGameData } from '../repositories/GameRepository';
import { createProfile, updateNickname, setDefaultMember } from '../repositories/ProfileRepository';
import { ensureQuests, loadQuests } from '../services/QuestService';
import { questsNeedRefresh } from '../quests/catalog';
import { ACHIEVEMENTS } from '../utils/constants';
import { purchaseItem as purchaseItemService, equipItem as equipItemService, unequipItem as unequipItemService } from '../services/ShopService';
import { saveSetting, saveArcadeDifficulty, resetGameData } from '../services/SettingsService';
import { rewardArcadeRun } from '../services/ArcadeService';
import { pullCharacters as pullCharactersService } from '../services/GachaService';
import { claimDailyClubVisit as claimDailyClubVisitService, finishMemberMoodGame, loadMemberCare, performMemberCare, purchaseCareFood } from '../services/ClubCareService';

export const useGameStore = create((set, get) => ({
  booting: true,
  initialized: false,
  busy: false,
  error: null,
  profile: null,
  club: null,
  gacha: null,
  members: [],
  quests: [],
  items: [],
  inventory: [],
  achievements: [],
  activity: [],
  transactions: [],
  arcadeSessions: [],
  arcadeRecords: {},
  arcadeDifficulty: 'easy',
  missionToasts: [],
  toastsOnHold: false,
  care: [],
  foodStock: [],
  dailyCheckinClaimed: false,
  settings: { sound: true, reducedAnimations: false, reminders: false },

  boot: async () => {
    try {
      await initializeDatabase();
      const profile = await getDatabase().getFirstAsync('SELECT * FROM app_profile WHERE id = 1');
      if (profile) await ensureQuests();
      const data = await loadGameData();
      set({ ...data, initialized: true, booting: false, error: null });
    } catch (error) {
      set({ booting: false, error: error.message || 'Не удалось открыть локальную базу данных.' });
    }
  },

  refresh: async () => {
    try {
      const data = await loadGameData();
      set({ ...data, error: null });
    } catch (error) {
      set({ error: error.message || 'Не удалось обновить данные.' });
      throw error;
    }
  },

  // New missions appear while the app is open too: called by useQuestClock.
  refreshQuests: async () => {
    if (!get().profile || get().busy || !questsNeedRefresh(get().quests)) return;
    set({ busy: true });
    try {
      await ensureQuests();
      set({ quests: await loadQuests() });
    } finally {
      set({ busy: false });
    }
  },

  // Queues pop-ups for missions completed by the last action.
  announceMissions: (reports) => {
    const toasts = [reports].flat().filter(Boolean).flatMap((report) => [
      ...report.completed.map((quest) => ({ kind: 'quest', key: `quest-${quest.id}`, ...quest })),
      ...(report.levelUp ? [{ kind: 'level', key: `level-${report.levelUp}`, level: report.levelUp }] : []),
      ...report.newlyUnlocked.map((code) => ({
        kind: 'achievement', key: `achievement-${code}`, title: ACHIEVEMENTS.find((item) => item.code === code)?.title || code,
      })),
    ]);
    if (toasts.length) set((state) => ({ missionToasts: [...state.missionToasts, ...toasts] }));
  },

  dismissMissionToast: () => set((state) => ({ missionToasts: state.missionToasts.slice(1) })),

  // Full-screen modals cover the pop-ups, so they wait until the modal closes.
  holdMissionToasts: (toastsOnHold) => set({ toastsOnHold }),

  refreshCare: async () => {
    const memberCare = await loadMemberCare();
    set({ care: memberCare.care, foodStock: memberCare.foodStock, dailyCheckinClaimed: memberCare.dailyCheckinClaimed });
  },

  finishOnboarding: async (nickname, memberId) => {
    set({ busy: true });
    try {
      await createProfile(nickname, memberId);
      await get().refresh();
    } finally {
      set({ busy: false });
    }
  },

  changeNickname: async (nickname) => {
    await updateNickname(nickname);
    await get().refresh();
  },

  chooseDefaultMember: async (memberId) => {
    await setDefaultMember(memberId);
    await get().refresh();
  },

  playArcade: async (run) => {
    set({ busy: true });
    try {
      const result = await rewardArcadeRun(run);
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  claimDailyClubVisit: async () => {
    set({ busy: true });
    try {
      const result = await claimDailyClubVisitService();
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  careForMember: async (memberId, action, foodId = null) => {
    set({ busy: true });
    try {
      const result = await performMemberCare(memberId, action, foodId);
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  buyCareFood: async (foodId, quantity = 1) => {
    set({ busy: true });
    try {
      const result = await purchaseCareFood(foodId, quantity);
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  finishMoodGame: async (memberId, gameId, score, maxScore) => {
    set({ busy: true });
    try {
      const result = await finishMemberMoodGame(memberId, gameId, score, maxScore);
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  pullCharacters: async (count = 1) => {
    set({ busy: true });
    try {
      const result = await pullCharactersService(count);
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  buyItem: async (id) => {
    set({ busy: true });
    try {
      const result = await purchaseItemService(id);
      await get().refresh();
      get().announceMissions(result.missions);
      return result;
    } finally {
      set({ busy: false });
    }
  },

  equipItem: async (id, memberId) => {
    set({ busy: true });
    try {
      const result = await equipItemService(id, memberId);
      await get().refresh();
      get().announceMissions(result.missions);
    } finally {
      set({ busy: false });
    }
  },

  unequipItem: async (id) => {
    set({ busy: true });
    try {
      await unequipItemService(id);
      await get().refresh();
    } finally {
      set({ busy: false });
    }
  },

  changeSetting: async (key, value) => {
    await saveSetting(key, value);
    set((state) => ({ settings: { ...state.settings, [key]: Boolean(value) } }));
  },

  setArcadeDifficulty: async (difficulty) => {
    const previous = get().arcadeDifficulty;
    set({ arcadeDifficulty: difficulty });
    try {
      await saveArcadeDifficulty(difficulty);
    } catch (error) {
      set({ arcadeDifficulty: previous });
      throw error;
    }
  },

  resetProgress: async () => {
    await resetGameData();
    await get().refresh();
  },
}));
