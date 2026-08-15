// api/content.js — manage vocab and quiz sets in DB
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Create tables if not exist
async function ensureTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vocab_sets (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      level TEXT DEFAULT 'beginner',
      cards JSONB NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS quiz_sets (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      topic TEXT DEFAULT 'general',
      questions JSONB NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}
ensureTables().catch(err => console.warn('Table check:', err.message));

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { type } = req.query; // 'vocab' or 'quiz'

  try {
    // ── GET: load all sets ──
    if (req.method === 'GET') {
      if (type === 'vocab') {
        const result = await pool.query('SELECT * FROM vocab_sets ORDER BY created_at DESC');
        return res.status(200).json(result.rows);
      }
      if (type === 'quiz') {
        const result = await pool.query('SELECT * FROM quiz_sets ORDER BY created_at DESC');
        return res.status(200).json(result.rows);
      }
      return res.status(400).json({ error: 'type required: vocab or quiz' });
    }

    // ── POST: save a new set ──
    if (req.method === 'POST') {
      if (type === 'vocab') {
        const { name, description, level, cards } = req.body;
        const result = await pool.query(
          'INSERT INTO vocab_sets (name, description, level, cards) VALUES ($1,$2,$3,$4) RETURNING *',
          [name, description || '', level || 'beginner', JSON.stringify(cards)]
        );
        return res.status(200).json(result.rows[0]);
      }
      if (type === 'quiz') {
        const { name, description, topic, questions } = req.body;
        const result = await pool.query(
          'INSERT INTO quiz_sets (name, description, topic, questions) VALUES ($1,$2,$3,$4) RETURNING *',
          [name, description || '', topic || 'general', JSON.stringify(questions)]
        );
        return res.status(200).json(result.rows[0]);
      }
    }

    // ── DELETE: remove a set ──
    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!id) return res.status(400).json({ error: 'id required' });
      if (type === 'vocab') {
        await pool.query('DELETE FROM vocab_sets WHERE id = $1', [id]);
      } else if (type === 'quiz') {
        await pool.query('DELETE FROM quiz_sets WHERE id = $1', [id]);
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Content API error:', err);
    return res.status(500).json({ error: 'Database error', detail: err.message });
  }
}