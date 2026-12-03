import { Router } from 'express';
import { z } from 'zod';
import pool from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { generateQuestions } from '../services/llm.js';
import { generatePDF } from '../services/pdf.js';
import { getCache, setCache } from '../services/cache.js';
import { getCostLog } from '../services/llm.js';

const router = Router();

const generateSchema = z.object({
  topic:      z.string().min(2).max(60),
  difficulty: z.enum(['junior', 'mid', 'senior']),
  count:      z.number().int().min(1).max(20).default(10),
});

// POST /questions/generate — generate a question set
router.post('/generate', requireAuth, async (req, res) => {
  const result = generateSchema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ error: result.error.flatten() });
  const { topic, difficulty, count } = result.data;

  const cacheKey = `questions:${topic.toLowerCase()}:${difficulty}:${count}`;
  const cached = await getCache(cacheKey);
  let questions;
  let fromCache = false;

  if (cached) {
    questions = cached;
    fromCache = true;
  } else {
    questions = await generateQuestions(topic, difficulty, count);
    await setCache(cacheKey, questions, 3600); // 1 hour TTL
  }

  const { rows } = await pool.query(
    `INSERT INTO question_sets (user_id, topic, difficulty, questions)
     VALUES ($1, $2, $3, $4) RETURNING id, created_at`,
    [req.user.id, topic, difficulty, JSON.stringify(questions)]
  );

  res.status(201).json({
    id: rows[0].id,
    topic,
    difficulty,
    count: questions.length,
    from_cache: fromCache,
    created_at: rows[0].created_at,
    questions,
  });
});

// GET /questions — list my question sets
router.get('/', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, topic, difficulty, jsonb_array_length(questions) AS count, created_at
     FROM question_sets WHERE user_id = $1 ORDER BY created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

// GET /questions/:id — get one set
router.get('/:id', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM question_sets WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
});

// GET /questions/:id/pdf — download as PDF
router.get('/:id/pdf', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM question_sets WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found' });
  const { topic, difficulty, questions } = rows[0];
  const pdf = await generatePDF(topic, difficulty, questions);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="questions-${topic}-${difficulty}.pdf"`);
  res.send(pdf);
});

// POST /questions/:id/practice — mark a question as practiced
router.post('/:id/practice', requireAuth, async (req, res) => {
  const qIndex = z.number().int().min(0).safeParse(req.body.question_index);
  if (!qIndex.success) return res.status(400).json({ error: 'question_index must be a non-negative integer' });
  const set = await pool.query(
    'SELECT id FROM question_sets WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (!set.rows[0]) return res.status(404).json({ error: 'Not found' });
  await pool.query(
    'INSERT INTO practice_log (user_id, question_set_id, question_index) VALUES ($1, $2, $3)',
    [req.user.id, req.params.id, qIndex.data]
  );
  res.json({ logged: true });
});

// GET /questions/stats/cost — LLM cost log (admin view)
router.get('/stats/cost', requireAuth, (_req, res) => {
  res.json(getCostLog());
});

export default router;
