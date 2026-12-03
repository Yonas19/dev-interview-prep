import pool from './index.js';
import 'dotenv/config';

const topics = ['JavaScript', 'SQL', 'System Design', 'React', 'Node.js'];
const difficulties = ['junior', 'mid', 'senior'];

async function seed() {
  console.log('Running schema...');
  const fs = await import('fs');
  const path = await import('path');
  const { fileURLToPath } = await import('url');
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Schema applied.');

  // Seed a starter question bank entry
  await pool.query(`
    INSERT INTO question_bank (topic, difficulty, questions, refreshed_at)
    VALUES ($1, $2, $3, NOW())
    ON CONFLICT DO NOTHING
  `, [
    'JavaScript',
    'junior',
    JSON.stringify([
      { q: 'What is the difference between var, let, and const?', a: 'var is function-scoped and hoisted. let and const are block-scoped. const cannot be reassigned.' },
      { q: 'What is a closure?', a: 'A closure is a function that retains access to variables from its outer scope even after the outer function has returned.' }
    ])
  ]);

  console.log('Seed data inserted.');
  await pool.end();
}

seed().catch(e => { console.error(e); process.exit(1); });
