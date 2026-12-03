import cron from 'node-cron';
import pool from '../db/index.js';
import { generateQuestions } from './llm.js';
import { evictExpired } from './cache.js';

const TOPICS = ['JavaScript', 'SQL', 'System Design', 'React', 'Node.js'];
const DIFFICULTIES = ['junior', 'mid', 'senior'];

async function refreshQuestionBank() {
  console.log('[cron] Refreshing question bank...');
  for (const topic of TOPICS) {
    for (const difficulty of DIFFICULTIES) {
      try {
        const questions = await generateQuestions(topic, difficulty, 10);
        await pool.query(
          `INSERT INTO question_bank (topic, difficulty, questions, refreshed_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT DO NOTHING`,
          [topic, difficulty, JSON.stringify(questions)]
        );
        console.log(`[cron] Refreshed ${topic} / ${difficulty}`);
      } catch (err) {
        console.error(`[cron] Failed ${topic}/${difficulty}:`, err.message);
      }
    }
  }
  console.log('[cron] Question bank refresh complete.');
}

async function cleanCache() {
  const n = await evictExpired();
  if (n > 0) console.log(`[cron] Evicted ${n} expired cache entries`);
}

export function startCronJobs() {
  // Refresh question bank every day at 02:00 UTC
  cron.schedule('0 2 * * *', refreshQuestionBank, { timezone: 'UTC' });
  // Clean expired cache every hour
  cron.schedule('0 * * * *', cleanCache, { timezone: 'UTC' });
  console.log('[cron] Jobs scheduled: bank refresh @ 02:00 UTC, cache clean @ every hour');
}
