import { create } from 'zustand';
import { initializeDatabase } from '../database/init';
import { getDatabase } from '../database/connection';
import { loadGameData } from '../repositories/GameRepository';
import { createProfile, ensureDailyQuests, updateNickname, setDefaultMember } from '../repositories/ProfileRepository';
import { completeQuest as completeQuestService } from '../services/QuestService';
import { purchaseItem as purchaseItemService, equipItem as equipItemService, unequipItem as unequipItemService } from '../services/ShopService';
import { saveSetting, saveArcadeDifficulty, resetGameData } from '../services/SettingsService';
import { rewardArcadeRun } from '../services/ArcadeService';
import { pullCharacters as pullCharactersService } from '../services/GachaService';
import { startQuestFocusSession, recordQuestFocusSecond, cancelQuestFocusSession } from '../services/FocusSessionService';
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
  focusSessions: {},
  care: [],
  foodStock: [],
  dailyCheckinClaimed: false,
  settings: { sound: true, reducedAnimations: false, reminders: false },

  boot: async () => {
    try {
      await initializeDatabase();
      const profile = await getDatabase().getFirstAsync('SELECT * FROM app_profile WHERE id = 1');
      if (profile) await ensureDailyQuests(profile.selected_member_id);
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

  startQuestFocus: async (id) => {
    const session = await startQuestFocusSession(id);
    set((state) => ({ focusSessions: { ...state.focusSessions, [id]: session } }));
    return session;
  },

  recordFocusSecond: async (id) => {
    const session = await recordQuestFocusSecond(id);
    set((state) => ({ focusSessions: { ...state.focusSessions, [id]: session } }));
    return session;
  },

  cancelQuestFocus: async (id) => {
    await cancelQuestFocusSession(id);
    set((state) => {
      const focusSessions = { ...state.focusSessions };
      delete focusSessions[id];
      return { focusSessions };
    });
  },

  finishQuest: async (id, completion = {}) => {
    set({ busy: true });
    try {
      const reward = await completeQuestService(id, completion);
      await get().refresh();
      return reward;
    } finally {
      set({ busy: false });
    }
  },

  playArcade: async (run) => {
    set({ busy: true });
    try {
      const result = await rewardArcadeRun(run);
      await get().refresh();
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
      return result;
    } finally {
      set({ busy: false });
    }
  },

  equipItem: async (id, memberId) => {
    set({ busy: true });
    try {
      await equipItemService(id, memberId);
      await get().refresh();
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
    await get().refresh();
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
