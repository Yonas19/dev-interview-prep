import OpenAI from 'openai';
import 'dotenv/config';

const client = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY,
});

const COST_LOG = [];

export function getCostLog() {
  return COST_LOG;
}

export async function generateQuestions(topic, difficulty, count = 10) {
  const prompt = `Generate exactly ${count} interview questions for a ${difficulty}-level developer about "${topic}".

Return ONLY valid JSON in this exact format, no markdown, no extra text:
{
  "questions": [
    { "q": "question text", "a": "model answer" }
  ]
}`;

  const start = Date.now();
  const response = await client.chat.completions.create({
    model: 'openai/gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.7,
    max_tokens: 2000,
  });

  const ms = Date.now() - start;
  const usage = response.usage;
  COST_LOG.push({
    topic,
    difficulty,
    prompt_tokens: usage.prompt_tokens,
    completion_tokens: usage.completion_tokens,
    latency_ms: ms,
    timestamp: new Date().toISOString(),
  });

  const content = response.choices[0].message.content.trim();
  try {
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed.questions)) throw new Error('bad shape');
    return parsed.questions.slice(0, count);
  } catch {
    // fallback: try to extract JSON block
    const match = content.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]).questions.slice(0, count);
    throw new Error('LLM returned non-JSON response');
  }
}
