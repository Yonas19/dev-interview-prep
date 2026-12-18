import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRouter from './routes/auth.js';
import questionsRouter from './routes/questions.js';
import { startCronJobs } from './services/cron.js';

const app = express();
app.use(express.json());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(__dirname, '../public')));

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// Routes
app.use('/auth', authRouter);
app.use('/questions', questionsRouter);

// 404
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Error handlers
app.use((err, _req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  next(err);
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Dev Interview Prep API running on port ${PORT}`);
  startCronJobs();
});
