// api/leaderboard.js — GET /api/leaderboard
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const result = await pool.query(`
      SELECT uid, display_name, email, xp,
             array_length(cards_learned, 1) AS words_known,
             array_length(lessons_completed, 1) AS lessons_done
      FROM users
      ORDER BY xp DESC
      LIMIT 20
    `);

    const leaderboard = result.rows.map((row, i) => ({
      rank: i + 1,
      uid: row.uid,
      displayName: row.display_name || 'Anonymous',
      xp: row.xp || 0,
      wordsKnown: row.words_known || 0,
      lessonsDone: row.lessons_done || 0,
    }));

    return res.status(200).json(leaderboard);
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Database error' });
  }
}