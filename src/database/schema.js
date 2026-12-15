export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  instrument TEXT NOT NULL,
  bond_points INTEGER NOT NULL DEFAULT 0 CHECK (bond_points >= 0),
  is_unlocked INTEGER NOT NULL DEFAULT 0 CHECK (is_unlocked IN (0, 1))
);
CREATE TABLE IF NOT EXISTS app_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nickname TEXT NOT NULL,
  selected_member_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (selected_member_id) REFERENCES members(id)
);
CREATE TABLE IF NOT EXISTS club_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
  total_completed_quests INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS member_care (
  member_id TEXT PRIMARY KEY,
  hunger INTEGER NOT NULL DEFAULT 75 CHECK (hunger BETWEEN 0 AND 100),
  energy INTEGER NOT NULL DEFAULT 75 CHECK (energy BETWEEN 0 AND 100),
  mood INTEGER NOT NULL DEFAULT 75 CHECK (mood BETWEEN 0 AND 100),
  hunger_updated_at TEXT NOT NULL,
  energy_updated_at TEXT NOT NULL,
  mood_updated_at TEXT NOT NULL,
  last_fed_date TEXT,
  last_rested_date TEXT,
  last_played_date TEXT,
  mood_games_played INTEGER NOT NULL DEFAULT 0 CHECK (mood_games_played >= 0),
  mood_games_date TEXT,
  FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS care_food_stock (
  food_id TEXT PRIMARY KEY,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0)
);
CREATE TABLE IF NOT EXISTS club_checkins (
  local_date TEXT PRIMARY KEY,
  claimed_at TEXT NOT NULL,
  coins_awarded INTEGER NOT NULL DEFAULT 5
);
CREATE TABLE IF NOT EXISTS quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  quest_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  reward_xp INTEGER NOT NULL,
  reward_coins INTEGER NOT NULL,
  focus_member_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (focus_member_id) REFERENCES members(id)
);
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  required_level INTEGER NOT NULL DEFAULT 1,
  asset_key TEXT NOT NULL,
  target_type TEXT NOT NULL,
  slot TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id TEXT NOT NULL UNIQUE,
  equipped_member_id TEXT,
  acquired_at TEXT NOT NULL,
  is_equipped INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (item_id) REFERENCES items(id),
  FOREIGN KEY (equipped_member_id) REFERENCES members(id)
);
CREATE TABLE IF NOT EXISTS unlocked_achievements (
  achievement_code TEXT PRIMARY KEY,
  unlocked_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS daily_activity (
  local_date TEXT PRIMARY KEY,
  completed_count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  related_id TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS arcade_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_code TEXT NOT NULL,
  linked_quest_id INTEGER REFERENCES quests(id) ON DELETE SET NULL,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  difficulty TEXT NOT NULL DEFAULT 'easy',
  local_date TEXT NOT NULL,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  coins_awarded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS quest_focus_sessions (
  quest_id INTEGER PRIMARY KEY,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
  required_seconds INTEGER NOT NULL CHECK (required_seconds > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (quest_id) REFERENCES quests(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_focus_session
  ON quest_focus_sessions(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_arcade_sessions_date ON arcade_sessions(local_date);
CREATE INDEX IF NOT EXISTS idx_quests_local_date ON quests(local_date);
CREATE INDEX IF NOT EXISTS idx_quests_status ON quests(status);
CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at);
`;
