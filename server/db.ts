import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SEED_FORMULAS } from './seedFormulas.ts';
import { SEED_CHAPTERS, SEED_LESSONS, SEED_PROBLEM_TYPES } from './seedCurriculum.ts';
import { SEED_QUESTIONS } from './seedQuestions.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
export const UPLOAD_VIDEOS_DIR = path.join(UPLOADS_DIR, 'videos');
export const UPLOAD_IMAGES_DIR = path.join(UPLOADS_DIR, 'images');
export const UPLOAD_DOCS_DIR = path.join(UPLOADS_DIR, 'documents');

for (const dir of [DATA_DIR, UPLOADS_DIR, UPLOAD_VIDEOS_DIR, UPLOAD_IMAGES_DIR, UPLOAD_DOCS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const DB_PATH = path.join(DATA_DIR, 'physilearn.db');
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      grade INTEGER NOT NULL DEFAULT 11,
      avatar_url TEXT NOT NULL DEFAULT '',
      xp INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      theme TEXT NOT NULL DEFAULT 'light',
      language TEXT NOT NULL DEFAULT 'vi',
      textbook TEXT NOT NULL DEFAULT 'kntt',
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      bgm_enabled INTEGER NOT NULL DEFAULT 0,
      sound_volume REAL NOT NULL DEFAULT 0.45,
      intro_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reset_code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      grade INTEGER NOT NULL,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      grade INTEGER NOT NULL,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      textbooks_json TEXT NOT NULL,
      objectives_json TEXT NOT NULL,
      core_knowledge_vi TEXT NOT NULL,
      definitions_json TEXT NOT NULL,
      laws_json TEXT NOT NULL,
      formula_ids_json TEXT NOT NULL,
      physics_nature_vi TEXT NOT NULL,
      graph_description_vi TEXT NOT NULL,
      examples_json TEXT NOT NULL,
      exercises_json TEXT NOT NULL,
      quiz_json TEXT NOT NULL,
      summary_vi TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lesson_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'illustration',
      position TEXT NOT NULL DEFAULT 'middle',
      order_index INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS problem_types (
      id TEXT PRIMARY KEY,
      grade INTEGER NOT NULL,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_vi TEXT NOT NULL,
      recognition_signs_json TEXT NOT NULL,
      key_knowledge_json TEXT NOT NULL,
      formula_ids_json TEXT NOT NULL,
      solving_method_vi TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      common_mistakes_json TEXT NOT NULL,
      sample_exercises_json TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      grade INTEGER NOT NULL,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      lesson_id TEXT,
      problem_type_id TEXT,
      level TEXT NOT NULL DEFAULT 'basic',
      teacher_name TEXT NOT NULL DEFAULT 'Ban chuyên môn Vật lý',
      duration_sec INTEGER NOT NULL DEFAULT 0,
      video_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL DEFAULT '',
      order_index INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS video_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      watched_sec REAL NOT NULL DEFAULT 0,
      duration_sec REAL NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      last_watched_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, video_id)
    );

    CREATE TABLE IF NOT EXISTS formulas (
      id TEXT PRIMARY KEY,
      grade INTEGER NOT NULL,
      chapter_id TEXT NOT NULL,
      topic_vi TEXT NOT NULL,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      latex TEXT NOT NULL,
      meaning_vi TEXT NOT NULL,
      variables_json TEXT NOT NULL,
      si_units_vi TEXT NOT NULL,
      conditions_vi TEXT NOT NULL,
      special_cases_vi TEXT NOT NULL,
      transformations_json TEXT NOT NULL,
      example_vi TEXT NOT NULL,
      common_errors_vi TEXT NOT NULL,
      memory_tip_vi TEXT NOT NULL,
      related_ids_json TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'core',
      textbooks_json TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'verified',
      calculator_id TEXT
    );

    CREATE TABLE IF NOT EXISTS formula_favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      formula_id TEXT NOT NULL REFERENCES formulas(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, formula_id)
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      grade INTEGER NOT NULL,
      chapter_id TEXT NOT NULL,
      lesson_id TEXT,
      problem_type_id TEXT,
      type TEXT NOT NULL DEFAULT 'mcq',
      difficulty INTEGER NOT NULL DEFAULT 1,
      stem_vi TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      explanation_vi TEXT NOT NULL,
      formula_ids_json TEXT NOT NULL,
      default_error_category TEXT DEFAULT 'unclassified',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS question_favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      grade INTEGER,
      chapter_id TEXT,
      total_questions INTEGER NOT NULL,
      correct_count INTEGER NOT NULL,
      score_10 REAL NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      xp_awarded INTEGER NOT NULL DEFAULT 0,
      details_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wrong_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      attempt_id INTEGER REFERENCES quiz_attempts(id) ON DELETE SET NULL,
      selected_answer TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      error_type TEXT NOT NULL DEFAULT 'unclassified',
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS learning_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      completed INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      last_position TEXT NOT NULL DEFAULT 'objectives',
      time_spent_sec INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS experiment_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      experiment_id TEXT NOT NULL,
      params_json TEXT NOT NULL,
      results_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS experiment_favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      experiment_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, experiment_id)
    );

    CREATE TABLE IF NOT EXISTS study_sessions (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date_str TEXT NOT NULL,
      minutes INTEGER NOT NULL DEFAULT 0,
      questions_answered INTEGER NOT NULL DEFAULT 0,
      correct_answers INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, date_str)
    );

    CREATE TABLE IF NOT EXISTS xp_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL,
      source_key TEXT NOT NULL,
      amount INTEGER NOT NULL,
      description_vi TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, source_key)
    );

    CREATE TABLE IF NOT EXISTS daily_missions (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date_str TEXT NOT NULL,
      mission_key TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      target INTEGER NOT NULL DEFAULT 1,
      completed INTEGER NOT NULL DEFAULT 0,
      xp_reward INTEGER NOT NULL DEFAULT 25,
      PRIMARY KEY (user_id, date_str, mission_key)
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      grade INTEGER NOT NULL,
      category TEXT NOT NULL DEFAULT 'reference',
      file_url TEXT NOT NULL,
      file_type TEXT NOT NULL DEFAULT 'HTML',
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS document_favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, document_id)
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL DEFAULT 'qa',
      title TEXT NOT NULL,
      messages_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vision_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL DEFAULT 'detailed',
      image_url TEXT NOT NULL,
      extracted_text TEXT NOT NULL,
      solution_markdown TEXT NOT NULL,
      detected_grade INTEGER,
      detected_chapter TEXT,
      detected_problem_type_id TEXT,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  // 1. Seed Chapters
  const insertChapter = db.prepare(`
    INSERT OR IGNORE INTO chapters (id, grade, title_vi, title_en, order_index)
    VALUES (@id, @grade, @titleVi, @titleEn, @orderIndex)
  `);
  for (const ch of SEED_CHAPTERS) {
    insertChapter.run(ch);
  }

  // 2. Seed Formulas (upsert verified formulas cleanly without wiping admin edits if custom)
  const insertFormula = db.prepare(`
    INSERT OR IGNORE INTO formulas (
      id, grade, chapter_id, topic_vi, name_vi, name_en, latex, meaning_vi,
      variables_json, si_units_vi, conditions_vi, special_cases_vi,
      transformations_json, example_vi, common_errors_vi, memory_tip_vi,
      related_ids_json, tier, textbooks_json, verification_status, calculator_id
    ) VALUES (
      @id, @grade, @chapterId, @topicVi, @nameVi, @nameEn, @latex, @meaningVi,
      @variablesJson, @siUnitsVi, @conditionsVi, @specialCasesVi,
      @transformationsJson, @exampleVi, @commonErrorsVi, @memoryTipVi,
      @relatedIdsJson, @tier, @textbooksJson, @verificationStatus, @calculatorId
    )
  `);
  for (const f of SEED_FORMULAS) {
    insertFormula.run({
      id: f.id,
      grade: f.grade,
      chapterId: f.chapterId,
      topicVi: f.topicVi,
      nameVi: f.nameVi,
      nameEn: f.nameEn,
      latex: f.latex,
      meaningVi: f.meaningVi,
      variablesJson: JSON.stringify(f.variables),
      siUnitsVi: f.siUnitsVi,
      conditionsVi: f.conditionsVi,
      specialCasesVi: f.specialCasesVi,
      transformationsJson: JSON.stringify(f.transformations),
      exampleVi: f.exampleVi,
      commonErrorsVi: f.commonErrorsVi,
      memoryTipVi: f.memoryTipVi,
      relatedIdsJson: JSON.stringify(f.relatedIds),
      tier: f.tier,
      textbooksJson: JSON.stringify(f.textbooks),
      verificationStatus: f.verificationStatus,
      calculatorId: f.calculatorId ?? null,
    });
  }

  // 3. Seed Lessons
  const insertLesson = db.prepare(`
    INSERT OR IGNORE INTO lessons (
      id, chapter_id, grade, title_vi, title_en, textbooks_json,
      objectives_json, core_knowledge_vi, definitions_json, laws_json,
      formula_ids_json, physics_nature_vi, graph_description_vi,
      examples_json, exercises_json, quiz_json, summary_vi, order_index
    ) VALUES (
      @id, @chapterId, @grade, @titleVi, @titleEn, @textbooksJson,
      @objectivesJson, @coreKnowledgeVi, @definitionsJson, @lawsJson,
      @formulaIdsJson, @physicsNatureVi, @graphDescriptionVi,
      @examplesJson, @exercisesJson, @quizJson, @summaryVi, @orderIndex
    )
  `);
  for (const l of SEED_LESSONS) {
    insertLesson.run({
      id: l.id,
      chapterId: l.chapterId,
      grade: l.grade,
      titleVi: l.titleVi,
      titleEn: l.titleEn,
      textbooksJson: JSON.stringify(l.textbooks),
      objectivesJson: JSON.stringify(l.objectivesVi),
      coreKnowledgeVi: l.coreKnowledgeVi,
      definitionsJson: JSON.stringify(l.definitionsVi),
      lawsJson: JSON.stringify(l.lawsVi),
      formulaIdsJson: JSON.stringify(l.formulaIds),
      physicsNatureVi: l.physicsNatureVi,
      graphDescriptionVi: l.graphDescriptionVi,
      examplesJson: JSON.stringify(l.examples),
      exercisesJson: JSON.stringify(l.exercises),
      quizJson: JSON.stringify(l.quiz),
      summaryVi: l.summaryVi,
      orderIndex: l.orderIndex,
    });
  }

  // Seed default diagrams for lessons if none exist
  const imgCount = (db.prepare('SELECT COUNT(*) as c FROM lesson_images').get() as { c: number }).c;
  if (imgCount === 0) {
    const insertImg = db.prepare(`
      INSERT INTO lesson_images (lesson_id, url, caption, description, category, position, order_index)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertImg.run(
      'l10_1_1',
      '/src/assets/images/lesson_mechanics_vectors_1796227476450.jpg',
      'Phân tích lực trên mặt phẳng nghiêng và quỹ đạo chuyển động ném',
      'Sơ đồ minh họa các vector lực và quỹ đạo parabol của vật chuyển động trong trọng trường.',
      'illustration',
      'middle',
      1
    );
    insertImg.run(
      'l10_2_1',
      '/src/assets/images/lesson_mechanics_vectors_1796227476450.jpg',
      'Giản đồ phân tích lực Newton & Lực ma sát',
      'Minh họa phản lực N, trọng lực P và lực ma sát trượt trên mặt nghiêng.',
      'illustration',
      'middle',
      1
    );
    insertImg.run(
      'l11_1_1',
      '/src/assets/images/hero_physics_lab_1796227475694.jpg',
      'Mô hình con lắc đơn, con lắc lò xo và đồ thị dao động điều hòa',
      'Trực quan hóa chu kỳ dao động điều hòa và đường cong li độ theo thời gian.',
      'experiment',
      'middle',
      1
    );
    insertImg.run(
      'l11_2_1',
      '/src/assets/images/lesson_waves_optics_1796227476645.jpg',
      'Giao thoa sóng tròn, thấu kính hội tụ và tổng hợp sóng hình sin',
      'Sơ đồ trực quan hóa cực đại/cực tiểu giao thoa và truyền tia sáng qua thấu kính.',
      'graph',
      'middle',
      1
    );
    insertImg.run(
      'l12_3_1',
      '/src/assets/images/lesson_electromagnetism_1796227476701.jpg',
      'Đường sức từ quanh ống dây Solenoid, nam châm và mạch điện một chiều',
      'Hình minh họa cảm ứng từ B trong lòng ống dây và mạch điện cơ bản.',
      'illustration',
      'middle',
      1
    );
  }

  // 4. Seed Problem Types
  const insertPt = db.prepare(`
    INSERT OR IGNORE INTO problem_types (
      id, grade, chapter_id, title_vi, title_en, description_vi,
      recognition_signs_json, key_knowledge_json, formula_ids_json,
      solving_method_vi, steps_json, common_mistakes_json, sample_exercises_json, order_index
    ) VALUES (
      @id, @grade, @chapterId, @titleVi, @titleEn, @descriptionVi,
      @recognitionSignsJson, @keyKnowledgeJson, @formulaIdsJson,
      @solvingMethodVi, @stepsJson, @commonMistakesJson, @sampleExercisesJson, @orderIndex
    )
  `);
  for (const pt of SEED_PROBLEM_TYPES) {
    insertPt.run({
      id: pt.id,
      grade: pt.grade,
      chapterId: pt.chapterId,
      titleVi: pt.titleVi,
      titleEn: pt.titleEn,
      descriptionVi: pt.descriptionVi,
      recognitionSignsJson: JSON.stringify(pt.recognitionSignsVi),
      keyKnowledgeJson: JSON.stringify(pt.keyKnowledgeVi),
      formulaIdsJson: JSON.stringify(pt.formulaIds),
      solvingMethodVi: pt.solvingMethodVi,
      stepsJson: JSON.stringify(pt.stepsVi),
      commonMistakesJson: JSON.stringify(pt.commonMistakesVi),
      sampleExercisesJson: JSON.stringify(pt.sampleExercises),
      orderIndex: pt.orderIndex,
    });
  }

  // 5. Seed Questions
  const insertQ = db.prepare(`
    INSERT OR IGNORE INTO questions (
      id, grade, chapter_id, lesson_id, problem_type_id, type, difficulty,
      stem_vi, options_json, correct_answer, explanation_vi, formula_ids_json, default_error_category
    ) VALUES (
      @id, @grade, @chapterId, @lessonId, @problemTypeId, @type, @difficulty,
      @stemVi, @optionsJson, @correctAnswer, @explanationVi, @formulaIdsJson, @defaultErrorCategory
    )
  `);
  for (const q of SEED_QUESTIONS) {
    insertQ.run({
      id: q.id,
      grade: q.grade,
      chapterId: q.chapterId,
      lessonId: q.lessonId ?? null,
      problemTypeId: q.problemTypeId ?? null,
      type: q.type,
      difficulty: q.difficulty,
      stemVi: q.stemVi,
      optionsJson: JSON.stringify(q.options),
      correctAnswer: q.correctAnswer,
      explanationVi: q.explanationVi,
      formulaIdsJson: JSON.stringify(q.formulaIds),
      defaultErrorCategory: q.defaultErrorCategory ?? 'unclassified',
    });
  }

  // 6. Seed Downloadable Documents (real generated HTML study sheets saved in uploads/documents)
  const docCount = (db.prepare('SELECT COUNT(*) as c FROM documents').get() as { c: number }).c;
  if (docCount === 0) {
    const docsToSeed = [
      {
        filename: 'so-tay-cong-thuc-vat-ly-10.html',
        title: 'Phiếu tổng hợp công thức Vật lý 10 (GDPT 2018)',
        description: 'Tài liệu ôn tập Động học, Động lực học, Công – Năng lượng, Động lượng và Chuyển động tròn.',
        grade: 10,
        category: 'reference',
        content: `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Công thức Vật lý 10</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.6;color:#172B45}h1{color:#0878D1}</style></head><body><h1>PHYSILEARN – Tổng hợp Vật lý 10</h1><ul><li><b>Gia tốc:</b> a = (v - v₀)/Δt</li><li><b>Độ dịch chuyển:</b> d = v₀t + ½at²</li><li><b>Độc lập thời gian:</b> v² - v₀² = 2ad</li><li><b>Định luật II Newton:</b> F = ma</li><li><b>Lực ma sát trượt:</b> F_ms = μN</li><li><b>Động năng:</b> W_đ = ½mv²</li><li><b>Thế năng:</b> W_t = mgh</li><li><b>Động lượng:</b> p = mv</li></ul></body></html>`,
      },
      {
        filename: 'phieu-bai-tap-dao-dong-11.html',
        title: 'Phiếu bài tập Dao động điều hòa & Con lắc (Lớp 11)',
        description: 'Bộ bài tập tự luận và trắc nghiệm trọng tâm về con lắc lò xo T = 2π√(m/k) và con lắc đơn T = 2π√(l/g).',
        grade: 11,
        category: 'worksheet',
        content: `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu bài tập Dao động 11</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.6;color:#172B45}h1{color:#0878D1}</style></head><body><h1>PHYSILEARN – Phiếu bài tập Dao động Lớp 11</h1><p><b>Bài 1:</b> Con lắc lò xo có m = 0,2 kg, k = 20 N/m. Tính chu kỳ T = 2π√(m/k).</p><p><b>Bài 2:</b> Con lắc đơn dài l = 1 m tại nơi có g = 9,8 m/s², góc lệch α₀ = 6°. Tính chu kỳ T = 2π√(l/g).</p></body></html>`,
      },
      {
        filename: 'de-on-tap-vat-ly-12-nhiet-tu-hat-nhan.html',
        title: 'Đề ôn tập tổng hợp Vật lý 12 (Nhiệt – Từ – Hạt nhân)',
        description: 'Đề tự luyện chuẩn cấu trúc THPT gồm Vật lý nhiệt, Khí lý tưởng, Cảm ứng điện từ và Hạt nhân.',
        grade: 12,
        category: 'exam',
        content: `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Đề ôn tập Vật lý 12</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.6;color:#172B45}h1{color:#0878D1}</style></head><body><h1>PHYSILEARN – Đề ôn tập Vật lý 12</h1><p>1. Phương trình Clapeyron: pV = nRT (T tính bằng Kelvin).</p><p>2. Định luật Faraday: e_c = -ΔΦ/Δt.</p><p>3. Định luật phóng xạ: N(t) = N₀·2^(-t/T).</p></body></html>`,
      },
    ];
    const insertDoc = db.prepare(`
      INSERT INTO documents (title, description, grade, category, file_url, file_type, file_size_bytes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of docsToSeed) {
      const targetPath = path.join(UPLOAD_DOCS_DIR, d.filename);
      fs.writeFileSync(targetPath, d.content, 'utf8');
      const size = Buffer.byteLength(d.content, 'utf8');
      insertDoc.run(d.title, d.description, d.grade, d.category, `/uploads/documents/${d.filename}`, 'HTML', size);
    }
  }

  // 7. Seed one clean starter Student account if no users exist yet (0 fake progress)
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount === 0) {
    const info = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, grade, avatar_url, xp, level, streak_days)
         VALUES (?, ?, ?, 'student', 11, ?, 0, 1, 0)`
      )
      .run(
        'Nguyễn Minh Khoa',
        'student@physilearn.edu.vn',
        hashPassword('PhysiLearn@2026'),
        '/src/assets/images/physilearn_emblem_1796227473560.jpg'
      );
    db.prepare(`INSERT INTO user_settings (user_id) VALUES (?)`).run(info.lastInsertRowid);
  }
}

export function ensureDailyMissionsForUser(userId: number, dateStr: string) {
  const existing = db
    .prepare('SELECT COUNT(*) as c FROM daily_missions WHERE user_id = ? AND date_str = ?')
    .get(userId, dateStr) as { c: number };
  if (existing.c > 0) return;

  const defaults = [
    { key: 'learn_lesson', target: 1, xp: 30 },
    { key: 'answer_5_questions', target: 5, xp: 40 },
    { key: 'run_experiment', target: 1, xp: 25 },
    { key: 'review_wrong', target: 1, xp: 35 },
    { key: 'complete_topic', target: 1, xp: 50 },
  ];
  const insert = db.prepare(`
    INSERT OR IGNORE INTO daily_missions (user_id, date_str, mission_key, progress, target, completed, xp_reward)
    VALUES (?, ?, ?, 0, ?, 0, ?)
  `);
  for (const m of defaults) {
    insert.run(userId, dateStr, m.key, m.target, m.xp);
  }
}

export function awardXpIdempotent(
  userId: number,
  sourceType: string,
  sourceKey: string,
  amount: number,
  descriptionVi: string
): boolean {
  if (amount <= 0) return false;
  const existing = db
    .prepare('SELECT id FROM xp_transactions WHERE user_id = ? AND source_key = ?')
    .get(userId, sourceKey);
  if (existing) return false;

  const today = new Date().toISOString().slice(0, 10);
  const tx = db.transaction(() => {
    db.prepare(
      'INSERT INTO xp_transactions (user_id, source_type, source_key, amount, description_vi) VALUES (?, ?, ?, ?, ?)'
    ).run(userId, sourceType, sourceKey, amount, descriptionVi);

    const user = db.prepare('SELECT xp, streak_days, last_active_date FROM users WHERE id = ?').get(userId) as {
      xp: number;
      streak_days: number;
      last_active_date: string | null;
    };
    const newXp = (user?.xp ?? 0) + amount;
    const newLevel = Math.floor(newXp / 250) + 1;

    let newStreak = user?.streak_days ?? 0;
    if (user?.last_active_date !== today) {
      if (user?.last_active_date) {
        const prev = new Date(user.last_active_date);
        const cur = new Date(today);
        const diffDays = Math.round((cur.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
        newStreak = diffDays === 1 ? newStreak + 1 : 1;
      } else {
        newStreak = 1;
      }
    }

    db.prepare('UPDATE users SET xp = ?, level = ?, streak_days = ?, last_active_date = ? WHERE id = ?').run(
      newXp,
      newLevel,
      newStreak,
      today,
      userId
    );

    db.prepare(
      `INSERT INTO study_sessions (user_id, date_str, minutes, questions_answered, correct_answers, xp_earned)
       VALUES (?, ?, 0, 0, 0, ?)
       ON CONFLICT(user_id, date_str) DO UPDATE SET xp_earned = xp_earned + excluded.xp_earned`
    ).run(userId, today, amount);
  });
  tx();
  return true;
}

export function advanceMissionProgress(userId: number, missionKey: string, delta = 1) {
  const today = new Date().toISOString().slice(0, 10);
  ensureDailyMissionsForUser(userId, today);
  const row = db
    .prepare('SELECT progress, target, completed, xp_reward FROM daily_missions WHERE user_id = ? AND date_str = ? AND mission_key = ?')
    .get(userId, today, missionKey) as
    | { progress: number; target: number; completed: number; xp_reward: number }
    | undefined;
  if (!row || row.completed) return;
  const nextProgress = Math.min(row.target, row.progress + delta);
  const nowCompleted = nextProgress >= row.target ? 1 : 0;
  db.prepare(
    'UPDATE daily_missions SET progress = ?, completed = ? WHERE user_id = ? AND date_str = ? AND mission_key = ?'
  ).run(nextProgress, nowCompleted, userId, today, missionKey);
  if (nowCompleted) {
    awardXpIdempotent(userId, 'mission', `mission_${today}_${missionKey}`, row.xp_reward, `Hoàn thành nhiệm vụ hằng ngày`);
  }
}
