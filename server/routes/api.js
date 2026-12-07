const express = require('express');
const crypto = require('crypto');
const { queryAll, queryOne, execute, resetDatabase, DB_FILE } = require('../db');

const router = express.Router();
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || 'sends2026';
const VALID_PUBLISHER_TYPES = new Set(['official', 'org', 'student']);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function formatDateTimeNow() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function mapEventRow(row, comments = undefined) {
  const mapped = {
    id: row.id,
    title: row.title,
    category: row.category,
    publisherType: row.publisher_type,
    publisherName: row.publisher_name,
    audience: row.audience,
    needsRegistration: Boolean(row.needs_registration),
    regStart: row.reg_start || '',
    regEnd: row.reg_end || '',
    startDate: row.start_date,
    endDate: row.end_date,
    location: row.location || '',
    description: row.description,
    views: Number(row.views || 0),
    isSample: Boolean(row.is_sample),
    hasPublishToken: Boolean(row.publish_token),
    createdAt: row.created_at,
    commentCount: row.comment_count !== undefined ? Number(row.comment_count) : undefined
  };
  if (comments !== undefined) {
    mapped.comments = comments.map((c) => ({
      id: c.id,
      eventId: c.event_id,
      nickname: c.nickname,
      content: c.content,
      createdAt: c.created_at
    }));
    mapped.commentCount = mapped.comments.length;
  }
  return mapped;
}

function mapProfileRow(row) {
  if (!row) {
    return {
      nickname: '访客同学',
      avatarColor: '#202124',
      college: '计算机科学与技术学院',
      grade: '2025 级',
      bio: '大道至简，把零散的校园活动收进一条清晰的时间轴。',
      reminderEnabled: true
    };
  }
  return {
    nickname: row.nickname,
    avatarColor: row.avatar_color || '#202124',
    college: row.college,
    grade: row.grade || '',
    bio: row.bio || '',
    reminderEnabled: Boolean(row.reminder_enabled)
  };
}

function getUserInteractionLists(userKey = 'default') {
  const favRows = queryAll(
    `SELECT target_id FROM user_interactions
     WHERE user_key = ? AND interaction_type = 'favorite'
     ORDER BY created_at DESC, id DESC`,
    [userKey]
  );
  const followRows = queryAll(
    `SELECT target_id FROM user_interactions
     WHERE user_key = ? AND interaction_type = 'follow'
     ORDER BY created_at DESC, id DESC`,
    [userKey]
  );
  const historyRows = queryAll(
    `SELECT target_id FROM user_interactions
     WHERE user_key = ? AND interaction_type = 'history'
     ORDER BY created_at DESC, id DESC
     LIMIT 40`,
    [userKey]
  );
  return {
    favorites: favRows.map((r) => r.target_id),
    follows: followRows.map((r) => r.target_id),
    history: historyRows.map((r) => r.target_id)
  };
}

function getAllEventsWithCommentCounts() {
  const rows = queryAll(`
    SELECT e.*, (SELECT COUNT(*) FROM comments c WHERE c.event_id = e.id) AS comment_count
    FROM events e
    ORDER BY e.views DESC, e.created_at DESC
  `);
  return rows.map((r) => mapEventRow(r));
}

// Health check
router.get('/health', (req, res) => {
  const countRow = queryOne('SELECT COUNT(*) AS total FROM events');
  res.json({
    ok: true,
    service: 'SENDS Campus Events API',
    eventsCount: Number(countRow ? countRow.total : 0),
    database: DB_FILE,
    timestamp: new Date().toISOString()
  });
});

// Initial bootstrap payload (profile + all events + favorites/follows/history)
router.get('/bootstrap', (req, res) => {
  const profileRow = queryOne("SELECT * FROM user_profiles WHERE user_key = 'default'");
  const events = getAllEventsWithCommentCounts();
  const interactions = getUserInteractionLists('default');
  res.json({
    profile: mapProfileRow(profileRow),
    events,
    favorites: interactions.favorites,
    follows: interactions.follows,
    history: interactions.history
  });
});

// List / search / filter events
router.get('/events', (req, res) => {
  const { q = '', category = 'all', audience = 'all', publisherType = 'all', sort = 'views', date = '', limit = '' } = req.query;

  const conditions = [];
  const params = [];

  const trimmedQ = String(q).trim();
  if (trimmedQ) {
    const like = `%${trimmedQ}%`;
    conditions.push('(e.title LIKE ? OR e.publisher_name LIKE ? OR e.category LIKE ? OR e.audience LIKE ? OR e.description LIKE ? OR e.location LIKE ?)');
    params.push(like, like, like, like, like, like);
  }

  if (category && category !== 'all') {
    conditions.push('e.category = ?');
    params.push(String(category));
  }

  if (publisherType && publisherType !== 'all') {
    conditions.push('e.publisher_type = ?');
    params.push(String(publisherType));
  }

  if (audience && audience !== 'all') {
    if (audience === '全校') {
      conditions.push('e.audience = ?');
      params.push('全校');
    } else {
      conditions.push("(e.audience = ? OR e.audience = '全校')");
      params.push(String(audience));
    }
  }

  if (date && DATE_REGEX.test(String(date))) {
    conditions.push('((e.start_date <= ? AND e.end_date >= ?) OR (e.needs_registration = 1 AND e.reg_end = ?))');
    params.push(String(date), String(date), String(date));
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderSql = sort === 'latest'
    ? 'ORDER BY e.created_at DESC, e.views DESC'
    : 'ORDER BY e.views DESC, e.created_at DESC';

  const limitNum = parseInt(String(limit), 10);
  const limitSql = Number.isFinite(limitNum) && limitNum > 0 ? `LIMIT ${Math.min(limitNum, 100)}` : '';

  const rows = queryAll(
    `SELECT e.*, (SELECT COUNT(*) FROM comments c WHERE c.event_id = e.id) AS comment_count
     FROM events e
     ${whereSql}
     ${orderSql}
     ${limitSql}`,
    params
  );

  res.json({
    total: rows.length,
    events: rows.map((r) => mapEventRow(r))
  });
});

// Get single event detail with comments (and optional view increment)
router.get('/events/:id', (req, res) => {
  const { id } = req.params;
  const shouldIncrement = req.query.view === '1' || req.query.view === 'true';

  let row = queryOne('SELECT * FROM events WHERE id = ?', [id]);
  if (!row) {
    return res.status(404).json({ error: '未找到该活动，可能已被删除。' });
  }

  if (shouldIncrement) {
    execute('UPDATE events SET views = views + 1 WHERE id = ?', [id], false);
    execute(
      `INSERT INTO user_interactions (user_key, interaction_type, target_id, reminder_enabled, created_at)
       VALUES ('default', 'history', ?, 0, ?)
       ON CONFLICT(user_key, interaction_type, target_id) DO UPDATE SET created_at = excluded.created_at`,
      [id, new Date().toISOString()],
      true
    );
    row = queryOne('SELECT * FROM events WHERE id = ?', [id]);
  }

  const comments = queryAll(
    'SELECT * FROM comments WHERE event_id = ? ORDER BY created_at ASC, id ASC',
    [id]
  );

  const interactions = getUserInteractionLists('default');
  res.json({
    event: mapEventRow(row, comments),
    history: interactions.history
  });
});

// Dedicated view increment endpoint
router.post('/events/:id/view', (req, res) => {
  const { id } = req.params;
  const row = queryOne('SELECT id, views FROM events WHERE id = ?', [id]);
  if (!row) {
    return res.status(404).json({ error: '未找到该活动。' });
  }

  execute('UPDATE events SET views = views + 1 WHERE id = ?', [id], false);
  execute(
    `INSERT INTO user_interactions (user_key, interaction_type, target_id, reminder_enabled, created_at)
     VALUES ('default', 'history', ?, 0, ?)
     ON CONFLICT(user_key, interaction_type, target_id) DO UPDATE SET created_at = excluded.created_at`,
    [id, new Date().toISOString()],
    true
  );

  const updated = queryOne('SELECT views FROM events WHERE id = ?', [id]);
  const interactions = getUserInteractionLists('default');
  res.json({
    id,
    views: Number(updated.views),
    history: interactions.history
  });
});

// Create a new event with full server-side validation
router.post('/events', (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const category = String(body.category || '').trim();
  const publisherType = String(body.publisherType || '').trim();
  const publisherName = String(body.publisherName || '').trim();
  const audience = String(body.audience || '').trim();
  const needsRegistration = Boolean(body.needsRegistration);
  const regStart = needsRegistration ? String(body.regStart || '').trim() : '';
  const regEnd = needsRegistration ? String(body.regEnd || '').trim() : '';
  const startDate = String(body.startDate || '').trim();
  const endDate = String(body.endDate || '').trim();
  const location = String(body.location || '').trim();
  const description = String(body.description || '').trim();

  if (!title) return res.status(400).json({ error: '活动名称不能为空。' });
  if (title.length > 80) return res.status(400).json({ error: '活动名称不能超过 80 个字符。' });
  if (!category) return res.status(400).json({ error: '请选择活动类型。' });
  if (!VALID_PUBLISHER_TYPES.has(publisherType)) return res.status(400).json({ error: '发布者类型不合法。' });
  if (!publisherName) return res.status(400).json({ error: '请填写发布者/机构名称。' });
  if (!audience) return res.status(400).json({ error: '请选择面向对象或学院。' });
  if (!DATE_REGEX.test(startDate) || !DATE_REGEX.test(endDate)) {
    return res.status(400).json({ error: '请填写格式正确的活动开始和结束日期（YYYY-MM-DD）。' });
  }
  if (endDate < startDate) {
    return res.status(400).json({ error: '活动结束日期不能早于活动开始日期。' });
  }
  if (needsRegistration) {
    if (!DATE_REGEX.test(regEnd)) {
      return res.status(400).json({ error: '需要报名的活动必须填写报名截止日期。' });
    }
    if (regStart && !DATE_REGEX.test(regStart)) {
      return res.status(400).json({ error: '报名开始日期格式不正确。' });
    }
    if (regStart && regEnd < regStart) {
      return res.status(400).json({ error: '报名截止日期不能早于报名开始日期。' });
    }
    if (regEnd > endDate) {
      return res.status(400).json({ error: '报名截止日期不能晚于活动结束日期。' });
    }
  }
  if (!description) return res.status(400).json({ error: '活动介绍不能为空。' });

  const id = `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const publishToken = crypto.randomBytes(12).toString('hex');
  const createdAt = new Date().toISOString();

  execute(
    `INSERT INTO events (
      id, title, category, publisher_type, publisher_name, audience,
      needs_registration, reg_start, reg_end, start_date, end_date,
      location, description, views, publish_token, is_sample, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0, ?)`,
    [
      id,
      title,
      category,
      publisherType,
      publisherName,
      audience,
      needsRegistration ? 1 : 0,
      regStart,
      regEnd,
      startDate,
      endDate,
      location || '见活动详情说明',
      description,
      publishToken,
      createdAt
    ]
  );

  const created = queryOne('SELECT * FROM events WHERE id = ?', [id]);
  res.status(201).json({
    message: '活动发布成功',
    event: mapEventRow(created, []),
    publishToken
  });
});

// Delete an event (by publishToken or admin passcode)
router.delete('/events/:id', (req, res) => {
  const { id } = req.params;
  const row = queryOne('SELECT id, title, publish_token FROM events WHERE id = ?', [id]);
  if (!row) {
    return res.status(404).json({ error: '活动不存在或已被删除。' });
  }

  const token = String(req.headers['x-publish-token'] || (req.body && req.body.publishToken) || '').trim();
  const passcode = String((req.body && req.body.passcode) || '').trim();

  const tokenValid = Boolean(row.publish_token && token && token === row.publish_token);
  const passcodeValid = Boolean(passcode && passcode === ADMIN_PASSCODE);

  if (!tokenValid && !passcodeValid) {
    return res.status(403).json({
      error: '管理员口令不正确，无法删除该活动。'
    });
  }

  execute('DELETE FROM comments WHERE event_id = ?', [id], false);
  execute("DELETE FROM user_interactions WHERE interaction_type IN ('favorite', 'history') AND target_id = ?", [id], false);
  execute('DELETE FROM events WHERE id = ?', [id], true);

  const interactions = getUserInteractionLists('default');
  res.json({
    message: `已删除活动「${row.title}」`,
    deletedId: id,
    favorites: interactions.favorites,
    history: interactions.history
  });
});

// Comments endpoints
router.get('/events/:id/comments', (req, res) => {
  const { id } = req.params;
  const exists = queryOne('SELECT id FROM events WHERE id = ?', [id]);
  if (!exists) {
    return res.status(404).json({ error: '活动不存在。' });
  }
  const rows = queryAll('SELECT * FROM comments WHERE event_id = ? ORDER BY created_at ASC, id ASC', [id]);
  res.json({
    comments: rows.map((c) => ({
      id: c.id,
      eventId: c.event_id,
      nickname: c.nickname,
      content: c.content,
      createdAt: c.created_at
    }))
  });
});

router.post('/events/:id/comments', (req, res) => {
  const { id } = req.params;
  const exists = queryOne('SELECT id FROM events WHERE id = ?', [id]);
  if (!exists) {
    return res.status(404).json({ error: '活动不存在，无法发表评论。' });
  }

  const body = req.body || {};
  const nickname = String(body.nickname || '').trim();
  const content = String(body.content || '').trim();

  if (!nickname) {
    return res.status(400).json({ error: '请填写你的昵称后再发送评论。' });
  }
  if (!content) {
    return res.status(400).json({ error: '评论内容不能为空。' });
  }
  if (content.length > 500) {
    return res.status(400).json({ error: '评论内容不能超过 500 字。' });
  }

  const commentId = `cmt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const createdAt = formatDateTimeNow();

  execute(
    'INSERT INTO comments (id, event_id, nickname, content, created_at) VALUES (?, ?, ?, ?, ?)',
    [commentId, id, nickname, content, createdAt]
  );

  res.status(201).json({
    message: '评论发表成功',
    comment: {
      id: commentId,
      eventId: id,
      nickname,
      content,
      createdAt
    }
  });
});

// Toggle favorite (syncs to 7-color calendar timeline)
router.post('/favorites/:eventId/toggle', (req, res) => {
  const { eventId } = req.params;
  const evt = queryOne('SELECT id, title FROM events WHERE id = ?', [eventId]);
  if (!evt) {
    return res.status(404).json({ error: '活动不存在。' });
  }

  const existing = queryOne(
    "SELECT id FROM user_interactions WHERE user_key = 'default' AND interaction_type = 'favorite' AND target_id = ?",
    [eventId]
  );

  let favorited = false;
  if (existing) {
    execute(
      "DELETE FROM user_interactions WHERE user_key = 'default' AND interaction_type = 'favorite' AND target_id = ?",
      [eventId]
    );
    favorited = false;
  } else {
    execute(
      `INSERT INTO user_interactions (user_key, interaction_type, target_id, reminder_enabled, created_at)
       VALUES ('default', 'favorite', ?, 1, ?)`,
      [eventId, new Date().toISOString()]
    );
    favorited = true;
  }

  const interactions = getUserInteractionLists('default');
  res.json({
    favorited,
    favorites: interactions.favorites,
    message: favorited ? '收藏成功！已开启提醒并同步至时间轴' : '已取消收藏并移出时间轴'
  });
});

// Toggle follow publisher
router.post('/follows/toggle', (req, res) => {
  const publisherName = String((req.body && req.body.publisherName) || '').trim();
  if (!publisherName) {
    return res.status(400).json({ error: '发布者名称不能为空。' });
  }

  const existing = queryOne(
    "SELECT id FROM user_interactions WHERE user_key = 'default' AND interaction_type = 'follow' AND target_id = ?",
    [publisherName]
  );

  let followed = false;
  if (existing) {
    execute(
      "DELETE FROM user_interactions WHERE user_key = 'default' AND interaction_type = 'follow' AND target_id = ?",
      [publisherName]
    );
    followed = false;
  } else {
    execute(
      `INSERT INTO user_interactions (user_key, interaction_type, target_id, reminder_enabled, created_at)
       VALUES ('default', 'follow', ?, 1, ?)`,
      [publisherName, new Date().toISOString()]
    );
    followed = true;
  }

  const interactions = getUserInteractionLists('default');
  res.json({
    followed,
    follows: interactions.follows,
    message: followed ? `已关注「${publisherName}」` : `已取消关注「${publisherName}」`
  });
});

// Clear browse history
router.delete('/history', (req, res) => {
  execute("DELETE FROM user_interactions WHERE user_key = 'default' AND interaction_type = 'history'");
  res.json({ message: '已清空浏览记录', history: [] });
});

// Get & Update user profile / preferences
router.get('/profile', (req, res) => {
  const row = queryOne("SELECT * FROM user_profiles WHERE user_key = 'default'");
  res.json({ profile: mapProfileRow(row) });
});

router.put('/profile', (req, res) => {
  const existing = mapProfileRow(queryOne("SELECT * FROM user_profiles WHERE user_key = 'default'"));
  const body = req.body || {};

  const nickname = body.nickname !== undefined ? String(body.nickname).trim() : existing.nickname;
  const avatarColor = body.avatarColor !== undefined ? String(body.avatarColor).trim() : existing.avatarColor;
  const college = body.college !== undefined ? String(body.college).trim() : existing.college;
  const grade = body.grade !== undefined ? String(body.grade).trim() : existing.grade;
  const bio = body.bio !== undefined ? String(body.bio).trim() : existing.bio;
  const reminderEnabled = body.reminderEnabled !== undefined ? Boolean(body.reminderEnabled) : existing.reminderEnabled;

  if (!nickname) {
    return res.status(400).json({ error: '个人昵称不能为空。' });
  }
  if (nickname.length > 24) {
    return res.status(400).json({ error: '昵称不能超过 24 个字符。' });
  }

  const safeColor = /^#[0-9a-fA-F]{6}$/.test(avatarColor) ? avatarColor : existing.avatarColor;

  execute(
    `INSERT OR REPLACE INTO user_profiles (user_key, nickname, avatar_color, college, grade, bio, reminder_enabled, updated_at)
     VALUES ('default', ?, ?, ?, ?, ?, ?, ?)`,
    [nickname, safeColor, college || '计算机科学与技术学院', grade, bio, reminderEnabled ? 1 : 0, new Date().toISOString()]
  );

  const updated = queryOne("SELECT * FROM user_profiles WHERE user_key = 'default'");
  res.json({
    message: '个人资料与偏好已保存',
    profile: mapProfileRow(updated)
  });
});

// Reset demo data (requires admin passcode)
router.post('/reset', (req, res) => {
  const passcode = String((req.body && req.body.passcode) || '').trim();
  if (!passcode || passcode !== ADMIN_PASSCODE) {
    return res.status(403).json({ error: '管理员口令不正确，无法重置演示数据。' });
  }
  resetDatabase();
  const profileRow = queryOne("SELECT * FROM user_profiles WHERE user_key = 'default'");
  const events = getAllEventsWithCommentCounts();
  const interactions = getUserInteractionLists('default');
  res.json({
    message: '已一键重置为 10 条标准校园演示数据',
    profile: mapProfileRow(profileRow),
    events,
    favorites: interactions.favorites,
    follows: interactions.follows,
    history: interactions.history
  });
});

module.exports = router;
