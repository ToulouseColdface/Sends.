const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const {
  DEFAULT_PROFILE,
  DEFAULT_EVENTS,
  DEFAULT_FAVORITES,
  DEFAULT_FOLLOWS
} = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'sends.db');

let SQL = null;
let db = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function persist() {
  if (!db) return;
  ensureDataDir();
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpFile = `${DB_FILE}-tmp`;
  fs.writeFileSync(tmpFile, buffer);
  fs.renameSync(tmpFile, DB_FILE);
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function execute(sql, params = [], shouldPersist = true) {
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
  if (shouldPersist) {
    persist();
  }
}

function createSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      publisher_type TEXT NOT NULL CHECK(publisher_type IN ('official', 'org', 'student')),
      publisher_name TEXT NOT NULL,
      audience TEXT NOT NULL,
      needs_registration INTEGER NOT NULL DEFAULT 1,
      reg_start TEXT DEFAULT '',
      reg_end TEXT DEFAULT '',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      location TEXT DEFAULT '',
      description TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 0,
      publish_token TEXT DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_interactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_key TEXT NOT NULL DEFAULT 'default',
      interaction_type TEXT NOT NULL CHECK(interaction_type IN ('favorite', 'follow', 'history')),
      target_id TEXT NOT NULL,
      reminder_enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      UNIQUE(user_key, interaction_type, target_id)
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_key TEXT PRIMARY KEY,
      nickname TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#202124',
      college TEXT NOT NULL,
      grade TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      reminder_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_views ON events(views DESC);
    CREATE INDEX IF NOT EXISTS idx_events_dates ON events(start_date, end_date);
    CREATE INDEX IF NOT EXISTS idx_comments_event ON comments(event_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_interactions_lookup ON user_interactions(user_key, interaction_type);
  `);
}

function seedDatabase() {
  const nowIso = new Date().toISOString();

  // Seed default user profile
  execute(
    `INSERT OR REPLACE INTO user_profiles (user_key, nickname, avatar_color, college, grade, bio, reminder_enabled, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      DEFAULT_PROFILE.user_key,
      DEFAULT_PROFILE.nickname,
      DEFAULT_PROFILE.avatar_color,
      DEFAULT_PROFILE.college,
      DEFAULT_PROFILE.grade,
      DEFAULT_PROFILE.bio,
      DEFAULT_PROFILE.reminder_enabled,
      nowIso
    ],
    false
  );

  // Seed 10 campus events & comments
  for (const evt of DEFAULT_EVENTS) {
    execute(
      `INSERT INTO events (
        id, title, category, publisher_type, publisher_name, audience,
        needs_registration, reg_start, reg_end, start_date, end_date,
        location, description, views, publish_token, is_sample, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        evt.id,
        evt.title,
        evt.category,
        evt.publisher_type,
        evt.publisher_name,
        evt.audience,
        evt.needs_registration,
        evt.reg_start || '',
        evt.reg_end || '',
        evt.start_date,
        evt.end_date,
        evt.location || '',
        evt.description,
        evt.views,
        '',
        evt.is_sample,
        evt.created_at
      ],
      false
    );

    for (const cmt of evt.comments || []) {
      execute(
        `INSERT INTO comments (id, event_id, nickname, content, created_at) VALUES (?, ?, ?, ?, ?)`,
        [cmt.id, evt.id, cmt.nickname, cmt.content, cmt.created_at],
        false
      );
    }
  }

  // Seed initial favorites so the 7-color timeline displays immediately
  DEFAULT_FAVORITES.forEach((eventId, idx) => {
    const ts = new Date(Date.now() - idx * 60000).toISOString();
    execute(
      `INSERT OR IGNORE INTO user_interactions (user_key, interaction_type, target_id, reminder_enabled, created_at)
       VALUES ('default', 'favorite', ?, 1, ?)`,
      [eventId, ts],
      false
    );
  });

  // Seed initial follows
  DEFAULT_FOLLOWS.forEach((publisherName, idx) => {
    const ts = new Date(Date.now() - idx * 60000).toISOString();
    execute(
      `INSERT OR IGNORE INTO user_interactions (user_key, interaction_type, target_id, reminder_enabled, created_at)
       VALUES ('default', 'follow', ?, 1, ?)`,
      [publisherName, ts],
      false
    );
  });

  persist();
}

function resetDatabase() {
  db.run(`
    DELETE FROM comments;
    DELETE FROM user_interactions;
    DELETE FROM events;
    DELETE FROM user_profiles;
  `);
  seedDatabase();
}

async function initDb() {
  ensureDataDir();
  SQL = await initSqlJs();

  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON;');
  createSchema();

  const countRow = queryOne('SELECT COUNT(*) AS cnt FROM events');
  const profileRow = queryOne("SELECT COUNT(*) AS cnt FROM user_profiles WHERE user_key = 'default'");

  if (!countRow || Number(countRow.cnt) === 0) {
    seedDatabase();
  } else if (!profileRow || Number(profileRow.cnt) === 0) {
    execute(
      `INSERT INTO user_profiles (user_key, nickname, avatar_color, college, grade, bio, reminder_enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        DEFAULT_PROFILE.user_key,
        DEFAULT_PROFILE.nickname,
        DEFAULT_PROFILE.avatar_color,
        DEFAULT_PROFILE.college,
        DEFAULT_PROFILE.grade,
        DEFAULT_PROFILE.bio,
        DEFAULT_PROFILE.reminder_enabled,
        new Date().toISOString()
      ]
    );
  } else {
    persist();
  }

  return { dbPath: DB_FILE };
}

module.exports = {
  initDb,
  queryAll,
  queryOne,
  execute,
  persist,
  resetDatabase,
  DB_FILE
};
