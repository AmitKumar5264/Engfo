// api/user.js — GET /api/user?uid=xxx  |  POST /api/user (save data)
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function ensureColumns() {
  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS answered_questions TEXT[] DEFAULT '{}';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS completed_lessons TEXT[] DEFAULT '{}';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS speaking_attempts TEXT[] DEFAULT '{}';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS speaking_scores NUMERIC[] DEFAULT '{}';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS login_dates TEXT[] DEFAULT '{}';
  `);
}
ensureColumns().catch(err => console.warn('Column check:', err.message));

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const { uid } = req.query;
      if (!uid) return res.status(400).json({ error: 'uid required' });

      const result = await pool.query('SELECT * FROM users WHERE uid = $1', [uid]);
      if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });

      const u = result.rows[0];
      return res.status(200).json({
        uid: u.uid,
        displayName: u.display_name,
        email: u.email,
        xp: u.xp || 0,
        cardsLearned: u.cards_learned || [],
        lessonsCompleted: u.lessons_completed || [],
        speakingAttempts: u.speaking_attempts || [],
        speakingScores: u.speaking_scores || [],
        loginDates: u.login_dates || [],
        answeredQuestions: u.answered_questions || [],
        completedLessons: u.completed_lessons || [],
      });
    }

    if (req.method === 'POST') {
      const {
        uid, displayName, email, xp,
        cardsLearned, lessonsCompleted,
        speakingAttempts, speakingScores,
        loginDates,
        answeredQuestions, completedLessons
      } = req.body;

      if (!uid) return res.status(400).json({ error: 'uid required' });

      // ✅ FIX: Handle duplicate email by using uid-based upsert
      // If email already exists for a different user, use NULL for email
      await pool.query(`
        INSERT INTO users (uid, display_name, email, xp, cards_learned, lessons_completed, speaking_attempts, speaking_scores, login_dates, answered_questions, completed_lessons, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
        ON CONFLICT (uid) DO UPDATE SET
          display_name = EXCLUDED.display_name,
          email = COALESCE(EXCLUDED.email, users.email),
          xp = EXCLUDED.xp,
          cards_learned = EXCLUDED.cards_learned,
          lessons_completed = EXCLUDED.lessons_completed,
          speaking_attempts = EXCLUDED.speaking_attempts,
          speaking_scores = EXCLUDED.speaking_scores,
          login_dates = EXCLUDED.login_dates,
          answered_questions = EXCLUDED.answered_questions,
          completed_lessons = EXCLUDED.completed_lessons,
          updated_at = NOW()
      `, [
        uid, displayName || null,
        email || null, xp || 0,
        cardsLearned || [], lessonsCompleted || [],
        speakingAttempts || [], speakingScores || [],
        loginDates || [], answeredQuestions || [], completedLessons || []
      ]).catch(async (err) => {
        // If email conflict, retry without email
        if (err.code === '23505' && err.constraint === 'users_email_key') {
          await pool.query(`
            INSERT INTO users (uid, display_name, email, xp, cards_learned, lessons_completed, speaking_attempts, login_dates, answered_questions, completed_lessons, updated_at)
            VALUES ($1, $2, NULL, $3, $4, $5, $6, $7, $8, $9, NOW())
            ON CONFLICT (uid) DO UPDATE SET
              display_name = EXCLUDED.display_name,
              xp = EXCLUDED.xp,
              cards_learned = EXCLUDED.cards_learned,
              lessons_completed = EXCLUDED.lessons_completed,
              speaking_attempts = EXCLUDED.speaking_attempts,
              login_dates = EXCLUDED.login_dates,
              answered_questions = EXCLUDED.answered_questions,
              completed_lessons = EXCLUDED.completed_lessons,
              updated_at = NOW()
          `, [
            uid, displayName || null, xp || 0,
            cardsLearned || [], lessonsCompleted || [],
            speakingAttempts || [], loginDates || [],
            answeredQuestions || [], completedLessons || []
          ]);
        } else {
          throw err;
        }
      });

      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE') {
      const { uid } = req.query;
      if (!uid) return res.status(400).json({ error: 'uid required' });
      await pool.query('DELETE FROM users WHERE uid = $1', [uid]);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (err) {
    console.error('DB error:', err);
    return res.status(500).json({ error: 'Database error', detail: err.message });
  }
}