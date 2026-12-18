const state = {
  token: localStorage.getItem('dip_token') || '',
  user: JSON.parse(localStorage.getItem('dip_user') || 'null'),
};

const $ = (selector) => document.querySelector(selector);
const titleMap = {
  overview: 'API Overview',
  auth: 'Authentication',
  generate: 'Generate Questions',
  sets: 'My Question Sets',
  stats: 'LLM Cost Stats',
};

const endpoints = [
  ['GET', '/health', 'Check API availability and server time.'],
  ['POST', '/auth/signup', 'Create a Supabase Auth account.'],
  ['POST', '/auth/login', 'Authenticate and save a bearer token.'],
  ['POST', '/questions/generate', 'Generate and persist interview questions.'],
  ['GET', '/questions', 'List question sets owned by the session user.'],
  ['GET', '/questions/:id', 'Inspect one question set.'],
  ['GET', '/questions/:id/pdf', 'Download a question set as PDF.'],
  ['POST', '/questions/:id/practice', 'Mark a question index as practiced.'],
  ['GET', '/questions/stats/cost', 'View in-memory LLM usage statistics.'],
];

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

function showResponse(method, path, status, body) {
  $('#responseMethod').textContent = method;
  $('#responsePath').textContent = path;
  $('#responseStatus').textContent = status;
  $('#responseBody').textContent = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
  $('#responseDrawer').classList.add('open');
}

async function apiRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  let response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch (error) {
    showResponse(options.method || 'GET', path, 'NETWORK', { error: error.message });
    throw error;
  }

  const text = await response.text();
  let body;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  showResponse(options.method || 'GET', path, response.status, body);
  if (!response.ok) throw new Error(body?.error?.message || body?.error || `Request failed (${response.status})`);
  return body;
}

function setSession(token, user) {
  state.token = token || '';
  state.user = user || null;
  if (token) {
    localStorage.setItem('dip_token', token);
    localStorage.setItem('dip_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('dip_token');
    localStorage.removeItem('dip_user');
  }
  $('#sessionStatus').textContent = user?.email || (token ? 'Authenticated' : 'Signed out');
  $('#authDot').classList.toggle('on', Boolean(token));
  $('#logoutBtn').hidden = !token;
}

function switchView(view) {
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === view));
  document.querySelectorAll('.view').forEach((section) => section.classList.toggle('active', section.id === view));
  $('#pageTitle').textContent = titleMap[view];
  if (view === 'sets') refreshSets();
  if (view === 'stats') refreshStats();
}

async function checkHealth() {
  try {
    const body = await apiRequest('/health');
    $('#healthText').textContent = 'API healthy';
    $('#healthDot').className = 'ok';
    showToast('API is healthy');
    return body;
  } catch {
    $('#healthText').textContent = 'API unavailable';
    $('#healthDot').className = 'bad';
  }
}

function requireAuth() {
  if (!state.token) {
    showToast('Log in first');
    switchView('auth');
    return false;
  }
  return true;
}

function renderEndpoints() {
  $('#endpointGrid').innerHTML = endpoints.map(([method, path, description]) => `
    <article class="endpoint-card">
      <small class="eyebrow">${method}</small>
      <code>${path}</code>
      <p>${description}</p>
    </article>
  `).join('');
}

$('#signupForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const body = await apiRequest('/auth/signup', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) });
    if (body.session?.access_token) setSession(body.session.access_token, body.user);
    showToast(body.session ? 'Account created and signed in' : 'Account created — check email if confirmation is required');
  } catch (error) { showToast(error.message); }
});

$('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const body = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) });
    setSession(body.access_token, body.user);
    showToast(`Signed in as ${body.user.email}`);
  } catch (error) { showToast(error.message); }
});

$('#generateForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!requireAuth()) return;
  const form = Object.fromEntries(new FormData(event.currentTarget));
  form.count = Number(form.count);
  try {
    const body = await apiRequest('/questions/generate', { method: 'POST', body: JSON.stringify(form) });
    $('#generatedPanel').hidden = false;
    $('#generatedTitle').textContent = `${body.topic} · ${body.difficulty}`;
    $('#cacheBadge').textContent = body.from_cache ? 'From cache' : 'Fresh';
    $('#questionsList').innerHTML = body.questions.map((item, index) => `
      <article class="question-card">
        <h3>Q${index + 1}. ${escapeHtml(item.q)}</h3>
        <p><strong>Answer:</strong> ${escapeHtml(item.a)}</p>
        <div class="question-actions"><button class="secondary practice-btn" data-id="${body.id}" data-index="${index}">Mark practiced</button></div>
      </article>
    `).join('');
    showToast(`Created question set #${body.id}`);
  } catch (error) { showToast(error.message); }
});

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value ?? '';
  return div.innerHTML;
}

$('#questionsList').addEventListener('click', async (event) => {
  const button = event.target.closest('.practice-btn');
  if (!button) return;
  try {
    await apiRequest(`/questions/${button.dataset.id}/practice`, {
      method: 'POST',
      body: JSON.stringify({ question_index: Number(button.dataset.index) }),
    });
    button.textContent = 'Practiced';
    button.disabled = true;
    showToast('Practice logged');
  } catch (error) { showToast(error.message); }
});

async function refreshSets() {
  if (!requireAuth()) {
    $('#setsList').innerHTML = '<p style="color:#6f7788">Log in to view your question sets.</p>';
    return;
  }
  try {
    const sets = await apiRequest('/questions');
    if (!sets.length) {
      $('#setsList').innerHTML = '<p style="color:#6f7788">No question sets yet.</p>';
      return;
    }
    $('#setsList').innerHTML = sets.map((set) => `
      <article class="set-row">
        <div class="set-id">${set.id}</div>
        <div><strong>${escapeHtml(set.topic)}</strong><small>${escapeHtml(set.difficulty)} level</small></div>
        <div><strong>${set.count}</strong><small>questions</small></div>
        <small>${new Date(set.created_at).toLocaleString()}</small>
        <div class="set-actions">
          <button class="secondary view-set-btn" data-id="${set.id}">View</button>
          <button class="primary pdf-btn" data-id="${set.id}">PDF</button>
        </div>
      </article>
    `).join('');
  } catch (error) { showToast(error.message); }
}

$('#setsList').addEventListener('click', async (event) => {
  const viewButton = event.target.closest('.view-set-btn');
  const pdfButton = event.target.closest('.pdf-btn');
  if (viewButton) {
    try {
      const set = await apiRequest(`/questions/${viewButton.dataset.id}`);
      showToast(`Loaded ${set.topic} set #${set.id}`);
      switchView('generate');
      $('#generatedPanel').hidden = false;
      $('#generatedTitle').textContent = `${set.topic} · ${set.difficulty}`;
      $('#cacheBadge').textContent = `${set.questions.length} questions`;
      $('#questionsList').innerHTML = set.questions.map((item, index) => `
        <article class="question-card">
          <h3>Q${index + 1}. ${escapeHtml(item.q)}</h3><p><strong>Answer:</strong> ${escapeHtml(item.a)}</p>
          <div class="question-actions"><button class="secondary practice-btn" data-id="${set.id}" data-index="${index}">Mark practiced</button></div>
        </article>
      `).join('');
    } catch (error) { showToast(error.message); }
  }
  if (pdfButton) downloadPdf(pdfButton.dataset.id);
});

async function downloadPdf(id) {
  if (!requireAuth()) return;
  try {
    const response = await fetch(`/questions/${id}/pdf`, { headers: { Authorization: `Bearer ${state.token}` } });
    showResponse('GET', `/questions/${id}/pdf`, response.status, { content_type: response.headers.get('content-type') });
    if (!response.ok) throw new Error('Could not download PDF');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `questions-${id}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('PDF downloaded');
  } catch (error) { showToast(error.message); }
}

async function refreshStats() {
  if (!requireAuth()) {
    $('#statsGrid').innerHTML = '<p style="color:#6f7788">Log in to view cost statistics.</p>';
    return;
  }
  try {
    const log = await apiRequest('/questions/stats/cost');
    if (!log.length) {
      $('#statsGrid').innerHTML = '<div class="stat-card"><strong>0</strong><small>LLM calls recorded</small></div>';
      return;
    }
    const prompts = log.reduce((sum, item) => sum + item.prompt_tokens, 0);
    const completions = log.reduce((sum, item) => sum + item.completion_tokens, 0);
    const latency = Math.round(log.reduce((sum, item) => sum + item.latency_ms, 0) / log.length);
    $('#statsGrid').innerHTML = `
      <div class="stat-card"><strong>${log.length}</strong><small>LLM calls</small></div>
      <div class="stat-card"><strong>${prompts}</strong><small>prompt tokens</small></div>
      <div class="stat-card"><strong>${completions}</strong><small>completion tokens</small></div>
      <div class="stat-card"><strong>${latency} ms</strong><small>average latency</small></div>
    `;
  } catch (error) { showToast(error.message); }
}

document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.view)));
$('#checkHealthBtn').addEventListener('click', checkHealth);
$('#refreshSetsBtn').addEventListener('click', refreshSets);
$('#refreshStatsBtn').addEventListener('click', refreshStats);
$('#closeDrawer').addEventListener('click', () => $('#responseDrawer').classList.remove('open'));
$('#logoutBtn').addEventListener('click', () => { setSession('', null); showToast('Signed out'); switchView('auth'); });

renderEndpoints();
setSession(state.token, state.user);
checkHealth();
