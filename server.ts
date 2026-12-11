import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {
  advanceMissionProgress,
  awardXpIdempotent,
  db,
  ensureDailyMissionsForUser,
  hashPassword,
  initDatabase,
  UPLOAD_DOCS_DIR,
  UPLOAD_IMAGES_DIR,
  UPLOAD_VIDEOS_DIR,
  UPLOADS_DIR,
  verifyPassword,
} from './server/db.ts';
import {
  attachOptionalUser,
  type AuthedRequest,
  clearSessionCookie,
  getUserProfileById,
  requireAdminOrEditor,
  requireAuth,
  setSessionCookie,
  signSessionToken,
} from './server/auth.ts';
import {
  extractVisionProblem,
  generateStudyPlanInsight,
  runAiTutor,
  solveVisionProblem,
} from './server/ai.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));
app.use(attachOptionalUser);

// Safe static serving for uploaded assets
app.use('/uploads', express.static(UPLOADS_DIR));

// Multer storage factories with strict file filtering & path confinement
function createUploadMiddleware(targetDir: string, allowedMimes: string[], maxSizeBytes: number) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
      const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, unique);
    },
  });
  return multer({
    storage,
    limits: { fileSize: maxSizeBytes },
    fileFilter: (_req, file, cb) => {
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(`Định dạng tệp không được hỗ trợ (${file.mimetype}).`));
      }
    },
  });
}

const uploadImage = createUploadMiddleware(
  UPLOAD_IMAGES_DIR,
  ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  15 * 1024 * 1024
);

const uploadVideoWithThumb = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (file.fieldname === 'thumbnail') cb(null, UPLOAD_IMAGES_DIR);
      else cb(null, UPLOAD_VIDEOS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.mp4';
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'thumbnail') {
      if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Thumbnail chỉ hỗ trợ JPG, PNG, WEBP.'));
      }
      return;
    }
    if (['video/mp4', 'video/webm', 'video/quicktime'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Video chỉ hỗ trợ định dạng MP4 hoặc WEBM.'));
    }
  },
});

const uploadDoc = createUploadMiddleware(
  UPLOAD_DOCS_DIR,
  [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/html',
    'image/jpeg',
    'image/png',
    'image/webp',
  ],
  30 * 1024 * 1024
);

function removeUploadedFileSafely(publicUrl: string) {
  if (!publicUrl || !publicUrl.startsWith('/uploads/')) return;
  const rel = publicUrl.replace(/^\/uploads\//, '');
  const resolved = path.resolve(UPLOADS_DIR, rel);
  if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}

function getSettingsForUser(userId: number) {
  db.prepare('INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)').run(userId);
  const s = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId) as {
    theme: 'light' | 'dark';
    language: 'vi' | 'en';
    textbook: 'kntt' | 'ctst' | 'cd';
    sound_enabled: number;
    bgm_enabled: number;
    sound_volume: number;
    intro_enabled: number;
  };
  return {
    theme: s.theme,
    language: s.language,
    textbook: s.textbook,
    soundEnabled: Boolean(s.sound_enabled),
    bgmEnabled: Boolean(s.bgm_enabled),
    soundVolume: s.sound_volume,
    introEnabled: Boolean(s.intro_enabled),
  };
}

function isAdminPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

function hasAnyAdminUser(): boolean {
  const row = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
  return row.c > 0;
}

// ==================== HEALTH ====================
app.get('/api/health', (_req, res) => {
  const keyConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  res.json({
    ok: true,
    database: 'sqlite',
    aiConfigured: keyConfigured,
    hasAdminUser: hasAnyAdminUser(),
    adminPasscodeConfigured: isAdminPasscodeConfigured(),
  });
});

// ==================== AUTH & PROFILE ====================
app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.user) {
    res.json({ user: null, settings: null, hasAdminUser: hasAnyAdminUser() });
    return;
  }
  res.json({
    user: req.user,
    settings: getSettingsForUser(req.user.id),
    hasAdminUser: hasAnyAdminUser(),
  });
});

app.post('/api/auth/register', (req, res) => {
  const { fullName, email, password, confirmPassword, grade } = req.body ?? {};
  const cleanName = String(fullName ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');
  const cleanConfirm = String(confirmPassword ?? '');
  const cleanGrade = Number(grade ?? 11);

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Họ và tên phải có ít nhất 2 ký tự.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
    return;
  }
  if (cleanPass.length < 6 || !/[A-Za-z]/.test(cleanPass) || !/[0-9]/.test(cleanPass)) {
    res.status(400).json({ error: 'Mật khẩu phải dài tối thiểu 6 ký tự, bao gồm cả chữ cái và chữ số.' });
    return;
  }
  if (cleanPass !== cleanConfirm) {
    res.status(400).json({ error: 'Mật khẩu xác nhận không khớp.' });
    return;
  }
  if (![10, 11, 12].includes(cleanGrade)) {
    res.status(400).json({ error: 'Vui lòng chọn lớp hợp lệ (10, 11 hoặc 12).' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'Email này đã được đăng ký trong hệ thống.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, role, grade, avatar_url)
       VALUES (?, ?, ?, 'student', ?, ?)`
    )
    .run(cleanName, cleanEmail, hashPassword(cleanPass), cleanGrade, '/src/assets/images/physilearn_emblem_1796227473560.jpg');
  const userId = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO user_settings (user_id) VALUES (?)').run(userId);

  const user = getUserProfileById(userId)!;
  const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(req, res, token);
  res.status(201).json({ user, settings: getSettingsForUser(user.id), token });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');

  if (!cleanEmail || !cleanPass) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' });
    return;
  }

  const row = db
    .prepare('SELECT id, password_hash FROM users WHERE email = ?')
    .get(cleanEmail) as { id: number; password_hash: string } | undefined;

  if (!row || !verifyPassword(cleanPass, row.password_hash)) {
    res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
    return;
  }

  const user = getUserProfileById(row.id)!;
  const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(req, res, token);
  res.json({ user, settings: getSettingsForUser(user.id), token });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Vui lòng nhập email hợp lệ.' });
    return;
  }
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id: number } | undefined;
  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản nào với email này.' });
    return;
  }
  const resetCode = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO password_resets (user_id, reset_code, expires_at) VALUES (?, ?, ?)').run(
    user.id,
    resetCode,
    expiresAt
  );
  // Note: Without external SMTP configured, return an explicit preview notice with the generated one-time code
  res.json({
    ok: true,
    message: 'Mã khôi phục 6 chữ số đã được tạo (hiệu lực 15 phút).',
    previewCode: resetCode,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
  const code = String(req.body?.code ?? '').trim();
  const newPassword = String(req.body?.newPassword ?? '');

  if (newPassword.length < 6 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    res.status(400).json({ error: 'Mật khẩu mới phải dài tối thiểu 6 ký tự, gồm chữ và số.' });
    return;
  }
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id: number } | undefined;
  if (!user) {
    res.status(404).json({ error: 'Tài khoản không tồn tại.' });
    return;
  }
  const row = db
    .prepare(
      `SELECT id, expires_at FROM password_resets
       WHERE user_id = ? AND reset_code = ? AND used = 0
       ORDER BY id DESC LIMIT 1`
    )
    .get(user.id, code) as { id: number; expires_at: string } | undefined;

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Mã khôi phục không đúng hoặc đã hết hạn.' });
    return;
  }

  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(row.id);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
  res.json({ ok: true, message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay bây giờ.' });
});

app.post('/api/admin/claim', requireAuth, (req: AuthedRequest, res) => {
  const passcode = String(req.body?.passcode ?? '').trim();
  const envPass = process.env.ADMIN_PASSCODE?.trim();

  if (envPass) {
    if (passcode !== envPass) {
      res.status(403).json({ error: 'Mã xác thực Quản trị viên (ADMIN_PASSCODE) không đúng.' });
      return;
    }
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user!.id);
    const updated = getUserProfileById(req.user!.id)!;
    const token = signSessionToken({ userId: updated.id, email: updated.email, role: updated.role });
    setSessionCookie(req, res, token);
    res.json({ user: updated, token });
    return;
  }

  // First-run bootstrap when ADMIN_PASSCODE is unset
  const adminMeta = db.prepare("SELECT value FROM app_meta WHERE key = 'admin_claimed_hash'").get() as
    | { value: string }
    | undefined;

  if (!adminMeta) {
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Vui lòng thiết lập mã quản trị tối thiểu 6 ký tự cho lần kích hoạt đầu tiên.' });
      return;
    }
    db.prepare("INSERT INTO app_meta (key, value) VALUES ('admin_claimed_hash', ?)").run(hashPassword(passcode));
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user!.id);
    const updated = getUserProfileById(req.user!.id)!;
    const token = signSessionToken({ userId: updated.id, email: updated.email, role: updated.role });
    setSessionCookie(req, res, token);
    res.json({ user: updated, token });
    return;
  }

  if (!verifyPassword(passcode, adminMeta.value)) {
    res.status(403).json({ error: 'Mã quản trị không chính xác.' });
    return;
  }

  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user!.id);
  const updated = getUserProfileById(req.user!.id)!;
  const token = signSessionToken({ userId: updated.id, email: updated.email, role: updated.role });
  setSessionCookie(req, res, token);
  res.json({ user: updated, token });
});

app.put('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const { fullName, grade, avatarUrl } = req.body ?? {};
  const cleanName = String(fullName ?? req.user!.fullName).trim();
  const cleanGrade = Number(grade ?? req.user!.grade);
  const cleanAvatar = String(avatarUrl ?? req.user!.avatarUrl).trim();

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Họ và tên không hợp lệ.' });
    return;
  }
  if (![10, 11, 12].includes(cleanGrade)) {
    res.status(400).json({ error: 'Lớp học phải là 10, 11 hoặc 12.' });
    return;
  }
  if (cleanAvatar && !(cleanAvatar.startsWith('/src/') || cleanAvatar.startsWith('/uploads/'))) {
    res.status(400).json({ error: 'Đường dẫn ảnh đại diện không hợp lệ.' });
    return;
  }

  db.prepare('UPDATE users SET full_name = ?, grade = ?, avatar_url = ? WHERE id = ?').run(
    cleanName,
    cleanGrade,
    cleanAvatar,
    req.user!.id
  );
  res.json({ user: getUserProfileById(req.user!.id) });
});

app.post('/api/profile/avatar', requireAuth, uploadImage.single('avatar'), (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Vui lòng chọn tệp ảnh hợp lệ.' });
    return;
  }
  const url = `/uploads/images/${req.file.filename}`;
  db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(url, req.user!.id);
  res.json({ user: getUserProfileById(req.user!.id), avatarUrl: url });
});

app.put('/api/profile/password', requireAuth, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string };
  if (!verifyPassword(String(currentPassword ?? ''), row.password_hash)) {
    res.status(400).json({ error: 'Mật khẩu hiện tại không đúng.' });
    return;
  }
  const nextPass = String(newPassword ?? '');
  if (nextPass.length < 6 || !/[A-Za-z]/.test(nextPass) || !/[0-9]/.test(nextPass)) {
    res.status(400).json({ error: 'Mật khẩu mới phải tối thiểu 6 ký tự, gồm chữ và số.' });
    return;
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(nextPass), req.user!.id);
  res.json({ ok: true });
});

app.put('/api/settings', requireAuth, (req: AuthedRequest, res) => {
  const cur = getSettingsForUser(req.user!.id);
  const next = {
    theme: req.body?.theme === 'dark' ? 'dark' : req.body?.theme === 'light' ? 'light' : cur.theme,
    language: req.body?.language === 'en' ? 'en' : req.body?.language === 'vi' ? 'vi' : cur.language,
    textbook: ['kntt', 'ctst', 'cd'].includes(req.body?.textbook) ? req.body.textbook : cur.textbook,
    soundEnabled: req.body?.soundEnabled !== undefined ? Boolean(req.body.soundEnabled) : cur.soundEnabled,
    bgmEnabled: req.body?.bgmEnabled !== undefined ? Boolean(req.body.bgmEnabled) : cur.bgmEnabled,
    soundVolume:
      req.body?.soundVolume !== undefined ? Math.max(0, Math.min(1, Number(req.body.soundVolume))) : cur.soundVolume,
    introEnabled: req.body?.introEnabled !== undefined ? Boolean(req.body.introEnabled) : cur.introEnabled,
  };
  db.prepare(
    `UPDATE user_settings
     SET theme = ?, language = ?, textbook = ?, sound_enabled = ?, bgm_enabled = ?, sound_volume = ?, intro_enabled = ?
     WHERE user_id = ?`
  ).run(
    next.theme,
    next.language,
    next.textbook,
    next.soundEnabled ? 1 : 0,
    next.bgmEnabled ? 1 : 0,
    next.soundVolume,
    next.introEnabled ? 1 : 0,
    req.user!.id
  );
  res.json({ settings: next });
});

// ==================== DASHBOARD & ANALYTICS ====================
app.post('/api/study-time', requireAuth, (req: AuthedRequest, res) => {
  const minutes = Math.max(1, Math.min(30, Math.round(Number(req.body?.minutes ?? 1))));
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO study_sessions (user_id, date_str, minutes, questions_answered, correct_answers, xp_earned)
     VALUES (?, ?, ?, 0, 0, 0)
     ON CONFLICT(user_id, date_str) DO UPDATE SET minutes = minutes + excluded.minutes`
  ).run(req.user!.id, today, minutes);
  res.json({ ok: true });
});

app.get('/api/dashboard/summary', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const today = new Date().toISOString().slice(0, 10);
  ensureDailyMissionsForUser(userId, today);

  const studyTotals = db
    .prepare(
      `SELECT COALESCE(SUM(minutes), 0) as totalMinutes,
              COALESCE(SUM(questions_answered), 0) as totalQuestions,
              COALESCE(SUM(correct_answers), 0) as correctQuestions
       FROM study_sessions WHERE user_id = ?`
    )
    .get(userId) as { totalMinutes: number; totalQuestions: number; correctQuestions: number };

  const completedLessons = (
    db.prepare('SELECT COUNT(*) as c FROM learning_progress WHERE user_id = ? AND completed = 1').get(userId) as { c: number }
  ).c;
  const experimentsRun = (
    db.prepare('SELECT COUNT(*) as c FROM experiment_history WHERE user_id = ?').get(userId) as { c: number }
  ).c;
  const videosCompleted = (
    db.prepare('SELECT COUNT(*) as c FROM video_progress WHERE user_id = ? AND completed = 1').get(userId) as { c: number }
  ).c;

  const wrongQuestions = Math.max(0, studyTotals.totalQuestions - studyTotals.correctQuestions);
  const accuracyPercent =
    studyTotals.totalQuestions > 0 ? Math.round((studyTotals.correctQuestions / studyTotals.totalQuestions) * 100) : 0;

  // Last 7 days study chart
  const weeklyStudy: { date: string; label: string; minutes: number; xp: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const dateStr = d.toISOString().slice(0, 10);
    const label = `${d.getDate()}/${d.getMonth() + 1}`;
    const row = db
      .prepare('SELECT minutes, xp_earned FROM study_sessions WHERE user_id = ? AND date_str = ?')
      .get(userId, dateStr) as { minutes: number; xp_earned: number } | undefined;
    weeklyStudy.push({ date: dateStr, label, minutes: row?.minutes ?? 0, xp: row?.xp_earned ?? 0 });
  }

  const scoreHistory = (
    db
      .prepare('SELECT score_10, mode, created_at FROM quiz_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 12')
      .all(userId) as { score_10: number; mode: string; created_at: string }[]
  )
    .reverse()
    .map((r) => ({
      date: r.created_at.slice(5, 10),
      score: r.score_10,
      mode: r.mode,
    }));

  const chapterProgress = db
    .prepare(
      `SELECT c.id as chapterId, c.title_vi as titleVi, c.grade,
              COUNT(l.id) as total,
              SUM(CASE WHEN lp.completed = 1 THEN 1 ELSE 0 END) as completed
       FROM chapters c
       LEFT JOIN lessons l ON l.chapter_id = c.id
       LEFT JOIN learning_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
       GROUP BY c.id
       ORDER BY c.grade, c.order_index`
    )
    .all(userId) as { chapterId: string; titleVi: string; grade: number; completed: number; total: number }[];

  const wrongAnswers = db
    .prepare(
      `SELECT wa.id, wa.question_id as questionId, q.stem_vi as stemVi, q.grade, q.chapter_id as chapterId,
              q.problem_type_id as problemTypeId, wa.selected_answer as selectedAnswer,
              wa.correct_answer as correctAnswer, q.explanation_vi as explanationVi,
              q.formula_ids_json as formulaIdsJson, wa.error_type as errorType, wa.resolved, wa.created_at as createdAt
       FROM wrong_answers wa
       JOIN questions q ON q.id = wa.question_id
       WHERE wa.user_id = ? AND wa.resolved = 0
       ORDER BY wa.id DESC LIMIT 30`
    )
    .all(userId)
    .map((r: any) => ({
      ...r,
      resolved: Boolean(r.resolved),
      formulaIds: JSON.parse(r.formulaIdsJson || '[]'),
    }));

  const wrongByChapter = db
    .prepare(
      `SELECT q.chapter_id as chapterId, c.title_vi as titleVi, COUNT(*) as count
       FROM wrong_answers wa
       JOIN questions q ON q.id = wa.question_id
       JOIN chapters c ON c.id = q.chapter_id
       WHERE wa.user_id = ? AND wa.resolved = 0
       GROUP BY q.chapter_id
       ORDER BY count DESC`
    )
    .all(userId) as { chapterId: string; titleVi: string; count: number }[];

  const recentLessonRow = db
    .prepare(
      `SELECT lp.lesson_id as lessonId, l.title_vi as titleVi, l.grade, lp.last_position as lastPosition
       FROM learning_progress lp
       JOIN lessons l ON l.id = lp.lesson_id
       WHERE lp.user_id = ?
       ORDER BY lp.updated_at DESC LIMIT 1`
    )
    .get(userId) as { lessonId: string; titleVi: string; grade: number; lastPosition: string } | null;

  const missionLabels: Record<string, { vi: string; en: string }> = {
    learn_lesson: { vi: 'Hoàn thành 1 bài học lý thuyết', en: 'Complete 1 theory lesson' },
    answer_5_questions: { vi: 'Luyện tập tối thiểu 5 câu hỏi', en: 'Practice at least 5 questions' },
    run_experiment: { vi: 'Thực hiện 1 thí nghiệm 2D tương tác', en: 'Run 1 interactive 2D experiment' },
    review_wrong: { vi: 'Ôn tập & sửa 1 câu trả lời sai', en: 'Review & fix 1 wrong answer' },
    complete_topic: { vi: 'Hoàn thành 1 bài thi / chủ đề luyện tập', en: 'Complete 1 practice topic' },
  };

  const missions = (
    db
      .prepare('SELECT mission_key, progress, target, completed, xp_reward FROM daily_missions WHERE user_id = ? AND date_str = ?')
      .all(userId, today) as any[]
  ).map((m) => ({
    missionKey: m.mission_key,
    titleVi: missionLabels[m.mission_key]?.vi ?? m.mission_key,
    titleEn: missionLabels[m.mission_key]?.en ?? m.mission_key,
    progress: m.progress,
    target: m.target,
    completed: Boolean(m.completed),
    xpReward: m.xp_reward,
  }));

  const recentVideos = db
    .prepare(
      `SELECT v.*, COALESCE(vp.watched_sec, 0) as watchedSec, COALESCE(vp.completed, 0) as completed,
              COALESCE(vp.is_favorite, 0) as isFavorite
       FROM videos v
       LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
       WHERE v.is_published = 1
       ORDER BY v.id DESC LIMIT 4`
    )
    .all(userId)
    .map(mapVideoRow);

  const badges = [
    {
      id: 'b_first_lesson',
      nameVi: 'Khởi đầu khoa học',
      nameEn: 'First Lesson',
      unlocked: completedLessons >= 1,
      requirementVi: 'Hoàn thành bài học đầu tiên',
    },
    {
      id: 'b_lab_explorer',
      nameVi: 'Nhà thực nghiệm 2D',
      nameEn: '2D Lab Explorer',
      unlocked: experimentsRun >= 3,
      requirementVi: 'Thực hiện từ 3 thí nghiệm 2D trở lên',
    },
    {
      id: 'b_quiz_sharp',
      nameVi: 'Bản lĩnh luyện đề',
      nameEn: 'Practice Sharp',
      unlocked: studyTotals.correctQuestions >= 10,
      requirementVi: 'Trả lời đúng từ 10 câu hỏi trở lên',
    },
    {
      id: 'b_streak_3',
      nameVi: 'Bền bỉ 3 ngày',
      nameEn: '3-Day Streak',
      unlocked: req.user!.streakDays >= 3,
      requirementVi: 'Duy trì chuỗi học liên tục 3 ngày',
    },
    {
      id: 'b_xp_500',
      nameVi: 'Chinh phục 500 XP',
      nameEn: '500 XP Milestone',
      unlocked: req.user!.xp >= 500,
      requirementVi: 'Tích lũy 500 XP từ hoạt động học tập',
    },
  ];

  // Topic mastery computed from quiz attempts
  const topicMastery = chapterProgress
    .filter((c) => c.total > 0)
    .slice(0, 8)
    .map((c) => {
      const wrongCnt = wrongByChapter.find((w) => w.chapterId === c.chapterId)?.count ?? 0;
      const attemptCount = (
        db
          .prepare('SELECT COUNT(*) as cnt FROM quiz_attempts WHERE user_id = ? AND chapter_id = ?')
          .get(userId, c.chapterId) as { cnt: number }
      ).cnt;
      const accuracy = c.completed > 0 || attemptCount > 0 ? Math.max(0, 100 - wrongCnt * 10) : 0;
      return {
        topic: c.titleVi.replace(/^Chương \d+: /, ''),
        accuracy,
        attempts: attemptCount + c.completed,
      };
    });

  res.json({
    stats: {
      totalStudyMinutes: studyTotals.totalMinutes,
      completedLessons,
      totalQuestions: studyTotals.totalQuestions,
      correctQuestions: studyTotals.correctQuestions,
      wrongQuestions,
      accuracyPercent,
      experimentsRun,
      videosCompleted,
      xp: req.user!.xp,
      level: req.user!.level,
      streakDays: req.user!.streakDays,
    },
    weeklyStudy,
    scoreHistory,
    chapterProgress,
    topicMastery,
    wrongByChapter,
    wrongAnswers,
    recentLesson: recentLessonRow ?? null,
    missions,
    recentVideos,
    badges,
  });
});

app.post('/api/analytics/ai-insight', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.user!.id;
    const wrongRows = db
      .prepare(
        `SELECT q.grade, c.title_vi as chapter, q.stem_vi, wa.error_type
         FROM wrong_answers wa
         JOIN questions q ON q.id = wa.question_id
         JOIN chapters c ON c.id = q.chapter_id
         WHERE wa.user_id = ? AND wa.resolved = 0 LIMIT 15`
      )
      .all(userId);
    const context = JSON.stringify({
      grade: req.user!.grade,
      xp: req.user!.xp,
      unresolvedWrongAnswers: wrongRows,
    });
    const insight = await generateStudyPlanInsight(context);
    res.json({ insight });
  } catch (err: any) {
    if (err?.message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'Chức năng phân tích AI đang chờ cấu hình GEMINI_API_KEY trong phần Secrets của hệ thống.',
      });
      return;
    }
    res.status(500).json({ error: err?.message || 'Không thể kết nối AI phân tích lúc này.' });
  }
});

// ==================== CHAPTERS & LESSONS ====================
app.get('/api/chapters', (_req, res) => {
  const rows = db.prepare('SELECT * FROM chapters ORDER BY grade, order_index').all() as any[];
  res.json(
    rows.map((r) => ({
      id: r.id,
      grade: r.grade,
      titleVi: r.title_vi,
      titleEn: r.title_en,
      orderIndex: r.order_index,
    }))
  );
});

app.get('/api/lessons', (req: AuthedRequest, res) => {
  const userId = req.user?.id ?? null;
  const rows = db.prepare('SELECT * FROM lessons ORDER BY grade, order_index').all() as any[];
  const imgs = db.prepare('SELECT * FROM lesson_images ORDER BY order_index, id').all() as any[];
  const progRows = userId
    ? (db.prepare('SELECT * FROM learning_progress WHERE user_id = ?').all(userId) as any[])
    : [];
  const progMap = new Map(progRows.map((p) => [p.lesson_id, p]));

  const lessons = rows.map((r) => {
    const p = progMap.get(r.id);
    return {
      id: r.id,
      chapterId: r.chapter_id,
      grade: r.grade,
      titleVi: r.title_vi,
      titleEn: r.title_en,
      textbooks: JSON.parse(r.textbooks_json || '[]'),
      objectivesVi: JSON.parse(r.objectives_json || '[]'),
      coreKnowledgeVi: r.core_knowledge_vi,
      definitionsVi: JSON.parse(r.definitions_json || '[]'),
      lawsVi: JSON.parse(r.laws_json || '[]'),
      formulaIds: JSON.parse(r.formula_ids_json || '[]'),
      physicsNatureVi: r.physics_nature_vi,
      graphDescriptionVi: r.graph_description_vi,
      examples: JSON.parse(r.examples_json || '[]'),
      exercises: JSON.parse(r.exercises_json || '[]'),
      quiz: JSON.parse(r.quiz_json || '[]'),
      summaryVi: r.summary_vi,
      orderIndex: r.order_index,
      images: imgs
        .filter((im) => im.lesson_id === r.id)
        .map((im) => ({
          id: im.id,
          lessonId: im.lesson_id,
          url: im.url,
          caption: im.caption,
          description: im.description,
          category: im.category,
          position: im.position,
          orderIndex: im.order_index,
        })),
      progress: p
        ? {
            completed: Boolean(p.completed),
            isFavorite: Boolean(p.is_favorite),
            notes: p.notes,
            lastPosition: p.last_position,
          }
        : { completed: false, isFavorite: false, notes: '', lastPosition: 'objectives' },
    };
  });
  res.json(lessons);
});

app.post('/api/lessons/:id/progress', requireAuth, (req: AuthedRequest, res) => {
  const lessonId = req.params.id;
  const lesson = db.prepare('SELECT id FROM lessons WHERE id = ?').get(lessonId);
  if (!lesson) {
    res.status(404).json({ error: 'Không tìm thấy bài học.' });
    return;
  }
  const existing = db
    .prepare('SELECT * FROM learning_progress WHERE user_id = ? AND lesson_id = ?')
    .get(req.user!.id, lessonId) as any;

  const completed =
    req.body?.completed !== undefined ? (req.body.completed ? 1 : 0) : existing?.completed ?? 0;
  const isFavorite =
    req.body?.isFavorite !== undefined ? (req.body.isFavorite ? 1 : 0) : existing?.is_favorite ?? 0;
  const notes = req.body?.notes !== undefined ? String(req.body.notes) : existing?.notes ?? '';
  const lastPosition =
    req.body?.lastPosition !== undefined ? String(req.body.lastPosition) : existing?.last_position ?? 'objectives';

  db.prepare(
    `INSERT INTO learning_progress (user_id, lesson_id, completed, is_favorite, notes, last_position, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET
       completed = excluded.completed,
       is_favorite = excluded.is_favorite,
       notes = excluded.notes,
       last_position = excluded.last_position,
       updated_at = datetime('now')`
  ).run(req.user!.id, lessonId, completed, isFavorite, notes, lastPosition);

  let xpAdded = 0;
  if (completed === 1 && (!existing || existing.completed === 0)) {
    const awarded = awardXpIdempotent(req.user!.id, 'lesson', `lesson_complete_${lessonId}`, 40, `Hoàn thành bài học ${lessonId}`);
    if (awarded) xpAdded = 40;
    advanceMissionProgress(req.user!.id, 'learn_lesson', 1);
  }
  res.json({ ok: true, xpAdded, user: getUserProfileById(req.user!.id) });
});

// Admin Lessons & Images
app.post('/api/admin/lessons', requireAdminOrEditor, (req, res) => {
  const b = req.body ?? {};
  const id = String(b.id || `l${b.grade || 10}_${Date.now()}`);
  db.prepare(
    `INSERT INTO lessons (
      id, chapter_id, grade, title_vi, title_en, textbooks_json,
      objectives_json, core_knowledge_vi, definitions_json, laws_json,
      formula_ids_json, physics_nature_vi, graph_description_vi,
      examples_json, exercises_json, quiz_json, summary_vi, order_index
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    b.chapterId,
    Number(b.grade || 10),
    String(b.titleVi || 'Bài học mới'),
    String(b.titleEn || b.titleVi || 'New Lesson'),
    JSON.stringify(b.textbooks ?? ['kntt', 'ctst', 'cd']),
    JSON.stringify(b.objectivesVi ?? []),
    String(b.coreKnowledgeVi ?? ''),
    JSON.stringify(b.definitionsVi ?? []),
    JSON.stringify(b.lawsVi ?? []),
    JSON.stringify(b.formulaIds ?? []),
    String(b.physicsNatureVi ?? ''),
    String(b.graphDescriptionVi ?? ''),
    JSON.stringify(b.examples ?? []),
    JSON.stringify(b.exercises ?? []),
    JSON.stringify(b.quiz ?? []),
    String(b.summaryVi ?? ''),
    Number(b.orderIndex ?? 1)
  );
  res.status(201).json({ id });
});

app.put('/api/admin/lessons/:id', requireAdminOrEditor, (req, res) => {
  const b = req.body ?? {};
  db.prepare(
    `UPDATE lessons SET
      title_vi = ?, title_en = ?, core_knowledge_vi = ?, physics_nature_vi = ?,
      summary_vi = ?, objectives_json = ?, formula_ids_json = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    String(b.titleVi ?? ''),
    String(b.titleEn ?? ''),
    String(b.coreKnowledgeVi ?? ''),
    String(b.physicsNatureVi ?? ''),
    String(b.summaryVi ?? ''),
    JSON.stringify(b.objectivesVi ?? []),
    JSON.stringify(b.formulaIds ?? []),
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/admin/lessons/:id', requireAdminOrEditor, (req, res) => {
  db.prepare('DELETE FROM lessons WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/admin/lessons/:id/images', requireAdminOrEditor, uploadImage.array('images', 10), (req, res) => {
  const lessonId = req.params.id;
  const files = (req.files as Express.Multer.File[]) ?? [];
  if (files.length === 0) {
    res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 tệp ảnh (PNG, JPG, WEBP).' });
    return;
  }
  const { caption = '', description = '', category = 'illustration', position = 'middle', orderIndex = 1 } = req.body ?? {};
  const insert = db.prepare(
    `INSERT INTO lesson_images (lesson_id, url, caption, description, category, position, order_index)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const created: any[] = [];
  files.forEach((f, idx) => {
    const url = `/uploads/images/${f.filename}`;
    const info = insert.run(lessonId, url, String(caption), String(description), String(category), String(position), Number(orderIndex) + idx);
    created.push({ id: info.lastInsertRowid, lessonId, url, caption, description, category, position });
  });
  res.status(201).json({ images: created });
});

app.put('/api/admin/lesson-images/:imageId', requireAdminOrEditor, (req, res) => {
  const { caption = '', description = '', category = 'illustration', position = 'middle', orderIndex = 1 } = req.body ?? {};
  db.prepare(
    'UPDATE lesson_images SET caption = ?, description = ?, category = ?, position = ?, order_index = ? WHERE id = ?'
  ).run(String(caption), String(description), String(category), String(position), Number(orderIndex), Number(req.params.imageId));
  res.json({ ok: true });
});

app.delete('/api/admin/lesson-images/:imageId', requireAdminOrEditor, (req, res) => {
  const row = db.prepare('SELECT url FROM lesson_images WHERE id = ?').get(Number(req.params.imageId)) as
    | { url: string }
    | undefined;
  if (row) removeUploadedFileSafely(row.url);
  db.prepare('DELETE FROM lesson_images WHERE id = ?').run(Number(req.params.imageId));
  res.json({ ok: true });
});

// ==================== FORMULAS ====================
app.get('/api/formulas', (req: AuthedRequest, res) => {
  const userId = req.user?.id ?? null;
  const rows = db.prepare('SELECT * FROM formulas ORDER BY grade, chapter_id').all() as any[];
  const favSet = new Set(
    userId
      ? (db.prepare('SELECT formula_id FROM formula_favorites WHERE user_id = ?').all(userId) as { formula_id: string }[]).map(
          (x) => x.formula_id
        )
      : []
  );
  res.json(
    rows.map((r) => ({
      id: r.id,
      grade: r.grade,
      chapterId: r.chapter_id,
      topicVi: r.topic_vi,
      nameVi: r.name_vi,
      nameEn: r.name_en,
      latex: r.latex,
      meaningVi: r.meaning_vi,
      variables: JSON.parse(r.variables_json || '[]'),
      siUnitsVi: r.si_units_vi,
      conditionsVi: r.conditions_vi,
      specialCasesVi: r.special_cases_vi,
      transformations: JSON.parse(r.transformations_json || '[]'),
      exampleVi: r.example_vi,
      commonErrorsVi: r.common_errors_vi,
      memoryTipVi: r.memory_tip_vi,
      relatedIds: JSON.parse(r.related_ids_json || '[]'),
      tier: r.tier,
      textbooks: JSON.parse(r.textbooks_json || '[]'),
      verificationStatus: r.verification_status,
      calculatorId: r.calculator_id || undefined,
      isFavorite: favSet.has(r.id),
    }))
  );
});

app.post('/api/formulas/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
  const formulaId = req.params.id;
  const exists = db
    .prepare('SELECT 1 FROM formula_favorites WHERE user_id = ? AND formula_id = ?')
    .get(req.user!.id, formulaId);
  if (exists) {
    db.prepare('DELETE FROM formula_favorites WHERE user_id = ? AND formula_id = ?').run(req.user!.id, formulaId);
    res.json({ isFavorite: false });
  } else {
    db.prepare('INSERT INTO formula_favorites (user_id, formula_id) VALUES (?, ?)').run(req.user!.id, formulaId);
    res.json({ isFavorite: true });
  }
});

app.post('/api/admin/formulas', requireAdminOrEditor, (req, res) => {
  const b = req.body ?? {};
  const id = String(b.id || `f_custom_${Date.now()}`);
  db.prepare(
    `INSERT INTO formulas (
      id, grade, chapter_id, topic_vi, name_vi, name_en, latex, meaning_vi,
      variables_json, si_units_vi, conditions_vi, special_cases_vi,
      transformations_json, example_vi, common_errors_vi, memory_tip_vi,
      related_ids_json, tier, textbooks_json, verification_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    Number(b.grade || 10),
    String(b.chapterId || 'ch10_1'),
    String(b.topicVi || 'Chuyên đề'),
    String(b.nameVi || ''),
    String(b.nameEn || b.nameVi || ''),
    String(b.latex || ''),
    String(b.meaningVi || ''),
    JSON.stringify(b.variables ?? []),
    String(b.siUnitsVi || ''),
    String(b.conditionsVi || ''),
    String(b.specialCasesVi || ''),
    JSON.stringify(b.transformations ?? []),
    String(b.exampleVi || ''),
    String(b.commonErrorsVi || ''),
    String(b.memoryTipVi || ''),
    JSON.stringify(b.relatedIds ?? []),
    String(b.tier || 'core'),
    JSON.stringify(b.textbooks ?? ['kntt', 'ctst', 'cd']),
    String(b.verificationStatus || 'pending_review')
  );
  res.status(201).json({ id });
});

app.delete('/api/admin/formulas/:id', requireAdminOrEditor, (req, res) => {
  db.prepare('DELETE FROM formulas WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==================== PROBLEM TYPES & VIDEOS ====================
app.get('/api/problem-types', (_req, res) => {
  const rows = db.prepare('SELECT * FROM problem_types ORDER BY grade, chapter_id, order_index').all() as any[];
  res.json(
    rows.map((r) => ({
      id: r.id,
      grade: r.grade,
      chapterId: r.chapter_id,
      titleVi: r.title_vi,
      titleEn: r.title_en,
      descriptionVi: r.description_vi,
      recognitionSignsVi: JSON.parse(r.recognition_signs_json || '[]'),
      keyKnowledgeVi: JSON.parse(r.key_knowledge_json || '[]'),
      formulaIds: JSON.parse(r.formula_ids_json || '[]'),
      solvingMethodVi: r.solving_method_vi,
      stepsVi: JSON.parse(r.steps_json || '[]'),
      commonMistakesVi: JSON.parse(r.common_mistakes_json || '[]'),
      sampleExercises: JSON.parse(r.sample_exercises_json || '[]'),
      orderIndex: r.order_index,
    }))
  );
});

app.post('/api/admin/problem-types', requireAdminOrEditor, (req, res) => {
  const b = req.body ?? {};
  const id = String(b.id || `pt_${b.grade || 10}_${Date.now()}`);
  db.prepare(
    `INSERT INTO problem_types (
      id, grade, chapter_id, title_vi, title_en, description_vi,
      recognition_signs_json, key_knowledge_json, formula_ids_json,
      solving_method_vi, steps_json, common_mistakes_json, sample_exercises_json, order_index
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    Number(b.grade || 10),
    String(b.chapterId || 'ch10_1'),
    String(b.titleVi || 'Dạng bài mới'),
    String(b.titleEn || b.titleVi || 'New Problem Type'),
    String(b.descriptionVi || ''),
    JSON.stringify(b.recognitionSignsVi ?? []),
    JSON.stringify(b.keyKnowledgeVi ?? []),
    JSON.stringify(b.formulaIds ?? []),
    String(b.solvingMethodVi ?? ''),
    JSON.stringify(b.stepsVi ?? []),
    JSON.stringify(b.commonMistakesVi ?? []),
    JSON.stringify(b.sampleExercises ?? []),
    Number(b.orderIndex ?? 1)
  );
  res.status(201).json({ id });
});

function mapVideoRow(r: any) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    grade: r.grade,
    chapterId: r.chapter_id,
    lessonId: r.lesson_id,
    problemTypeId: r.problem_type_id,
    level: r.level,
    teacherName: r.teacher_name,
    durationSec: r.duration_sec,
    videoUrl: r.video_url,
    thumbnailUrl: r.thumbnail_url,
    orderIndex: r.order_index,
    isPublished: Boolean(r.is_published),
    createdAt: r.created_at,
    watchedSec: r.watchedSec ?? 0,
    completed: Boolean(r.completed),
    isFavorite: Boolean(r.isFavorite),
  };
}

app.get('/api/videos', (req: AuthedRequest, res) => {
  const userId = req.user?.id ?? 0;
  const includeUnpublished = req.user?.role === 'admin' || req.user?.role === 'editor';
  const rows = db
    .prepare(
      `SELECT v.*, COALESCE(vp.watched_sec, 0) as watchedSec, COALESCE(vp.completed, 0) as completed,
              COALESCE(vp.is_favorite, 0) as isFavorite
       FROM videos v
       LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
       ${includeUnpublished ? '' : 'WHERE v.is_published = 1'}
       ORDER BY v.grade, v.order_index, v.id DESC`
    )
    .all(userId);
  res.json(rows.map(mapVideoRow));
});

app.post('/api/videos/:id/progress', requireAuth, (req: AuthedRequest, res) => {
  const videoId = Number(req.params.id);
  const video = db.prepare('SELECT id, duration_sec FROM videos WHERE id = ?').get(videoId) as
    | { id: number; duration_sec: number }
    | undefined;
  if (!video) {
    res.status(404).json({ error: 'Video không tồn tại.' });
    return;
  }
  const watchedSec = Math.max(0, Number(req.body?.watchedSec ?? 0));
  const durationSec = Math.max(1, Number(req.body?.durationSec ?? video.duration_sec ?? 60));

  // Update duration if first playback discovered true HTML5 video duration
  if (durationSec > 1 && video.duration_sec === 0) {
    db.prepare('UPDATE videos SET duration_sec = ? WHERE id = ?').run(Math.round(durationSec), videoId);
  }

  const prev = db
    .prepare('SELECT completed FROM video_progress WHERE user_id = ? AND video_id = ?')
    .get(req.user!.id, videoId) as { completed: number } | undefined;

  const reachedCompletion = watchedSec >= Math.max(5, durationSec * 0.8);
  const completed = prev?.completed || reachedCompletion ? 1 : 0;

  db.prepare(
    `INSERT INTO video_progress (user_id, video_id, watched_sec, duration_sec, completed, last_watched_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, video_id) DO UPDATE SET
       watched_sec = MAX(watched_sec, excluded.watched_sec),
       duration_sec = excluded.duration_sec,
       completed = MAX(completed, excluded.completed),
       last_watched_at = datetime('now')`
  ).run(req.user!.id, videoId, watchedSec, durationSec, completed);

  let xpAdded = 0;
  if (completed === 1 && (!prev || prev.completed === 0)) {
    const awarded = awardXpIdempotent(req.user!.id, 'video', `video_complete_${videoId}`, 25, `Hoàn thành xem video #${videoId}`);
    if (awarded) xpAdded = 25;
  }
  res.json({ ok: true, completed: Boolean(completed), xpAdded, user: getUserProfileById(req.user!.id) });
});

app.post('/api/videos/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
  const videoId = Number(req.params.id);
  const existing = db
    .prepare('SELECT is_favorite FROM video_progress WHERE user_id = ? AND video_id = ?')
    .get(req.user!.id, videoId) as { is_favorite: number } | undefined;
  const next = existing?.is_favorite ? 0 : 1;
  db.prepare(
    `INSERT INTO video_progress (user_id, video_id, is_favorite)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, video_id) DO UPDATE SET is_favorite = excluded.is_favorite`
  ).run(req.user!.id, videoId, next);
  res.json({ isFavorite: Boolean(next) });
});

app.post(
  '/api/admin/videos',
  requireAdminOrEditor,
  uploadVideoWithThumb.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  (req, res) => {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const videoFile = files?.video?.[0];
    if (!videoFile) {
      res.status(400).json({ error: 'Vui lòng tải lên tệp video MP4 hoặc WEBM từ máy tính.' });
      return;
    }
    const thumbFile = files?.thumbnail?.[0];
    const b = req.body ?? {};
    const videoUrl = `/uploads/videos/${videoFile.filename}`;
    const thumbnailUrl = thumbFile
      ? `/uploads/images/${thumbFile.filename}`
      : '/src/assets/images/hero_physics_lab_1796227475694.jpg';

    const info = db
      .prepare(
        `INSERT INTO videos (
          title, description, grade, chapter_id, lesson_id, problem_type_id,
          level, teacher_name, duration_sec, video_url, thumbnail_url, order_index, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.title || videoFile.originalname),
        String(b.description || ''),
        Number(b.grade || 11),
        String(b.chapterId || 'ch11_1'),
        b.lessonId ? String(b.lessonId) : null,
        b.problemTypeId ? String(b.problemTypeId) : null,
        String(b.level || 'basic'),
        String(b.teacherName || 'Giáo viên Vật lý'),
        Number(b.durationSec || 0),
        videoUrl,
        thumbnailUrl,
        Number(b.orderIndex || 1),
        b.isPublished === 'false' || b.isPublished === false ? 0 : 1
      );

    const created = db.prepare('SELECT * FROM videos WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ video: mapVideoRow(created) });
  }
);

app.put(
  '/api/admin/videos/:id',
  requireAdminOrEditor,
  uploadVideoWithThumb.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  (req, res) => {
    const videoId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM videos WHERE id = ?').get(videoId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy video.' });
      return;
    }
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const b = req.body ?? {};

    let videoUrl = existing.video_url;
    if (files?.video?.[0]) {
      removeUploadedFileSafely(existing.video_url);
      videoUrl = `/uploads/videos/${files.video[0].filename}`;
    }

    let thumbnailUrl = existing.thumbnail_url;
    if (files?.thumbnail?.[0]) {
      removeUploadedFileSafely(existing.thumbnail_url);
      thumbnailUrl = `/uploads/images/${files.thumbnail[0].filename}`;
    }

    db.prepare(
      `UPDATE videos SET
        title = ?, description = ?, grade = ?, chapter_id = ?, lesson_id = ?,
        problem_type_id = ?, level = ?, order_index = ?, is_published = ?,
        video_url = ?, thumbnail_url = ?
       WHERE id = ?`
    ).run(
      String(b.title ?? existing.title),
      String(b.description ?? existing.description),
      Number(b.grade ?? existing.grade),
      String(b.chapterId ?? existing.chapter_id),
      b.lessonId !== undefined ? (b.lessonId || null) : existing.lesson_id,
      b.problemTypeId !== undefined ? (b.problemTypeId || null) : existing.problem_type_id,
      String(b.level ?? existing.level),
      Number(b.orderIndex ?? existing.order_index),
      b.isPublished !== undefined ? (b.isPublished === 'true' || b.isPublished === true ? 1 : 0) : existing.is_published,
      videoUrl,
      thumbnailUrl,
      videoId
    );
    const updated = db.prepare('SELECT * FROM videos WHERE id = ?').get(videoId);
    res.json({ video: mapVideoRow(updated) });
  }
);

app.delete('/api/admin/videos/:id', requireAdminOrEditor, (req, res) => {
  const videoId = Number(req.params.id);
  const existing = db.prepare('SELECT video_url, thumbnail_url FROM videos WHERE id = ?').get(videoId) as
    | { video_url: string; thumbnail_url: string }
    | undefined;
  if (existing) {
    removeUploadedFileSafely(existing.video_url);
    removeUploadedFileSafely(existing.thumbnail_url);
  }
  db.prepare('DELETE FROM videos WHERE id = ?').run(videoId);
  res.json({ ok: true });
});

// ==================== QUESTIONS, PRACTICE ARENA & EXAM ====================
app.get('/api/questions', (req: AuthedRequest, res) => {
  const userId = req.user?.id ?? null;
  const rows = db.prepare('SELECT * FROM questions ORDER BY grade, chapter_id, difficulty').all() as any[];
  const favSet = new Set(
    userId
      ? (db.prepare('SELECT question_id FROM question_favorites WHERE user_id = ?').all(userId) as { question_id: string }[]).map(
          (x) => x.question_id
        )
      : []
  );
  res.json(
    rows.map((r) => ({
      id: r.id,
      grade: r.grade,
      chapterId: r.chapter_id,
      lessonId: r.lesson_id || undefined,
      problemTypeId: r.problem_type_id || undefined,
      type: r.type,
      difficulty: r.difficulty,
      stemVi: r.stem_vi,
      options: JSON.parse(r.options_json || '[]'),
      correctAnswer: r.correct_answer,
      explanationVi: r.explanation_vi,
      formulaIds: JSON.parse(r.formula_ids_json || '[]'),
      defaultErrorCategory: r.default_error_category || 'unclassified',
      isFavorite: favSet.has(r.id),
    }))
  );
});

app.post('/api/questions/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
  const qId = req.params.id;
  const exists = db
    .prepare('SELECT 1 FROM question_favorites WHERE user_id = ? AND question_id = ?')
    .get(req.user!.id, qId);
  if (exists) {
    db.prepare('DELETE FROM question_favorites WHERE user_id = ? AND question_id = ?').run(req.user!.id, qId);
    res.json({ isFavorite: false });
  } else {
    db.prepare('INSERT INTO question_favorites (user_id, question_id) VALUES (?, ?)').run(req.user!.id, qId);
    res.json({ isFavorite: true });
  }
});

app.post('/api/quiz/submit', requireAuth, (req: AuthedRequest, res) => {
  const { mode = 'practice', grade = null, chapterId = null, durationSec = 0, graded = [] } = req.body ?? {};
  const userId = req.user!.id;
  const totalQuestions = Array.isArray(graded) ? graded.length : 0;
  if (totalQuestions === 0) {
    res.status(400).json({ error: 'Không có câu hỏi nào để chấm điểm.' });
    return;
  }

  let correctCount = 0;
  for (const g of graded) {
    if (g.isCorrect) correctCount++;
  }
  const score10 = Math.round((correctCount / totalQuestions) * 100) / 10;
  const today = new Date().toISOString().slice(0, 10);

  // Anti-exploit XP: cap per-question XP and allow XP per unique attempt + resolved wrong answers
  const basePerCorrect = mode === 'exam' ? 12 : mode === 'wrong_review' ? 15 : 10;
  const xpAwarded = correctCount * basePerCorrect + (totalQuestions >= 5 && correctCount > 0 ? 10 : 0);

  const info = db
    .prepare(
      `INSERT INTO quiz_attempts (user_id, mode, grade, chapter_id, total_questions, correct_count, score_10, duration_sec, xp_awarded, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, String(mode), grade ? Number(grade) : null, chapterId ? String(chapterId) : null, totalQuestions, correctCount, score10, Number(durationSec), xpAwarded, JSON.stringify(graded));

  const attemptId = Number(info.lastInsertRowid);

  // Record wrong answers or resolve existing ones
  let resolvedAny = false;
  for (const g of graded) {
    if (!g.isCorrect) {
      db.prepare(
        `INSERT INTO wrong_answers (user_id, question_id, attempt_id, selected_answer, correct_answer, error_type)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(userId, String(g.questionId), attemptId, String(g.selectedAnswer ?? '(Chưa chọn)'), String(g.correctAnswer ?? ''), String(g.errorCategory || 'unclassified'));
    } else {
      const updated = db
        .prepare('UPDATE wrong_answers SET resolved = 1 WHERE user_id = ? AND question_id = ? AND resolved = 0')
        .run(userId, String(g.questionId));
      if (updated.changes > 0) resolvedAny = true;
    }
  }

  // Update study_sessions
  const mins = Math.max(1, Math.round(Number(durationSec) / 60));
  db.prepare(
    `INSERT INTO study_sessions (user_id, date_str, minutes, questions_answered, correct_answers, xp_earned)
     VALUES (?, ?, ?, ?, ?, 0)
     ON CONFLICT(user_id, date_str) DO UPDATE SET
       minutes = minutes + excluded.minutes,
       questions_answered = questions_answered + excluded.questions_answered,
       correct_answers = correct_answers + excluded.correct_answers`
  ).run(userId, today, mins, totalQuestions, correctCount);

  if (xpAwarded > 0) {
    awardXpIdempotent(userId, 'quiz', `quiz_attempt_${attemptId}`, xpAwarded, `Hoàn thành bài luyện tập (${correctCount}/${totalQuestions})`);
  }

  advanceMissionProgress(userId, 'answer_5_questions', totalQuestions);
  if (totalQuestions >= 5) advanceMissionProgress(userId, 'complete_topic', 1);
  if (resolvedAny || mode === 'wrong_review') advanceMissionProgress(userId, 'review_wrong', 1);

  res.json({
    attemptId,
    correctCount,
    totalQuestions,
    score10,
    xpAwarded,
    user: getUserProfileById(userId),
  });
});

app.put('/api/wrong-answers/:id/category', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { errorType, resolved } = req.body ?? {};
  if (errorType !== undefined) {
    db.prepare('UPDATE wrong_answers SET error_type = ? WHERE id = ? AND user_id = ?').run(
      String(errorType),
      id,
      req.user!.id
    );
  }
  if (resolved !== undefined) {
    db.prepare('UPDATE wrong_answers SET resolved = ? WHERE id = ? AND user_id = ?').run(
      resolved ? 1 : 0,
      id,
      req.user!.id
    );
  }
  res.json({ ok: true });
});

app.post('/api/admin/questions', requireAdminOrEditor, (req, res) => {
  const b = req.body ?? {};
  const id = String(b.id || `q_custom_${Date.now()}`);
  db.prepare(
    `INSERT INTO questions (
      id, grade, chapter_id, lesson_id, problem_type_id, type, difficulty,
      stem_vi, options_json, correct_answer, explanation_vi, formula_ids_json, default_error_category
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    Number(b.grade || 10),
    String(b.chapterId || 'ch10_1'),
    b.lessonId || null,
    b.problemTypeId || null,
    String(b.type || 'mcq'),
    Number(b.difficulty || 1),
    String(b.stemVi || ''),
    JSON.stringify(b.options ?? []),
    String(b.correctAnswer || ''),
    String(b.explanationVi || ''),
    JSON.stringify(b.formulaIds ?? []),
    String(b.defaultErrorCategory || 'unclassified')
  );
  res.status(201).json({ id });
});

app.delete('/api/admin/questions/:id', requireAdminOrEditor, (req, res) => {
  db.prepare('DELETE FROM questions WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==================== 2D LAB HISTORY & FAVORITES ====================
app.post('/api/lab/run', requireAuth, (req: AuthedRequest, res) => {
  const { experimentId, params = {}, results = [] } = req.body ?? {};
  const userId = req.user!.id;
  db.prepare('INSERT INTO experiment_history (user_id, experiment_id, params_json, results_json) VALUES (?, ?, ?, ?)').run(
    userId,
    String(experimentId),
    JSON.stringify(params),
    JSON.stringify(results)
  );
  const awarded = awardXpIdempotent(userId, 'lab', `lab_first_${experimentId}`, 20, `Thực hành thí nghiệm 2D: ${experimentId}`);
  advanceMissionProgress(userId, 'run_experiment', 1);
  res.json({ ok: true, xpAdded: awarded ? 20 : 0, user: getUserProfileById(userId) });
});

app.post('/api/lab/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
  const expId = req.params.id;
  const exists = db
    .prepare('SELECT 1 FROM experiment_favorites WHERE user_id = ? AND experiment_id = ?')
    .get(req.user!.id, expId);
  if (exists) {
    db.prepare('DELETE FROM experiment_favorites WHERE user_id = ? AND experiment_id = ?').run(req.user!.id, expId);
    res.json({ isFavorite: false });
  } else {
    db.prepare('INSERT INTO experiment_favorites (user_id, experiment_id) VALUES (?, ?)').run(req.user!.id, expId);
    res.json({ isFavorite: true });
  }
});

app.get('/api/lab/history', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM experiment_history WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(req.user!.id) as any[];
  const favs = (
    db.prepare('SELECT experiment_id FROM experiment_favorites WHERE user_id = ?').all(req.user!.id) as {
      experiment_id: string;
    }[]
  ).map((f) => f.experiment_id);
  res.json({
    history: rows.map((r) => ({
      id: r.id,
      experimentId: r.experiment_id,
      params: JSON.parse(r.params_json || '{}'),
      results: JSON.parse(r.results_json || '[]'),
      createdAt: r.created_at,
    })),
    favorites: favs,
  });
});

// ==================== AI TUTOR & AI VISION SOLVER ====================
app.get('/api/ai/conversations', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30')
    .all(req.user!.id) as any[];
  res.json(
    rows.map((r) => ({
      id: r.id,
      mode: r.mode,
      title: r.title,
      messages: JSON.parse(r.messages_json || '[]'),
      updatedAt: r.updated_at,
    }))
  );
});

app.delete('/api/ai/conversations/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM ai_conversations WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

app.post('/api/ai/tutor', requireAuth, uploadImage.single('image'), async (req: AuthedRequest, res) => {
  try {
    const mode = (req.body?.mode || 'qa') as 'qa' | 'tutor' | 'solve' | 'analyze' | 'review';
    const message = String(req.body?.message ?? '').trim();
    const conversationId = req.body?.conversationId ? Number(req.body.conversationId) : null;
    const language = req.body?.language === 'en' ? 'en' : 'vi';

    if (!message && !req.file) {
      res.status(400).json({ error: 'Vui lòng nhập câu hỏi hoặc tải ảnh bài tập.' });
      return;
    }

    let existingConv: any = null;
    let history: { role: 'user' | 'model'; text: string; imageUrl?: string }[] = [];
    if (conversationId) {
      existingConv = db
        .prepare('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?')
        .get(conversationId, req.user!.id);
      if (existingConv) history = JSON.parse(existingConv.messages_json || '[]');
    }

    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;
    let imageUrl: string | undefined;
    if (req.file) {
      imageBase64 = fs.readFileSync(req.file.path).toString('base64');
      imageMimeType = req.file.mimetype;
      imageUrl = `/uploads/images/${req.file.filename}`;
    }

    const aiRes = await runAiTutor({
      mode,
      message: message || 'Hãy phân tích hình ảnh bài tập Vật lý này.',
      history: history.map((h) => ({ role: h.role, text: h.text })),
      imageBase64,
      imageMimeType,
      language,
    });

    const updatedMessages = [
      ...history,
      { role: 'user', text: message || '(Đã gửi hình ảnh)', imageUrl },
      {
        role: 'model',
        text: aiRes.replyMarkdown,
        relatedFormulaIds: aiRes.relatedFormulaIds,
        recommendedProblemTypeId: aiRes.recommendedProblemTypeId,
      },
    ];

    let savedId = conversationId;
    if (existingConv) {
      db.prepare("UPDATE ai_conversations SET mode = ?, messages_json = ?, updated_at = datetime('now') WHERE id = ?").run(
        mode,
        JSON.stringify(updatedMessages),
        conversationId
      );
    } else {
      const title = (message || 'Hội thoại ảnh Vật lý').slice(0, 60);
      const info = db
        .prepare('INSERT INTO ai_conversations (user_id, mode, title, messages_json) VALUES (?, ?, ?, ?)')
        .run(req.user!.id, mode, title, JSON.stringify(updatedMessages));
      savedId = Number(info.lastInsertRowid);
    }

    res.json({
      conversationId: savedId,
      replyMarkdown: aiRes.replyMarkdown,
      relatedFormulaIds: aiRes.relatedFormulaIds,
      recommendedProblemTypeId: aiRes.recommendedProblemTypeId,
      messages: updatedMessages,
    });
  } catch (err: any) {
    if (err?.message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'Chức năng AI Tutor đang chờ cấu hình GEMINI_API_KEY trong phần Settings → Secrets.',
      });
      return;
    }
    res.status(500).json({ error: err?.message || 'Lỗi khi gọi Gemini AI Tutor.' });
  }
});

app.post('/api/ai/vision/extract', requireAuth, uploadImage.array('images', 4), async (req: AuthedRequest, res) => {
  try {
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Vui lòng chụp hoặc tải lên ít nhất 1 ảnh đề bài.' });
      return;
    }

    const payloadImages = files.map((f) => ({
      base64: fs.readFileSync(f.path).toString('base64'),
      mimeType: f.mimetype,
      url: `/uploads/images/${f.filename}`,
    }));

    const extracted = await extractVisionProblem(
      payloadImages.map((i) => ({ base64: i.base64, mimeType: i.mimeType }))
    );

    res.json({
      imageUrls: payloadImages.map((i) => i.url),
      ...extracted,
    });
  } catch (err: any) {
    if (err?.message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'AI Vision Solver đang chờ cấu hình GEMINI_API_KEY trong phần Settings → Secrets.',
      });
      return;
    }
    res.status(500).json({ error: err?.message || 'Không thể nhận diện hình ảnh lúc này.' });
  }
});

app.post('/api/ai/vision/solve', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { confirmedText, diagramAnalysis = '', mode = 'detailed', imageUrls = [] } = req.body ?? {};
    if (!String(confirmedText ?? '').trim()) {
      res.status(400).json({ error: 'Nội dung đề bài không được để trống.' });
      return;
    }

    const imagesForAi: { base64: string; mimeType: string }[] = [];
    for (const u of Array.isArray(imageUrls) ? imageUrls : []) {
      if (typeof u === 'string' && u.startsWith('/uploads/images/')) {
        const filePath = path.resolve(UPLOADS_DIR, u.replace(/^\/uploads\//, ''));
        if (filePath.startsWith(UPLOAD_IMAGES_DIR + path.sep) && fs.existsSync(filePath)) {
          const ext = path.extname(filePath).toLowerCase();
          const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          imagesForAi.push({ base64: fs.readFileSync(filePath).toString('base64'), mimeType: mime });
        }
      }
    }

    const solved = await solveVisionProblem({
      confirmedText: String(confirmedText),
      diagramAnalysis: String(diagramAnalysis),
      mode,
      images: imagesForAi,
    });

    const primaryImageUrl = Array.isArray(imageUrls) && imageUrls[0] ? String(imageUrls[0]) : '';
    const info = db
      .prepare(
        `INSERT INTO vision_history (
          user_id, mode, image_url, extracted_text, solution_markdown,
          detected_grade, detected_chapter, detected_problem_type_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        String(mode),
        primaryImageUrl,
        String(confirmedText),
        solved.solutionMarkdown,
        solved.detectedGrade || null,
        solved.detectedChapterId || null,
        solved.detectedProblemTypeId || null
      );

    // Fetch matching videos from library for the detected problem type / chapter
    const recommendedVideos = db
      .prepare(
        `SELECT * FROM videos
         WHERE is_published = 1
           AND (problem_type_id = ? OR chapter_id = ?)
         ORDER BY CASE WHEN problem_type_id = ? THEN 0 ELSE 1 END, order_index LIMIT 5`
      )
      .all(solved.detectedProblemTypeId || '', solved.detectedChapterId || '', solved.detectedProblemTypeId || '')
      .map(mapVideoRow);

    const similarQuestions = db
      .prepare(
        `SELECT id, grade, chapter_id as chapterId, stem_vi as stemVi, difficulty
         FROM questions
         WHERE problem_type_id = ? OR chapter_id = ?
         LIMIT 5`
      )
      .all(solved.detectedProblemTypeId || '', solved.detectedChapterId || '');

    res.json({
      historyId: info.lastInsertRowid,
      ...solved,
      recommendedVideos,
      similarQuestions,
    });
  } catch (err: any) {
    if (err?.message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'AI Vision Solver đang chờ cấu hình GEMINI_API_KEY trong phần Settings → Secrets.',
      });
      return;
    }
    res.status(500).json({ error: err?.message || 'Lỗi khi phân tích và giải bài tập.' });
  }
});

app.get('/api/ai/vision/history', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM vision_history WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id) as any[];
  res.json(
    rows.map((r) => ({
      id: r.id,
      mode: r.mode,
      imageUrl: r.image_url,
      extractedText: r.extracted_text,
      solutionMarkdown: r.solution_markdown,
      detectedGrade: r.detected_grade,
      detectedChapter: r.detected_chapter,
      detectedProblemTypeId: r.detected_problem_type_id,
      isFavorite: Boolean(r.is_favorite),
      createdAt: r.created_at,
    }))
  );
});

app.post('/api/ai/vision/history/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT is_favorite FROM vision_history WHERE id = ? AND user_id = ?').get(id, req.user!.id) as
    | { is_favorite: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy lịch sử giải bài.' });
    return;
  }
  const next = row.is_favorite ? 0 : 1;
  db.prepare('UPDATE vision_history SET is_favorite = ? WHERE id = ?').run(next, id);
  res.json({ isFavorite: Boolean(next) });
});

app.delete('/api/ai/vision/history/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT image_url FROM vision_history WHERE id = ? AND user_id = ?').get(id, req.user!.id) as
    | { image_url: string }
    | undefined;
  if (row) removeUploadedFileSafely(row.image_url);
  db.prepare('DELETE FROM vision_history WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

// ==================== DOCUMENT LIBRARY ====================
app.get('/api/documents', (req: AuthedRequest, res) => {
  const userId = req.user?.id ?? null;
  const rows = db.prepare('SELECT * FROM documents ORDER BY grade, id DESC').all() as any[];
  const favSet = new Set(
    userId
      ? (db.prepare('SELECT document_id FROM document_favorites WHERE user_id = ?').all(userId) as { document_id: number }[]).map(
          (x) => x.document_id
        )
      : []
  );
  res.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      grade: r.grade,
      category: r.category,
      fileUrl: r.file_url,
      fileType: r.file_type,
      fileSizeBytes: r.file_size_bytes,
      createdAt: r.created_at,
      isFavorite: favSet.has(r.id),
    }))
  );
});

app.post('/api/documents/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
  const docId = Number(req.params.id);
  const exists = db
    .prepare('SELECT 1 FROM document_favorites WHERE user_id = ? AND document_id = ?')
    .get(req.user!.id, docId);
  if (exists) {
    db.prepare('DELETE FROM document_favorites WHERE user_id = ? AND document_id = ?').run(req.user!.id, docId);
    res.json({ isFavorite: false });
  } else {
    db.prepare('INSERT INTO document_favorites (user_id, document_id) VALUES (?, ?)').run(req.user!.id, docId);
    res.json({ isFavorite: true });
  }
});

app.post('/api/admin/documents', requireAdminOrEditor, uploadDoc.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Vui lòng chọn tệp tài liệu.' });
    return;
  }
  const b = req.body ?? {};
  const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'FILE';
  const url = `/uploads/documents/${req.file.filename}`;
  const info = db
    .prepare(
      'INSERT INTO documents (title, description, grade, category, file_url, file_type, file_size_bytes) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      String(b.title || req.file.originalname),
      String(b.description || ''),
      Number(b.grade || 11),
      String(b.category || 'reference'),
      url,
      ext,
      req.file.size
    );
  res.status(201).json({ id: info.lastInsertRowid, fileUrl: url });
});

app.delete('/api/admin/documents/:id', requireAdminOrEditor, (req, res) => {
  const docId = Number(req.params.id);
  const existing = db.prepare('SELECT file_url FROM documents WHERE id = ?').get(docId) as { file_url: string } | undefined;
  if (existing) removeUploadedFileSafely(existing.file_url);
  db.prepare('DELETE FROM documents WHERE id = ?').run(docId);
  res.json({ ok: true });
});

// ==================== GLOBAL SEARCH ====================
app.get('/api/search', (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  if (!q) {
    res.json({ lessons: [], formulas: [], problemTypes: [], videos: [], documents: [] });
    return;
  }
  const like = `%${q}%`;
  const lessons = db
    .prepare('SELECT id, grade, title_vi as titleVi, chapter_id as chapterId FROM lessons WHERE lower(title_vi) LIKE ? OR lower(core_knowledge_vi) LIKE ? LIMIT 6')
    .all(like, like);
  const formulas = db
    .prepare('SELECT id, grade, name_vi as nameVi, latex, topic_vi as topicVi FROM formulas WHERE lower(name_vi) LIKE ? OR lower(topic_vi) LIKE ? OR lower(latex) LIKE ? LIMIT 8')
    .all(like, like, like);
  const problemTypes = db
    .prepare('SELECT id, grade, title_vi as titleVi, chapter_id as chapterId FROM problem_types WHERE lower(title_vi) LIKE ? OR lower(description_vi) LIKE ? LIMIT 6')
    .all(like, like);
  const videos = db
    .prepare('SELECT id, grade, title, problem_type_id as problemTypeId FROM videos WHERE is_published = 1 AND (lower(title) LIKE ? OR lower(description) LIKE ?) LIMIT 6')
    .all(like, like);
  const documents = db
    .prepare('SELECT id, grade, title, category FROM documents WHERE lower(title) LIKE ? OR lower(description) LIKE ? LIMIT 5')
    .all(like, like);

  res.json({ lessons, formulas, problemTypes, videos, documents });
});

// ==================== MULTER / API ERROR HANDLER ====================
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err) {
    res.status(400).json({ error: err.message || 'Lỗi xử lý dữ liệu.' });
    return;
  }
  res.status(500).json({ error: 'Lỗi máy chủ.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PHYSILEARN server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
