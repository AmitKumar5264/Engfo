// Run this ONCE to create the database table
// Usage: node api/setup-db.js

import pkg from 'pg';
const { Client } = pkg;

const client = new Client({ connectionString: process.env.DATABASE_URL });

await client.connect();

await client.query(`
  CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    display_name TEXT,
    email TEXT UNIQUE,
    xp INTEGER DEFAULT 0,
    cards_learned TEXT[] DEFAULT '{}',
    lessons_completed TEXT[] DEFAULT '{}',
    speaking_attempts TEXT[] DEFAULT '{}',
    login_dates TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );
`);

console.log('✅ Database table created!');
await client.disconnect();