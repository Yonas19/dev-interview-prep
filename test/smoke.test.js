// Smoke tests — run with: node --test test/smoke.test.js
// Tests pure logic only — no DB, no network.
import { strict as assert } from 'assert';
import { test } from 'node:test';

test('cache key format is stable', () => {
  const topic = 'JavaScript';
  const difficulty = 'junior';
  const count = 10;
  const key = `questions:${topic.toLowerCase()}:${difficulty}:${count}`;
  assert.equal(key, 'questions:javascript:junior:10');
});

test('zod schema rejects empty topic', async () => {
  const { z } = await import('zod');
  const schema = z.object({
    topic:      z.string().min(2).max(60),
    difficulty: z.enum(['junior','mid','senior']),
    count:      z.number().int().min(1).max(20).default(10),
  });
  const r = schema.safeParse({ topic: '', difficulty: 'junior', count: 5 });
  assert.equal(r.success, false);
});

test('zod schema rejects invalid difficulty', async () => {
  const { z } = await import('zod');
  const schema = z.object({
    topic:      z.string().min(2).max(60),
    difficulty: z.enum(['junior','mid','senior']),
    count:      z.number().int().min(1).max(20).default(10),
  });
  const r = schema.safeParse({ topic: 'React', difficulty: 'wizard', count: 5 });
  assert.equal(r.success, false);
});

test('PDF service returns a Buffer with PDF magic bytes', async () => {
  const { generatePDF } = await import('../src/services/pdf.js');
  const questions = [{ q: 'What is a closure?', a: 'A function retaining outer scope.' }];
  const buf = await generatePDF('JavaScript', 'junior', questions);
  assert.ok(Buffer.isBuffer(buf));
  assert.ok(buf.length > 100, 'PDF should be non-trivial size');
  assert.equal(buf.slice(0, 4).toString(), '%PDF', 'Should start with PDF magic bytes');
});
