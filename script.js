/* =============================================================================
   TaskForge — script.js
   Build. Organize. Deliver.

   Pure vanilla JavaScript. Persistence via LocalStorage only.
   No frameworks, no build step — just open index.html.

   Contents:
     1.  Constants & configuration
     2.  Application state
     3.  Storage (load / save)
     4.  Utilities (id, escape, dates, toast)
     5.  First-run sample data
     6.  Productivity score
     7.  View navigation
     8.  Dashboard rendering (stats, gauge, charts, lists)
     9.  Tasks (render + CRUD + filters)
     10. Projects (render + CRUD)
     11. Pomodoro timer (logic + history)
     12. Modals & selects
     13. Theme
     14. Event bindings & init
     15. Analytics engine (insights, trends, series)
     16. Executive summary + smart score message
     17. Advanced charts (line / column / area)
     18. Productivity heatmap
     19. Activity feed
     20. Achievements system
     21. Export (PDF + CSV)
     22. Productivity Intelligence (welcome, daily goals, levels,
         recommendations, weekly comparison, performance timeline)
   ========================================================================== */

'use strict';

/* ============================ 1. CONSTANTS ============================== */
// Global (device / account) storage. Theme is a per-device preference; users
// is the account registry; session points at the signed-in account.
const STORAGE_KEYS = {
  theme: 'taskforge_theme',
  users: 'taskforge_users',
  session: 'taskforge_session',
};

// Legacy single-tenant keys (pre-accounts). Migrated to the first account,
// then removed so data never leaks between users.
const LEGACY_KEYS = {
  tasks: 'taskforge_tasks',
  projects: 'taskforge_projects',
  sessions: 'taskforge_sessions',
  activity: 'taskforge_activity',
  achievements: 'taskforge_achievements',
  meta: 'taskforge_meta',
  username: 'taskforge_username',
  seeded: 'taskforge_seeded',
};

// The signed-in user's data lives under an isolated namespace.
let activeUserId = null;
const dataKey = (name) => `taskforge_u_${activeUserId}_${name}`;

const PRIORITIES = {
  high: { label: 'Alta', badge: 'badge--red', dot: 'priority-dot--high', color: '#e11d48' },
  medium: { label: 'Média', badge: 'badge--amber', dot: 'priority-dot--medium', color: '#d97706' },
  low: { label: 'Baixa', badge: 'badge--gray', dot: 'priority-dot--low', color: '#64748b' },
};

const STATUSES = {
  todo: { label: 'Por fazer', badge: 'badge--gray', color: '#64748b' },
  in_progress: { label: 'Em progresso', badge: 'badge--blue', color: '#2563eb' },
  done: { label: 'Concluída', badge: 'badge--green', color: '#16a34a' },
};

const PROJECT_STATUSES = {
  planning: { label: 'Planeamento', badge: 'badge--gray' },
  active: { label: 'Ativo', badge: 'badge--blue' },
  on_hold: { label: 'Em espera', badge: 'badge--amber' },
  completed: { label: 'Concluído', badge: 'badge--green' },
};

const PROJECT_COLORS = [
  '#2563eb', '#7c3aed', '#db2777', '#d97706',
  '#16a34a', '#0891b2', '#dc2626', '#4f46e5',
];

// Smart productivity score — five weighted signals (total weight = 100).
const SCORE_CONFIG = {
  completedTasks: { weight: 30, target: 20 },
  completedProjects: { weight: 15, target: 5 },
  pomodoroSessions: { weight: 20, target: 15 },
  consistency: { weight: 20, target: 7 }, // active days in the last 7
  completionRate: { weight: 15, target: 1 }, // ratio 0..1
};

// Dynamic score messages by band.
const SCORE_MESSAGES = [
  { min: 0, max: 30, text: '⚠️ Há margem para melhorar.', color: '#e11d48', badge: 'badge--red', label: 'Baixo' },
  { min: 31, max: 60, text: '👍 Bom progresso.', color: '#d97706', badge: 'badge--amber', label: 'Bom' },
  { min: 61, max: 80, text: '🚀 Excelente desempenho.', color: '#2563eb', badge: 'badge--blue', label: 'Excelente' },
  { min: 81, max: 100, text: '🏆 Performance de excelência.', color: '#16a34a', badge: 'badge--green', label: 'Excelência' },
];

// Productivity levels (gamified tiers based on the score, 0-100).
const PRODUCTIVITY_LEVELS = [
  { name: 'Rookie', min: 0, max: 20, emoji: '🌱', color: '#64748b', gradient: 'linear-gradient(135deg,#94a3b8,#64748b)' },
  { name: 'Performer', min: 21, max: 40, emoji: '⚡', color: '#0891b2', gradient: 'linear-gradient(135deg,#22d3ee,#0891b2)' },
  { name: 'Advanced', min: 41, max: 60, emoji: '🚀', color: '#2563eb', gradient: 'linear-gradient(135deg,#3b82f6,#1d4ed8)' },
  { name: 'Expert', min: 61, max: 80, emoji: '🎯', color: '#7c3aed', gradient: 'linear-gradient(135deg,#a78bfa,#7c3aed)' },
  { name: 'Legend', min: 81, max: 100, emoji: '👑', color: '#d97706', gradient: 'linear-gradient(135deg,#fbbf24,#f59e0b)' },
];

// Automatic daily goals (progress computed live from today's activity).
const DAILY_GOALS = [
  { id: 'tasks', label: 'Concluir 2 tarefas', target: 2, icon: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' },
  { id: 'pomodoro', label: 'Completar 1 sessão Pomodoro', target: 1, icon: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>' },
];

const POMODORO_MODES = {
  focus: { label: 'Foco', minutes: 25, color: '#2563eb' },
  short: { label: 'Pausa', minutes: 5, color: '#16a34a' },
  long: { label: 'Pausa longa', minutes: 15, color: '#0891b2' },
};

const TIMER_CIRCUMFERENCE = 2 * Math.PI * 100; // r = 100 in the SVG

// Weekday labels (0 = Sunday) for insights and charts.
const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Achievement catalogue. `check` receives computed stats and returns boolean.
const ACHIEVEMENTS = [
  { id: 'first_task', medal: '🥇', name: 'Primeira Tarefa', desc: 'Concluíste a tua primeira tarefa', check: (s) => s.completedTasks >= 1 },
  { id: 'ten_tasks', medal: '🏆', name: '10 Tarefas Concluídas', desc: 'Concluíste 10 tarefas', check: (s) => s.completedTasks >= 10 },
  { id: 'first_pomodoro', medal: '🍅', name: 'Primeiro Foco', desc: 'Completaste 1 sessão Pomodoro', check: (s) => s.pomodoroSessions >= 1 },
  { id: 'five_pomodoros', medal: '⏱️', name: '5 Sessões Pomodoro', desc: 'Completaste 5 sessões de foco', check: (s) => s.pomodoroSessions >= 5 },
  { id: 'focus_master', medal: '🧠', name: 'Focus Master', desc: '10+ sessões e 250+ minutos de foco', check: (s) => s.pomodoroSessions >= 10 && s.focusMinutes >= 250 },
  { id: 'project_manager', medal: '📁', name: 'Gestor de Projetos', desc: 'Criaste 3 ou mais projetos', check: (s) => s.totalProjects >= 3 },
  { id: 'project_finisher', medal: '✅', name: 'Entregador', desc: 'Concluíste um projeto por completo', check: (s) => s.completedProjects >= 1 },
  { id: 'consistency', medal: '🔥', name: 'Consistência', desc: 'Ativo em 5+ dias distintos', check: (s) => s.activeDays >= 5 },
  { id: 'champion', medal: '👑', name: 'Productivity Champion', desc: 'Atingiste um score de 80+', check: (s) => s.score >= 80 },
];

/* ============================ 2. STATE ================================= */
const state = {
  tasks: [],
  projects: [],
  sessions: [],
  activity: [],
  achievements: [], // array of unlocked achievement ids
  username: '',
  currentUser: null, // { id, name, email, passwordHash, salt, createdAt }
  meta: { bestScore: 0, bestScoreDate: null, achievements: {} },
  activeView: 'dashboard',
  filters: { search: '', status: '', priority: '', project: '' },
  timer: {
    mode: 'focus',
    totalSeconds: POMODORO_MODES.focus.minutes * 60,
    remaining: POMODORO_MODES.focus.minutes * 60,
    running: false,
    intervalId: null,
    taskId: '',
  },
};

/* ============================ 3. STORAGE ============================== */
// All data helpers below read/write the ACTIVE user's namespace (dataKey).
function load() {
  try {
    state.tasks = JSON.parse(localStorage.getItem(dataKey('tasks'))) || [];
    state.projects = JSON.parse(localStorage.getItem(dataKey('projects'))) || [];
    state.sessions = JSON.parse(localStorage.getItem(dataKey('sessions'))) || [];
    state.activity = JSON.parse(localStorage.getItem(dataKey('activity'))) || [];
    state.achievements = JSON.parse(localStorage.getItem(dataKey('achievements'))) || [];
    state.meta = JSON.parse(localStorage.getItem(dataKey('meta'))) || { bestScore: 0, bestScoreDate: null, achievements: {} };
    if (!state.meta.achievements) state.meta.achievements = {};
  } catch (err) {
    console.error('Falha ao ler o LocalStorage, a reiniciar dados.', err);
    state.tasks = [];
    state.projects = [];
    state.sessions = [];
    state.activity = [];
    state.achievements = [];
    state.meta = { bestScore: 0, bestScoreDate: null, achievements: {} };
  }
}

const saveTasks = () =>
  localStorage.setItem(dataKey('tasks'), JSON.stringify(state.tasks));
const saveProjects = () =>
  localStorage.setItem(dataKey('projects'), JSON.stringify(state.projects));
const saveSessions = () =>
  localStorage.setItem(dataKey('sessions'), JSON.stringify(state.sessions));
const saveActivity = () =>
  localStorage.setItem(dataKey('activity'), JSON.stringify(state.activity));
const saveAchievements = () =>
  localStorage.setItem(dataKey('achievements'), JSON.stringify(state.achievements));
const saveMeta = () =>
  localStorage.setItem(dataKey('meta'), JSON.stringify(state.meta));

/** Persist the display name back onto the signed-in account record. */
function saveUsername() {
  if (!state.currentUser) return;
  state.currentUser.name = state.username;
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === state.currentUser.id);
  if (idx >= 0) {
    users[idx].name = state.username;
    saveUsers(users);
  }
}

/* ============================ 4. UTILITIES =========================== */
/** Generate a reasonably-unique id. */
const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Escape user input before injecting into innerHTML (prevents XSS). */
function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

/** Is the given ISO date string today? */
function isToday(iso) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('pt-PT', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Local YYYY-MM-DD key for a date (used to bucket activity by day). */
function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Midnight of `n` days ago (n=0 → today). */
function daysAgo(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

/** Relative "time ago" label in Portuguese. */
function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora mesmo';
  if (min < 60) return `há ${min} min`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `há ${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  return formatDate(value);
}

/** Human "due" label + overdue flag for a task date. */
function dueInfo(value) {
  if (!value) return null;
  const due = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(due);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / 86400000);
  let text;
  if (diffDays === 0) text = 'Hoje';
  else if (diffDays === 1) text = 'Amanhã';
  else if (diffDays === -1) text = 'Ontem';
  else if (diffDays < 0) text = `${Math.abs(diffDays)}d em atraso`;
  else text = `Em ${diffDays}d`;
  return { text, overdue: diffDays < 0 };
}

/** Small toast notification. */
function toast(message, type = 'info') {
  const container = $('#toast-container');
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  const icons = {
    success: '<path d="M20 6L9 17l-5-5"/>',
    error: '<path d="M18 6L6 18M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  };
  el.innerHTML = `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icons[type] || icons.info}</svg>
    <span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-hiding');
    setTimeout(() => el.remove(), 300);
  }, 2600);
}

/* ============================ 5. SAMPLE DATA ========================== */
/** Record an event in the activity feed (capped to keep storage lean). */
function logActivity(type, text) {
  state.activity.unshift({ id: uid(), type, text, date: new Date().toISOString() });
  if (state.activity.length > 60) state.activity.length = 60;
  saveActivity();
}

/** Seed rich, realistic data for a new workspace so the app looks alive. */
function seedDemoData() {
  const now = Date.now();
  const p1 = uid();
  const p2 = uid();
  const p3 = uid();

  const createdSpread = (days) => new Date(now - days * 86400000).toISOString();

  state.projects = [
    { id: p1, name: 'Redesign do Website', description: 'Renovar o site com um novo sistema visual.', status: 'active', color: '#2563eb', createdAt: createdSpread(24) },
    { id: p2, name: 'App Mobile v2', description: 'Lançar a próxima grande versão da aplicação.', status: 'active', color: '#7c3aed', createdAt: createdSpread(18) },
    { id: p3, name: 'Campanha Marketing', description: 'Planear a campanha do próximo trimestre.', status: 'completed', color: '#d97706', createdAt: createdSpread(12) },
  ];

  // task: [title, priority, status, projectId, dueOffsetDays, createdDaysAgo, completedDaysAgo]
  const mk = (title, priority, status, projectId, dueOffset, createdDaysAgo, completedDaysAgo) => ({
    id: uid(),
    title,
    description: '',
    priority,
    status,
    projectId,
    dueDate: dueOffset == null ? '' : new Date(now + dueOffset * 86400000).toISOString().slice(0, 10),
    createdAt: createdSpread(createdDaysAgo),
    completedAt: status === 'done' ? createdSpread(completedDaysAgo) : null,
  });

  state.tasks = [
    mk('Desenhar nova landing page', 'high', 'in_progress', p1, 2, 8, null),
    mk('Definir design tokens', 'medium', 'done', p1, -1, 10, 6),
    mk('Escrever textos da homepage', 'medium', 'todo', p1, 4, 5, null),
    mk('Auditoria de acessibilidade', 'low', 'done', p1, -4, 9, 4),
    mk('Implementar modo escuro', 'high', 'done', p2, -2, 14, 5),
    mk('Corrigir notificações push', 'high', 'in_progress', p2, 1, 7, null),
    mk('Testes de regressão', 'low', 'todo', p2, 6, 4, null),
    mk('Otimizar arranque da app', 'medium', 'done', p2, -3, 11, 2),
    mk('Rascunho do briefing', 'medium', 'done', p3, -5, 10, 8),
    mk('Pesquisa de concorrência', 'low', 'done', p3, -3, 9, 7),
    mk('Definir calendário editorial', 'high', 'done', p3, -1, 8, 1),
    mk('Aprovar orçamento', 'medium', 'done', p3, -2, 7, 3),
  ];

  // Focus sessions spread across the last ~14 days for a lively heatmap/charts.
  const sessionOffsets = [
    0, 0, 0, 1, 1, 2, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 9, 9, 11, 13,
  ];
  state.sessions = sessionOffsets.map((offset, i) => ({
    id: uid(),
    taskId: '',
    taskTitle: 'Sessão de foco',
    minutes: 25,
    mode: 'focus',
    date: new Date(now - offset * 86400000 - i * 900000).toISOString(),
  }));

  // Seed a handful of activity entries reflecting the above.
  state.activity = [
    { id: uid(), type: 'task_done', text: 'Concluíste <b>Definir calendário editorial</b>', date: createdSpread(1) },
    { id: uid(), type: 'project_done', text: 'Projeto <b>Campanha Marketing</b> concluído', date: createdSpread(1) },
    { id: uid(), type: 'pomodoro', text: 'Sessão de foco de <b>25 min</b> concluída', date: createdSpread(0) },
    { id: uid(), type: 'task_done', text: 'Concluíste <b>Otimizar arranque da app</b>', date: createdSpread(2) },
    { id: uid(), type: 'task_new', text: 'Nova tarefa <b>Testes de regressão</b>', date: createdSpread(4) },
    { id: uid(), type: 'project_new', text: 'Projeto <b>App Mobile v2</b> criado', date: createdSpread(18) },
  ];

  // Fresh derived state for the new workspace.
  state.achievements = [];
  state.meta = { bestScore: 0, bestScoreDate: null, achievements: {} };

  saveTasks();
  saveProjects();
  saveSessions();
  saveActivity();
  saveAchievements();
  saveMeta();
}

/**
 * Migrate any pre-accounts (single-tenant) data into the ACTIVE user's
 * namespace, then remove the legacy keys. Returns true if anything moved.
 */
function migrateLegacyData() {
  const names = ['tasks', 'projects', 'sessions', 'activity', 'achievements', 'meta'];
  let migrated = false;
  names.forEach((name) => {
    const value = localStorage.getItem(LEGACY_KEYS[name]);
    if (value != null) {
      localStorage.setItem(dataKey(name), value);
      migrated = true;
    }
  });
  if (migrated) {
    // Remove old single-tenant keys so data never leaks between accounts.
    Object.values(LEGACY_KEYS).forEach((k) => localStorage.removeItem(k));
  }
  return migrated;
}

/* ===================== 5B. AUTHENTICATION & ACCOUNTS =================== */
// Multi-tenant accounts persisted in LocalStorage. Each account owns an
// isolated data namespace (taskforge_u_<id>_*). No backend, cookies or JWT.
// Passwords are never stored in clear text — SHA-256 (Web Crypto) + per-user salt.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#2563eb,#7c3aed)',
  'linear-gradient(135deg,#0891b2,#2563eb)',
  'linear-gradient(135deg,#7c3aed,#db2777)',
  'linear-gradient(135deg,#16a34a,#0891b2)',
  'linear-gradient(135deg,#d97706,#db2777)',
  'linear-gradient(135deg,#4f46e5,#0891b2)',
];

/** SHA-256 hex digest via the Web Crypto API. */
async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Cryptographically-random hex salt (16 bytes). */
function randomSalt() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Salted password hash — never store the raw password. */
function hashPassword(password, salt) {
  return sha256(`${salt}:${password}`);
}

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.users)) || [];
  } catch {
    return [];
  }
}
function saveUsers(users) {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}
function findUserByEmail(email) {
  const norm = String(email || '').trim().toLowerCase();
  return getUsers().find((u) => u.email.toLowerCase() === norm) || null;
}

/** Session lives in localStorage (Remember Me) or sessionStorage (this tab only). */
function getSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session) || sessionStorage.getItem(STORAGE_KEYS.session);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function setSession(userId, remember) {
  const payload = JSON.stringify({ userId, since: new Date().toISOString() });
  clearSession();
  if (remember) localStorage.setItem(STORAGE_KEYS.session, payload);
  else sessionStorage.setItem(STORAGE_KEYS.session, payload);
}
function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
  sessionStorage.removeItem(STORAGE_KEYS.session);
}

/** Deterministic avatar (initials + gradient) derived from a name/email. */
function avatarFor(name, email = '') {
  const source = String(name || email || '?').trim();
  const words = source.split(/\s+/).filter(Boolean);
  let initials;
  if (words.length >= 2) initials = words[0][0] + words[words.length - 1][0];
  else initials = source.slice(0, 2);
  initials = initials.toUpperCase();
  let hash = 0;
  const key = (email || name || '').toLowerCase();
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  const gradient = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  return { initials, gradient };
}

/**
 * Validate input and create an account. The first account inherits any
 * pre-existing single-tenant data (migration); otherwise it starts with a
 * lively demo workspace. Additional accounts start clean.
 */
async function registerUser({ name, email, password, confirm }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim();
  if (cleanName.length < 2) throw new Error('Introduz o teu nome.');
  if (!EMAIL_RE.test(cleanEmail)) throw new Error('Introduz um email válido.');
  if (String(password).length < 8) throw new Error('A palavra-passe precisa de pelo menos 8 caracteres.');
  if (password !== confirm) throw new Error('As palavras-passe não coincidem.');
  if (findUserByEmail(cleanEmail)) throw new Error('Já existe uma conta com este email.');

  const users = getUsers();
  const isFirstUser = users.length === 0;
  const salt = randomSalt();
  const passwordHash = await hashPassword(password, salt);
  const user = {
    id: uid(),
    name: cleanName.slice(0, 40),
    email: cleanEmail,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  saveUsers(users);

  // Initialise this account's isolated data namespace.
  activeUserId = user.id;
  if (isFirstUser) {
    const migrated = migrateLegacyData();
    if (!migrated) seedDemoData();
  }
  // Additional accounts start empty → personalized empty states.
  return user;
}

/** Verify credentials and return the matching account (or throw). */
async function loginUser({ email, password }) {
  const user = findUserByEmail(email);
  // Generic message to avoid account enumeration.
  const fail = () => { throw new Error('Email ou palavra-passe incorretos.'); };
  if (!user) fail();
  const hash = await hashPassword(password, user.salt || '');
  if (hash !== user.passwordHash) fail();
  return user;
}

/* ============================ 6. SCORE =============================== */
/**
 * Central analytics engine. Computes every derived metric the dashboard needs
 * in a single pass so insights, score, charts and achievements stay in sync.
 */
function computeStats() {
  const tasks = state.tasks;
  const projects = state.projects;
  const focusSessions = state.sessions.filter((s) => s.mode === 'focus');

  const totalTasks = tasks.length;
  const completedTasksList = tasks.filter((t) => t.status === 'done');
  const completedTasks = completedTasksList.length;
  const pendingTasks = totalTasks - completedTasks;
  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === 'active').length;
  const completedProjects = projects.filter((p) => p.status === 'completed').length;
  const pomodoroSessions = focusSessions.length;
  const focusMinutes = focusSessions.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const completionRate = totalTasks ? completedTasks / totalTasks : 0;

  // ---- Best weekday (by completed tasks) ----
  const weekdayCounts = new Array(7).fill(0);
  completedTasksList.forEach((t) => {
    if (t.completedAt) weekdayCounts[new Date(t.completedAt).getDay()]++;
  });
  focusSessions.forEach((s) => {
    weekdayCounts[new Date(s.date).getDay()] += 0.5; // focus adds weight
  });
  let bestWeekday = -1;
  let bestWeekdayValue = 0;
  weekdayCounts.forEach((v, i) => {
    if (v > bestWeekdayValue) { bestWeekdayValue = v; bestWeekday = i; }
  });

  // ---- Most productive project (by completed tasks) ----
  const projectDone = {};
  completedTasksList.forEach((t) => {
    if (t.projectId) projectDone[t.projectId] = (projectDone[t.projectId] || 0) + 1;
  });
  let topProjectId = null;
  let topProjectValue = 0;
  Object.entries(projectDone).forEach(([id, v]) => {
    if (v > topProjectValue) { topProjectValue = v; topProjectId = id; }
  });
  const topProject = projects.find((p) => p.id === topProjectId) || null;

  // ---- Activity by day (for consistency, heatmap, trend) ----
  // Score per day = completed tasks + 0.5 * focus sessions.
  const activityByDay = {};
  const addDay = (dateStr, amount) => {
    const key = dayKey(dateStr);
    activityByDay[key] = (activityByDay[key] || 0) + amount;
  };
  completedTasksList.forEach((t) => t.completedAt && addDay(t.completedAt, 1));
  focusSessions.forEach((s) => addDay(s.date, 0.5));

  // Active days in the last 7 (consistency signal).
  let activeDaysLast7 = 0;
  for (let i = 0; i < 7; i++) {
    if (activityByDay[dayKey(daysAgo(i))]) activeDaysLast7++;
  }
  // Total distinct active days (for achievements).
  const activeDays = Object.keys(activityByDay).length;

  // ---- Weekly trend: this week vs previous week ----
  const thisWeek = weekWindowScore(activityByDay, 0);
  const lastWeek = weekWindowScore(activityByDay, 7);
  let weeklyTrend;
  if (lastWeek === 0) weeklyTrend = thisWeek > 0 ? 100 : 0;
  else weeklyTrend = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);

  // ---- Daily average productivity (last 7 days) ----
  let last7Total = 0;
  for (let i = 0; i < 7; i++) last7Total += activityByDay[dayKey(daysAgo(i))] || 0;
  const dailyAverage = Math.round((last7Total / 7) * 10) / 10;

  const score = computeScoreValue({
    completedTasks,
    completedProjects,
    pomodoroSessions,
    consistency: activeDaysLast7,
    completionRate,
  });

  return {
    totalTasks, completedTasks, pendingTasks,
    totalProjects, activeProjects, completedProjects,
    pomodoroSessions, focusMinutes, completionRate,
    bestWeekday, bestWeekdayValue,
    topProject, topProjectValue,
    activityByDay, activeDays, activeDaysLast7,
    thisWeek, lastWeek, weeklyTrend, dailyAverage,
    score,
  };
}

/** Sum of the activity scores for a 7-day window starting `offsetDays` back. */
function weekWindowScore(activityByDay, offsetDays) {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    total += activityByDay[dayKey(daysAgo(offsetDays + i))] || 0;
  }
  return total;
}

/** Smart productivity score (0-100) from five normalized, weighted signals. */
function computeScoreValue(signals) {
  const part = (value, cfg) =>
    Math.min(1, cfg.target ? value / cfg.target : 0) * cfg.weight;
  const total =
    part(signals.completedTasks, SCORE_CONFIG.completedTasks) +
    part(signals.completedProjects, SCORE_CONFIG.completedProjects) +
    part(signals.pomodoroSessions, SCORE_CONFIG.pomodoroSessions) +
    part(signals.consistency, SCORE_CONFIG.consistency) +
    part(signals.completionRate, SCORE_CONFIG.completionRate);
  return Math.max(0, Math.min(100, Math.round(total)));
}

/** Detailed score breakdown (per-signal points) for the score card. */
function computeScoreBreakdown() {
  const focusSessions = state.sessions.filter((s) => s.mode === 'focus');
  const completedTasks = state.tasks.filter((t) => t.status === 'done').length;
  const completedProjects = state.projects.filter((p) => p.status === 'completed').length;
  const totalTasks = state.tasks.length;
  const completionRate = totalTasks ? completedTasks / totalTasks : 0;

  const activityByDay = {};
  state.tasks.filter((t) => t.status === 'done' && t.completedAt).forEach((t) => {
    const k = dayKey(t.completedAt);
    activityByDay[k] = (activityByDay[k] || 0) + 1;
  });
  focusSessions.forEach((s) => {
    const k = dayKey(s.date);
    activityByDay[k] = (activityByDay[k] || 0) + 0.5;
  });
  let consistency = 0;
  for (let i = 0; i < 7; i++) if (activityByDay[dayKey(daysAgo(i))]) consistency++;

  const part = (value, cfg) =>
    Math.round(Math.min(1, cfg.target ? value / cfg.target : 0) * cfg.weight);

  return {
    tasks: part(completedTasks, SCORE_CONFIG.completedTasks),
    projects: part(completedProjects, SCORE_CONFIG.completedProjects),
    pomodoro: part(focusSessions.length, SCORE_CONFIG.pomodoroSessions),
    consistency: part(consistency, SCORE_CONFIG.consistency),
    rate: part(completionRate, SCORE_CONFIG.completionRate),
  };
}

/* ============================ 7. NAVIGATION ========================== */
const VIEW_META = {
  dashboard: { title: 'Dashboard', subtitle: 'Visão geral da tua produtividade' },
  tasks: { title: 'Tarefas', subtitle: 'Cria, organiza e conclui o teu trabalho' },
  projects: { title: 'Projetos', subtitle: 'Agrupa tarefas e acompanha o progresso' },
  pomodoro: { title: 'Pomodoro', subtitle: 'Foca-te em blocos e regista o teu tempo' },
};

function switchView(view) {
  if (!VIEW_META[view]) return;
  state.activeView = view;

  $$('.nav-link').forEach((link) =>
    link.classList.toggle('is-active', link.dataset.view === view)
  );
  $$('.view').forEach((section) =>
    section.classList.toggle('is-active', section.id === `view-${view}`)
  );

  $('#page-title').textContent = VIEW_META[view].title;
  $('#page-subtitle').textContent = VIEW_META[view].subtitle;

  // Close the mobile sidebar after navigating.
  closeSidebar();

  // Refresh data-dependent views on entry.
  if (view === 'dashboard') renderDashboard();
  if (view === 'pomodoro') populatePomodoroTasks();
}

/* ============================ 8. DASHBOARD =========================== */
function renderDashboard() {
  const stats = computeStats();
  updateBestScore(stats.score);

  $('#stat-total').textContent = stats.totalTasks;
  $('#stat-completed').textContent = stats.completedTasks;
  $('#stat-pending').textContent = stats.pendingTasks;
  $('#stat-projects').textContent = stats.activeProjects;

  renderWelcome(stats);
  renderStatTrends(stats);
  renderExecutiveSummary(stats);
  renderDailyGoals();
  renderLevel(stats);
  renderRecommendations(stats);
  renderInsights(stats);
  renderScore(stats);
  renderPriorityChart();
  renderStatusChart();
  renderRecentTasks();
  renderProjectsOverview();
  renderWeeklyComparison(stats);
  renderAdvancedCharts(stats);
  renderHeatmap(stats);
  renderTimeline();
  renderActivityFeed();
  renderAchievements(stats);
}

function renderScore(stats) {
  const s = stats || computeStats();
  const score = s.score;
  const gauge = $('#score-gauge');
  const band = SCORE_MESSAGES.find((b) => score >= b.min && score <= b.max) || SCORE_MESSAGES[0];
  const breakdown = computeScoreBreakdown();

  gauge.style.setProperty('--value', score);
  gauge.style.setProperty('--gauge-color', band.color);
  animateNumber($('#score-value'), score);

  const badge = $('#score-badge');
  badge.textContent = band.label;
  badge.className = `badge ${band.badge}`;

  $('#score-tasks').textContent = `+${breakdown.tasks}`;
  $('#score-projects').textContent = `+${breakdown.projects}`;
  $('#score-pomodoro').textContent = `+${breakdown.pomodoro}`;
  $('#score-consistency').textContent = `+${breakdown.consistency}`;
  $('#score-rate').textContent = `+${breakdown.rate}`;

  $('#score-message').textContent = band.text;
}

function renderPriorityChart() {
  const container = $('#chart-priority');
  const counts = { high: 0, medium: 0, low: 0 };
  state.tasks.forEach((t) => { counts[t.priority] = (counts[t.priority] || 0) + 1; });
  const max = Math.max(1, counts.high, counts.medium, counts.low);

  container.innerHTML = ['high', 'medium', 'low']
    .map((key) => {
      const value = counts[key];
      const pct = Math.round((value / max) * 100);
      return `
        <div class="bar-row">
          <div class="bar-row__head">
            <span>${PRIORITIES[key].label}</span>
            <b>${value}</b>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%;background:${PRIORITIES[key].color}"></div>
          </div>
        </div>`;
    })
    .join('');
}

function renderStatusChart() {
  const donut = $('#chart-status');
  const legend = $('#chart-status-legend');
  const counts = { todo: 0, in_progress: 0, done: 0 };
  state.tasks.forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
  const total = state.tasks.length;

  // Build a conic-gradient from the status segments.
  let gradient;
  if (total === 0) {
    gradient = 'conic-gradient(var(--track) 0 360deg)';
  } else {
    let start = 0;
    const parts = [];
    ['done', 'in_progress', 'todo'].forEach((key) => {
      const slice = (counts[key] / total) * 360;
      if (slice > 0) {
        parts.push(`${STATUSES[key].color} ${start}deg ${start + slice}deg`);
        start += slice;
      }
    });
    gradient = `conic-gradient(${parts.join(', ')})`;
  }
  donut.style.background = gradient;
  donut.setAttribute('data-total', total);

  legend.innerHTML = ['done', 'in_progress', 'todo']
    .map(
      (key) => `
      <li>
        <span class="dot" style="background:${STATUSES[key].color}"></span>
        ${STATUSES[key].label}
        <b>${counts[key]}</b>
      </li>`
    )
    .join('');
}

function renderRecentTasks() {
  const container = $('#recent-tasks');
  const recent = [...state.tasks]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  if (recent.length === 0) {
    container.innerHTML = emptyState(
      'Sem tarefas',
      'Cria a tua primeira tarefa para começar.',
      null,
      '✨ Cada tarefa concluída conta'
    );
    return;
  }

  container.innerHTML =
    '<div class="mini-list">' +
    recent
      .map((t) => {
        const done = t.status === 'done';
        return `
        <div class="mini-list__item">
          <span class="priority-dot ${PRIORITIES[t.priority].dot}"></span>
          <span class="title ${done ? 'is-done' : ''}">${escapeHtml(t.title)}</span>
          <span class="badge ${STATUSES[t.status].badge}">${STATUSES[t.status].label}</span>
        </div>`;
      })
      .join('') +
    '</div>';
}

function renderProjectsOverview() {
  const container = $('#projects-overview');
  if (state.projects.length === 0) {
    container.innerHTML = emptyState(
      'Sem projetos',
      'Cria um projeto para acompanhar o progresso.',
      '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
      '🚀 Organiza o teu trabalho'
    );
    return;
  }

  container.innerHTML = state.projects
    .slice(0, 5)
    .map((p) => {
      const progress = projectProgress(p.id);
      return `
      <div class="overview-project">
        <div class="overview-project__head">
          <span class="dot" style="background:${p.color}"></span>
          <span>${escapeHtml(p.name)}</span>
          <span>${progress}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${progress}%;background:${p.color}"></div>
        </div>
      </div>`;
    })
    .join('');
}

function emptyState(title, text, icon, hint) {
  const glyph = icon ||
    '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>';
  const hintHtml = hint
    ? `<p class="empty__hint">${escapeHtml(hint)}</p>`
    : '';
  return `
    <div class="empty">
      <div class="empty__icon">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg>
      </div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(text)}</p>
      ${hintHtml}
    </div>`;
}

/* ============================ 9. TASKS ============================== */
/** Progress % of a project from its associated tasks. */
function projectProgress(projectId) {
  const tasks = state.tasks.filter((t) => t.projectId === projectId);
  if (tasks.length === 0) return 0;
  const done = tasks.filter((t) => t.status === 'done').length;
  return Math.round((done / tasks.length) * 100);
}

function getFilteredTasks() {
  const { search, status, priority, project } = state.filters;
  const term = search.trim().toLowerCase();
  return state.tasks
    .filter((t) => (status ? t.status === status : true))
    .filter((t) => (priority ? t.priority === priority : true))
    .filter((t) => (project ? t.projectId === project : true))
    .filter((t) =>
      term
        ? t.title.toLowerCase().includes(term) ||
          (t.description || '').toLowerCase().includes(term)
        : true
    )
    .sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 };
      if (a.status === 'done' && b.status !== 'done') return 1;
      if (b.status === 'done' && a.status !== 'done') return -1;
      return order[a.priority] - order[b.priority];
    });
}

/* Transient UI state for micro-interactions (never persisted). */
let justCompletedTaskId = null;
const justUnlockedAchievements = new Set();

function renderTasks() {
  const list = $('#task-list');
  const tasks = getFilteredTasks();
  const hasFilters =
    state.filters.search || state.filters.status ||
    state.filters.priority || state.filters.project;

  if (tasks.length === 0) {
    list.innerHTML = emptyState(
      hasFilters ? 'Sem resultados' : 'Sem tarefas',
      hasFilters ? 'Experimenta ajustar os filtros.' : 'Cria a tua primeira tarefa.',
      hasFilters
        ? '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'
        : null,
      hasFilters ? null : '✨ O primeiro passo é o mais importante'
    );
    return;
  }

  list.innerHTML = tasks.map(renderTaskItem).join('');
  // The completion flash is consumed on the render that follows the toggle.
  justCompletedTaskId = null;
}

function renderTaskItem(t) {
  const done = t.status === 'done';
  const project = state.projects.find((p) => p.id === t.projectId);
  const due = dueInfo(t.dueDate);

  const projectChip = project
    ? `<span class="meta-chip"><span class="dot" style="background:${project.color}"></span>${escapeHtml(project.name)}</span>`
    : '';
  const dueChip = due
    ? `<span class="meta-chip ${due.overdue && !done ? 'is-overdue' : ''}">
         <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
         ${due.text}
       </span>`
    : '';

  return `
  <div class="task-item ${done ? 'is-done' : ''}${t.id === justCompletedTaskId ? ' is-completing' : ''}" data-id="${t.id}">
    <button class="task-check" data-action="toggle" title="Marcar como concluída">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
    </button>
    <div class="task-item__main">
      <div class="task-item__title">
        <span class="priority-dot ${PRIORITIES[t.priority].dot}" title="Prioridade ${PRIORITIES[t.priority].label}"></span>
        <span class="title-text">${escapeHtml(t.title)}</span>
      </div>
      <div class="task-item__meta">
        <span class="badge ${STATUSES[t.status].badge}">${STATUSES[t.status].label}</span>
        ${projectChip}
        ${dueChip}
      </div>
    </div>
    <div class="task-item__actions">
      <button class="icon-btn" data-action="edit" title="Editar">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
      </button>
      <button class="icon-btn is-delete" data-action="delete" title="Eliminar">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
      </button>
    </div>
  </div>`;
}

function toggleTask(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  if (task.status === 'done') {
    task.status = 'todo';
    task.completedAt = null;
  } else {
    task.status = 'done';
    task.completedAt = new Date().toISOString();
    justCompletedTaskId = id;
    logActivity('task_done', `Concluíste <b>${escapeHtml(task.title)}</b>`);
    toast('Tarefa concluída com sucesso', 'success');
  }
  saveTasks();
  checkAchievements(false);
  renderTasks();
  renderDashboard();
}

function deleteTask(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  confirmAction(
    'Eliminar tarefa',
    `Tens a certeza que queres eliminar "${task.title}"?`,
    () => {
      state.tasks = state.tasks.filter((t) => t.id !== id);
      saveTasks();
      renderTasks();
      renderDashboard();
      toast('Tarefa eliminada', 'success');
    }
  );
}

function openTaskModal(task = null) {
  populateProjectSelect($('#task-project'), task ? task.projectId : '');
  $('#task-modal-title').textContent = task ? 'Editar tarefa' : 'Nova tarefa';
  $('#task-id').value = task ? task.id : '';
  $('#task-title').value = task ? task.title : '';
  $('#task-description').value = task ? task.description || '' : '';
  $('#task-priority').value = task ? task.priority : 'medium';
  $('#task-status').value = task ? task.status : 'todo';
  $('#task-due').value = task && task.dueDate ? task.dueDate.slice(0, 10) : '';
  $('#task-project').value = task && task.projectId ? task.projectId : '';
  openModal('task-modal');
  setTimeout(() => $('#task-title').focus(), 50);
}

function submitTask(event) {
  event.preventDefault();
  const id = $('#task-id').value;
  const title = $('#task-title').value.trim();
  if (!title) {
    toast('O título é obrigatório', 'error');
    return;
  }

  const data = {
    title,
    description: $('#task-description').value.trim(),
    priority: $('#task-priority').value,
    status: $('#task-status').value,
    dueDate: $('#task-due').value || '',
    projectId: $('#task-project').value || '',
  };

  if (id) {
    const task = state.tasks.find((t) => t.id === id);
    const wasDone = task.status === 'done';
    Object.assign(task, data);
    task.completedAt =
      data.status === 'done'
        ? task.completedAt || new Date().toISOString()
        : null;
    if (!wasDone && data.status === 'done') {
      task.completedAt = new Date().toISOString();
      justCompletedTaskId = task.id;
      logActivity('task_done', `Concluíste <b>${escapeHtml(task.title)}</b>`);
    }
    toast('Tarefa atualizada', 'success');
  } else {
    const newTask = {
      id: uid(),
      ...data,
      createdAt: new Date().toISOString(),
      completedAt: data.status === 'done' ? new Date().toISOString() : null,
    };
    state.tasks.push(newTask);
    logActivity('task_new', `Nova tarefa <b>${escapeHtml(data.title)}</b>`);
    if (data.status === 'done') {
      justCompletedTaskId = newTask.id;
      logActivity('task_done', `Concluíste <b>${escapeHtml(data.title)}</b>`);
    }
    toast('Tarefa criada', 'success');
  }

  saveTasks();
  checkAchievements(false);
  closeModal('task-modal');
  renderTasks();
  renderDashboard();
}

/* ============================ 10. PROJECTS ========================== */
function renderProjects() {
  const grid = $('#project-list');
  if (state.projects.length === 0) {
    grid.innerHTML = emptyState(
      'Sem projetos',
      'Cria um projeto para organizar as tuas tarefas.',
      '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
      '🚀 Começa um novo projeto'
    );
    return;
  }

  grid.innerHTML = state.projects.map(renderProjectCard).join('');
}

function renderProjectCard(p) {
  const progress = projectProgress(p.id);
  const tasks = state.tasks.filter((t) => t.projectId === p.id);
  const done = tasks.filter((t) => t.status === 'done').length;
  const meta = PROJECT_STATUSES[p.status];

  return `
  <div class="project-card" data-id="${p.id}">
    <div class="project-card__accent" style="background:${p.color}"></div>
    <div class="project-card__head">
      <div>
        <div class="project-card__name">${escapeHtml(p.name)}</div>
        <span class="badge ${meta.badge}">${meta.label}</span>
      </div>
      <div class="menu">
        <button class="icon-btn menu__toggle" data-action="menu" title="Ações">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
        </button>
        <div class="menu__list">
          <button class="menu__item" data-action="edit">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
            Editar
          </button>
          <button class="menu__item is-danger" data-action="delete">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
            Eliminar
          </button>
        </div>
      </div>
    </div>
    <p class="project-card__desc">${escapeHtml(p.description || 'Sem descrição.')}</p>
    <div class="project-card__progress-head">
      <span>Progresso</span>
      <b>${progress}%</b>
    </div>
    <div class="progress-track">
      <div class="progress-fill" style="width:${progress}%;background:${p.color}"></div>
    </div>
    <div class="project-card__footer">
      <span class="chip">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        ${tasks.length} tarefas
      </span>
      <span class="chip">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
        ${done} concluídas
      </span>
    </div>
  </div>`;
}

function openProjectModal(project = null) {
  $('#project-modal-title').textContent = project ? 'Editar projeto' : 'Novo projeto';
  $('#project-id').value = project ? project.id : '';
  $('#project-name').value = project ? project.name : '';
  $('#project-description').value = project ? project.description || '' : '';
  $('#project-status').value = project ? project.status : 'active';
  renderColorPicker(project ? project.color : PROJECT_COLORS[0]);
  openModal('project-modal');
  setTimeout(() => $('#project-name').focus(), 50);
}

function renderColorPicker(selected) {
  const picker = $('#project-color');
  picker.innerHTML = PROJECT_COLORS.map(
    (color) => `
    <button type="button" class="color-swatch ${color === selected ? 'is-selected' : ''}"
            style="background:${color}" data-color="${color}"></button>`
  ).join('');
}

function submitProject(event) {
  event.preventDefault();
  const id = $('#project-id').value;
  const name = $('#project-name').value.trim();
  if (!name) {
    toast('O nome do projeto é obrigatório', 'error');
    return;
  }
  const selectedSwatch = $('#project-color .color-swatch.is-selected');
  const color = selectedSwatch ? selectedSwatch.dataset.color : PROJECT_COLORS[0];

  const data = {
    name,
    description: $('#project-description').value.trim(),
    status: $('#project-status').value,
    color,
  };

  if (id) {
    const project = state.projects.find((p) => p.id === id);
    const wasCompleted = project.status === 'completed';
    Object.assign(project, data);
    if (!wasCompleted && data.status === 'completed') {
      logActivity('project_done', `Projeto <b>${escapeHtml(data.name)}</b> concluído`);
    }
    toast('Projeto atualizado', 'success');
  } else {
    state.projects.push({ id: uid(), ...data, createdAt: new Date().toISOString() });
    logActivity('project_new', `Projeto <b>${escapeHtml(data.name)}</b> criado`);
    if (data.status === 'completed') {
      logActivity('project_done', `Projeto <b>${escapeHtml(data.name)}</b> concluído`);
    }
    toast('Projeto criado', 'success');
  }

  saveProjects();
  checkAchievements(false);
  closeModal('project-modal');
  renderProjects();
  renderDashboard();
}

function deleteProject(id) {
  const project = state.projects.find((p) => p.id === id);
  if (!project) return;
  confirmAction(
    'Eliminar projeto',
    `Eliminar "${project.name}"? As tarefas associadas serão mantidas mas desassociadas.`,
    () => {
      state.projects = state.projects.filter((p) => p.id !== id);
      // Detach tasks from the removed project.
      state.tasks.forEach((t) => {
        if (t.projectId === id) t.projectId = '';
      });
      saveProjects();
      saveTasks();
      renderProjects();
      renderDashboard();
      toast('Projeto eliminado', 'success');
    }
  );
}

/* ============================ 11. POMODORO ========================== */
function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderTimer() {
  const { remaining, totalSeconds, mode } = state.timer;
  $('#timer-display').textContent = formatClock(remaining);
  $('#timer-mode-label').textContent = POMODORO_MODES[mode].label;

  const progress = $('#timer-progress');
  progress.style.strokeDasharray = TIMER_CIRCUMFERENCE;
  const elapsedRatio = totalSeconds > 0 ? (totalSeconds - remaining) / totalSeconds : 0;
  progress.style.strokeDashoffset = TIMER_CIRCUMFERENCE * elapsedRatio;
  progress.style.stroke = POMODORO_MODES[mode].color;
}

function setTimerMode(mode) {
  if (!POMODORO_MODES[mode]) return;
  stopTimer();
  state.timer.mode = mode;
  state.timer.totalSeconds = POMODORO_MODES[mode].minutes * 60;
  state.timer.remaining = state.timer.totalSeconds;
  $$('.pomodoro-mode').forEach((btn) =>
    btn.classList.toggle('is-active', btn.dataset.mode === mode)
  );
  renderTimer();
}

function startTimer() {
  if (state.timer.running) return;
  state.timer.running = true;
  $('#btn-timer-start').disabled = true;
  $('#btn-timer-pause').disabled = false;

  state.timer.intervalId = setInterval(() => {
    state.timer.remaining -= 1;
    if (state.timer.remaining <= 0) {
      state.timer.remaining = 0;
      renderTimer();
      completeTimer();
      return;
    }
    renderTimer();
  }, 1000);
}

function pauseTimer() {
  if (!state.timer.running) return;
  clearInterval(state.timer.intervalId);
  state.timer.running = false;
  $('#btn-timer-start').disabled = false;
  $('#btn-timer-pause').disabled = true;
}

function stopTimer() {
  clearInterval(state.timer.intervalId);
  state.timer.running = false;
  $('#btn-timer-start').disabled = false;
  $('#btn-timer-pause').disabled = true;
}

function resetTimer() {
  stopTimer();
  state.timer.remaining = state.timer.totalSeconds;
  renderTimer();
}

function completeTimer() {
  const { mode } = state.timer;
  stopTimer();

  // Only focus sessions are recorded and counted toward the score.
  if (mode === 'focus') {
    const taskId = $('#pomodoro-task').value;
    const task = state.tasks.find((t) => t.id === taskId);
    state.sessions.unshift({
      id: uid(),
      taskId: taskId || '',
      taskTitle: task ? task.title : 'Sessão de foco',
      minutes: POMODORO_MODES.focus.minutes,
      mode: 'focus',
      date: new Date().toISOString(),
    });
    saveSessions();
    logActivity('pomodoro', task
      ? `Foco de <b>25 min</b> em ${escapeHtml(task.title)}`
      : 'Sessão de foco de <b>25 min</b> concluída');
    checkAchievements(false);
    renderSessions();
    renderDashboard();
    toast('Sessão de foco concluída! 🎉', 'success');
  } else {
    toast('Pausa terminada — de volta ao trabalho!', 'info');
  }

  // Reset for the next round.
  state.timer.remaining = state.timer.totalSeconds;
  renderTimer();
}

function renderSessions() {
  const focusSessions = state.sessions.filter((s) => s.mode === 'focus');
  const todayCount = focusSessions.filter((s) => isToday(s.date)).length;
  const totalMinutes = focusSessions.reduce((sum, s) => sum + s.minutes, 0);

  $('#session-count-today').textContent = todayCount;
  $('#session-count-total').textContent = focusSessions.length;
  $('#session-minutes').textContent = totalMinutes;

  const history = $('#session-history');
  if (focusSessions.length === 0) {
    history.innerHTML = emptyState(
      'Sem sessões',
      'Conclui uma sessão de foco para a veres aqui.',
      '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
      '🍅 Foca-te sem distrações'
    );
    return;
  }

  history.innerHTML = focusSessions
    .slice(0, 30)
    .map(
      (s) => `
    <div class="session-item">
      <div class="session-item__icon">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>
      </div>
      <div class="session-item__main">
        <div class="session-item__title">${escapeHtml(s.taskTitle)}</div>
        <div class="session-item__time">${formatDateTime(s.date)}</div>
      </div>
      <span class="badge badge--blue">${s.minutes}min</span>
    </div>`
    )
    .join('');
}

function populatePomodoroTasks() {
  const select = $('#pomodoro-task');
  const current = select.value;
  const open = state.tasks.filter((t) => t.status !== 'done');
  select.innerHTML =
    '<option value="">Sem tarefa</option>' +
    open
      .map((t) => `<option value="${t.id}">${escapeHtml(t.title)}</option>`)
      .join('');
  select.value = current;
}

/* ============================ 12. MODALS & SELECTS ================== */
function openModal(id) {
  $(`#${id}`).classList.add('is-open');
}
function closeModal(id) {
  $(`#${id}`).classList.remove('is-open');
}

let confirmCallback = null;
function confirmAction(title, message, onConfirm) {
  $('#confirm-title').textContent = title;
  $('#confirm-message').textContent = message;
  confirmCallback = onConfirm;
  openModal('confirm-modal');
}

/** Fill a <select> with the project list. */
function populateProjectSelect(select, selectedId = '') {
  select.innerHTML =
    '<option value="">Sem projeto</option>' +
    state.projects
      .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
      .join('');
  select.value = selectedId || '';
}

/** Refresh the project filter dropdown on the tasks page. */
function populateFilterProjects() {
  const select = $('#filter-project');
  const current = select.value;
  select.innerHTML =
    '<option value="">Todos os projetos</option>' +
    state.projects
      .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
      .join('');
  select.value = current;
}

/* ============================ 13. THEME ============================= */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_KEYS.theme, theme);
  $('#theme-label').textContent = theme === 'dark' ? 'Modo claro' : 'Modo escuro';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

/* ============================ 14. EVENTS & INIT ==================== */
function openSidebar() {
  $('#sidebar').classList.add('is-open');
  $('#sidebar-backdrop').classList.add('is-open');
}
function closeSidebar() {
  $('#sidebar').classList.remove('is-open');
  $('#sidebar-backdrop').classList.remove('is-open');
}

function bindEvents() {
  // ---- Navigation ----
  $$('.nav-link').forEach((link) =>
    link.addEventListener('click', () => switchView(link.dataset.view))
  );
  $$('[data-goto]').forEach((btn) =>
    btn.addEventListener('click', () => switchView(btn.dataset.goto))
  );

  // ---- Sidebar (mobile) ----
  $('#menu-toggle').addEventListener('click', openSidebar);
  $('#sidebar-backdrop').addEventListener('click', closeSidebar);

  // ---- Theme ----
  $('#theme-toggle').addEventListener('click', toggleTheme);

  // ---- Welcome widget (personalize name) ----
  $('#welcome-name').addEventListener('click', promptUsername);

  // ---- Tasks ----
  $('#btn-new-task').addEventListener('click', () => openTaskModal());
  $('#task-form').addEventListener('submit', submitTask);
  $('#task-search').addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    renderTasks();
  });
  $('#filter-status').addEventListener('change', (e) => {
    state.filters.status = e.target.value;
    renderTasks();
  });
  $('#filter-priority').addEventListener('change', (e) => {
    state.filters.priority = e.target.value;
    renderTasks();
  });
  $('#filter-project').addEventListener('change', (e) => {
    state.filters.project = e.target.value;
    renderTasks();
  });

  // Task list actions (event delegation).
  $('#task-list').addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-action]');
    const item = e.target.closest('.task-item');
    if (!item) return;
    const id = item.dataset.id;
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;
    if (action === 'toggle') toggleTask(id);
    if (action === 'edit') openTaskModal(state.tasks.find((t) => t.id === id));
    if (action === 'delete') deleteTask(id);
  });

  // ---- Projects ----
  $('#btn-new-project').addEventListener('click', () => openProjectModal());
  $('#project-form').addEventListener('submit', submitProject);

  // Color picker selection (delegated).
  $('#project-color').addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    $$('#project-color .color-swatch').forEach((s) =>
      s.classList.remove('is-selected')
    );
    swatch.classList.add('is-selected');
  });

  // Project card actions (delegated).
  $('#project-list').addEventListener('click', (e) => {
    const card = e.target.closest('.project-card');
    if (!card) return;
    const id = card.dataset.id;
    const actionBtn = e.target.closest('[data-action]');
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;

    if (action === 'menu') {
      const list = card.querySelector('.menu__list');
      const isOpen = list.classList.contains('is-open');
      closeAllMenus();
      if (!isOpen) list.classList.add('is-open');
      return;
    }
    if (action === 'edit') {
      closeAllMenus();
      openProjectModal(state.projects.find((p) => p.id === id));
    }
    if (action === 'delete') {
      closeAllMenus();
      deleteProject(id);
    }
  });

  // Close project menus when clicking elsewhere.
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.menu')) closeAllMenus();
  });

  // ---- Pomodoro ----
  $('#pomodoro-modes').addEventListener('click', (e) => {
    const btn = e.target.closest('.pomodoro-mode');
    if (btn) setTimerMode(btn.dataset.mode);
  });
  $('#btn-timer-start').addEventListener('click', startTimer);
  $('#btn-timer-pause').addEventListener('click', pauseTimer);
  $('#btn-timer-reset').addEventListener('click', resetTimer);
  $('#pomodoro-task').addEventListener('change', (e) => {
    state.timer.taskId = e.target.value;
  });
  $('#btn-clear-sessions').addEventListener('click', () => {
    if (state.sessions.length === 0) return;
    confirmAction('Limpar histórico', 'Eliminar todas as sessões registadas?', () => {
      state.sessions = [];
      saveSessions();
      renderSessions();
      renderDashboard();
      toast('Histórico limpo', 'success');
    });
  });

  // ---- Modals ----
  $$('[data-close]').forEach((el) =>
    el.addEventListener('click', () => closeModal(el.dataset.close))
  );
  $('#confirm-ok').addEventListener('click', () => {
    if (typeof confirmCallback === 'function') confirmCallback();
    confirmCallback = null;
    closeModal('confirm-modal');
  });

  // ---- Export menu ----
  $('#export-menu').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'export-toggle') {
      const menu = $('#export-menu');
      const list = menu.querySelector('.menu__list');
      const isOpen = list.classList.contains('is-open');
      closeAllMenus();
      if (!isOpen) {
        list.classList.add('is-open');
        menu.classList.add('is-open');
      }
      return;
    }
    if (action === 'export-pdf' || action === 'export-csv') {
      const trigger = document.querySelector('[data-action="export-toggle"]');
      if (trigger) {
        trigger.classList.add('is-loading');
        setTimeout(() => trigger.classList.remove('is-loading'), 900);
      }
      if (action === 'export-pdf') exportPDF();
      else exportCSV();
      return;
    }
  });

  // Close any open modal with Escape.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal.is-open').forEach((m) => m.classList.remove('is-open'));
      closeAllMenus();
    }
  });
}

function closeAllMenus() {
  $$('.menu__list.is-open').forEach((m) => m.classList.remove('is-open'));
  $$('.menu.is-open').forEach((m) => m.classList.remove('is-open'));
}

function renderAll() {
  checkAchievements(true); // sync unlocked state silently on load
  renderDashboard();
  renderTasks();
  renderProjects();
  renderSessions();
  populateFilterProjects();
  populatePomodoroTasks();
}

function init() {
  // Theme (stored preference, else OS preference, else light).
  const storedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  applyTheme(storedTheme || (prefersDark ? 'dark' : 'light'));

  // Top bar date.
  $('#topbar-date').textContent = new Date().toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  bindEvents();
  bindAuthEvents();

  // Resume an active session, otherwise present the auth screen.
  const session = getSession();
  const user = session ? getUsers().find((u) => u.id === session.userId) : null;
  if (user) {
    enterApp(user, { silent: true });
  } else {
    clearSession();
    showAuth();
  }
}

/* ===================== 14B. AUTH UI CONTROLLER ======================= */
/** Load a user's workspace and reveal the app. */
function enterApp(user, opts = {}) {
  state.currentUser = user;
  activeUserId = user.id;
  state.username = user.name;
  load();

  hideAuth();
  setTimerMode('focus');
  state.activeView = 'dashboard';
  switchView('dashboard');
  renderAll();
  updateUserChip();

  if (!opts.silent) {
    // Small delay so the toast lands after the entrance transition.
    setTimeout(() => toast('Sessão iniciada', 'success'), 150);
  }
}

/** Present the authentication screen (login by default). */
function showAuth() {
  document.body.classList.add('auth-mode');
  setAuthMode('login');
  resetAuthForms();
  // Focus the first field once painted.
  requestAnimationFrame(() => $('#login-email')?.focus());
}

/** Hide the authentication screen. */
function hideAuth() {
  document.body.classList.remove('auth-mode');
}

/** Sign out: stop timers, clear session, return to auth. */
function logout() {
  if (state.timer.running) stopTimer();
  clearSession();
  closeAllMenus();
  state.currentUser = null;
  activeUserId = null;
  showAuth();
  toast('Sessão terminada', 'info');
}

/** Toggle between the login and register forms. */
function setAuthMode(mode) {
  const isRegister = mode === 'register';
  $('#auth-title').textContent = isRegister ? 'Cria a tua conta' : 'Bem-vindo de volta';
  $('#auth-subtitle').textContent = isRegister
    ? 'Começa a organizar o teu trabalho em segundos.'
    : 'Inicia sessão para continuar a tua jornada de produtividade.';
  $('.auth-tabs').dataset.active = mode;
  $$('.auth-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.authTab === mode));
  $('#login-form').classList.toggle('is-active', !isRegister);
  $('#register-form').classList.toggle('is-active', isRegister);
  $('#auth-switch-text').textContent = isRegister ? 'Já tens conta?' : 'Ainda não tens conta?';
  const link = $('#auth-switch-btn');
  link.textContent = isRegister ? 'Iniciar sessão' : 'Criar conta';
  link.dataset.authTab = isRegister ? 'login' : 'register';
  clearAuthErrors();
}

function clearAuthErrors() {
  $$('.auth-error').forEach((el) => {
    el.textContent = '';
    el.classList.remove('is-visible');
  });
}
function showAuthError(id, message) {
  const el = $(`#${id}`);
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
}
function resetAuthForms() {
  $('#login-form').reset();
  $('#register-form').reset();
  $('#login-remember').checked = true;
  clearAuthErrors();
}

/** Update the topbar account chip + dropdown for the current user. */
function updateUserChip() {
  const user = state.currentUser;
  if (!user) return;
  const av = avatarFor(user.name, user.email);
  const setAvatar = (el) => {
    if (!el) return;
    el.textContent = av.initials;
    el.style.background = av.gradient;
  };
  setAvatar($('#user-chip-avatar'));
  setAvatar($('#user-menu-avatar'));
  $('#user-chip-name').textContent = user.name;
  $('#user-menu-name').textContent = user.name;
  $('#user-menu-email').textContent = user.email;
}

/** Wire the auth screen, account chip and profile modal (once, at init). */
function bindAuthEvents() {
  // Tab switching (tabs + the "switch" link at the bottom).
  $$('[data-auth-tab]').forEach((el) =>
    el.addEventListener('click', () => setAuthMode(el.dataset.authTab))
  );

  // Show / hide password.
  $$('[data-toggle-password]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const input = $(`#${btn.dataset.togglePassword}`);
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.classList.toggle('is-on', reveal);
    })
  );

  // Theme toggle on the auth screen.
  $('#auth-theme-toggle').addEventListener('click', toggleTheme);

  // Login.
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthErrors();
    const btn = $('#login-submit');
    btn.classList.add('is-loading');
    try {
      const user = await loginUser({
        email: $('#login-email').value,
        password: $('#login-password').value,
      });
      setSession(user.id, $('#login-remember').checked);
      enterApp(user);
    } catch (err) {
      showAuthError('login-error', err.message);
    } finally {
      btn.classList.remove('is-loading');
    }
  });

  // Register.
  $('#register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthErrors();
    const btn = $('#register-submit');
    btn.classList.add('is-loading');
    try {
      const user = await registerUser({
        name: $('#register-name').value,
        email: $('#register-email').value,
        password: $('#register-password').value,
        confirm: $('#register-confirm').value,
      });
      setSession(user.id, true); // new accounts are remembered by default
      toast('Conta criada com sucesso', 'success');
      enterApp(user, { silent: true });
    } catch (err) {
      showAuthError('register-error', err.message);
    } finally {
      btn.classList.remove('is-loading');
    }
  });

  // Account chip dropdown + actions.
  $('#user-menu').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'user-toggle') {
      const menu = $('#user-menu');
      const list = menu.querySelector('.menu__list');
      const isOpen = list.classList.contains('is-open');
      closeAllMenus();
      if (!isOpen) {
        list.classList.add('is-open');
        menu.classList.add('is-open');
      }
      return;
    }
    if (action === 'open-profile') {
      closeAllMenus();
      renderProfile();
      openModal('profile-modal');
      return;
    }
    if (action === 'logout') {
      closeAllMenus();
      logout();
    }
  });
}

/* ===================== 14C. PROFILE ================================= */
/** Distinct day keys with any activity (completed tasks, focus, feed). */
function activeDayKeySet() {
  const set = new Set();
  state.tasks.forEach((t) => {
    if (t.status === 'done' && t.completedAt) set.add(dayKey(t.completedAt));
  });
  state.sessions.forEach((s) => set.add(dayKey(s.date)));
  state.activity.forEach((a) => set.add(dayKey(a.date)));
  return set;
}

/** Longest run of consecutive active days. */
function bestStreak() {
  const keys = Array.from(activeDayKeySet());
  if (keys.length === 0) return 0;
  const days = keys
    .map((k) => {
      const [y, m, d] = k.split('-').map(Number);
      return Math.floor(new Date(y, m - 1, d).getTime() / 86400000);
    })
    .sort((a, b) => a - b);
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = days[i] === days[i - 1] + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

/** Highest number of tasks completed within any rolling 7-day window. */
function bestWeekTasks() {
  const dayNums = state.tasks
    .filter((t) => t.status === 'done' && t.completedAt)
    .map((t) => {
      const d = new Date(t.completedAt);
      d.setHours(0, 0, 0, 0);
      return Math.floor(d.getTime() / 86400000);
    })
    .sort((a, b) => a - b);
  let best = 0;
  for (let i = 0; i < dayNums.length; i++) {
    let count = 0;
    for (let j = i; j < dayNums.length && dayNums[j] <= dayNums[i] + 6; j++) count++;
    if (count > best) best = count;
  }
  return best;
}

/** Total focus time + session count. */
function totalFocusStats() {
  const minutes = state.sessions.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const label = h ? `${h}h ${m ? `${m}m` : ''}`.trim() : `${m} min`;
  return { minutes, label, sessions: state.sessions.length };
}

/** Populate the profile modal for the current user. */
function renderProfile() {
  const user = state.currentUser;
  if (!user) return;
  const stats = computeStats();
  const level = getLevel(stats.score);
  const av = avatarFor(user.name, user.email);

  const avatarEl = $('#profile-avatar');
  avatarEl.textContent = av.initials;
  avatarEl.style.background = av.gradient;
  $('#profile-name').textContent = user.name;
  $('#profile-email').textContent = user.email;
  $('#profile-level').innerHTML =
    `<span class="profile-level-pill" style="background:${level.gradient}">${level.emoji} ${escapeHtml(level.name)}</span>`;

  const focus = totalFocusStats();
  const streak = bestStreak();
  const bestWeek = bestWeekTasks();
  const tile = (icon, label, value, sub) => `
    <div class="profile-stat">
      <div class="profile-stat__label">${icon}<span>${label}</span></div>
      <div class="profile-stat__value">${value}</div>
      ${sub ? `<div class="profile-stat__sub">${sub}</div>` : ''}
    </div>`;

  $('#profile-stats').innerHTML = [
    tile(INTEL_ICONS.chart, 'Productivity Score', `${stats.score}`, `Nível ${escapeHtml(level.name)}`),
    tile(INTEL_ICONS.check, 'Conquistas', `${state.achievements.length} / ${ACHIEVEMENTS.length}`, 'desbloqueadas'),
    tile(INTEL_ICONS.flame, 'Melhor streak', `${streak}`, `${streak === 1 ? 'dia' : 'dias'} consecutivos ativos`),
    tile(INTEL_ICONS.trophy, 'Melhor semana', `${bestWeek}`, `${bestWeek === 1 ? 'tarefa' : 'tarefas'} em 7 dias`),
    tile(INTEL_ICONS.clock, 'Horas de foco', focus.label, `${focus.sessions} ${focus.sessions === 1 ? 'sessão' : 'sessões'}`),
    tile(INTEL_ICONS.star, 'Membro desde', formatDate(user.createdAt), ''),
  ].join('');
}

/* ============================================================================
   15. ANALYTICS HELPERS
   ========================================================================== */
/** Animate a number element from its current value up to `target`. */
function animateNumber(el, target, suffix = '') {
  if (!el) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const from = parseFloat(el.dataset.val || '0') || 0;
  el.dataset.val = target;
  // Skip animation when reduced motion is requested or the tab is hidden
  // (rAF is paused in background tabs, which would freeze the value).
  if (reduce || from === target || document.hidden) {
    el.textContent = `${target}${suffix}`;
    return;
  }
  const duration = 700;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    const val = Math.round(from + (target - from) * eased);
    el.textContent = `${val}${suffix}`;
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = `${target}${suffix}`; // guarantee exact final value
  };
  el.textContent = `${from}${suffix}`;
  requestAnimationFrame(step);
}

/** Signed trend badge markup (▲ / ▼ / —). */
function trendMarkup(pct) {
  if (pct > 0) {
    return { cls: 'up', html: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg> +${pct}%` };
  }
  if (pct < 0) {
    return { cls: 'down', html: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg> ${pct}%` };
  }
  return { cls: 'flat', html: '— estável' };
}

/** Resolve the productivity level tier for a given score (0-100). */
function getLevel(score) {
  const idx = PRODUCTIVITY_LEVELS.findIndex((l) => score >= l.min && score <= l.max);
  const i = idx < 0 ? 0 : idx;
  const level = PRODUCTIVITY_LEVELS[i];
  const next = PRODUCTIVITY_LEVELS[i + 1] || null;
  const pointsToNext = next ? Math.max(0, next.min - score) : 0;
  const span = level.max - level.min || 1;
  const progress = Math.max(0, Math.min(100, Math.round(((score - level.min) / span) * 100)));
  return { ...level, index: i, next, pointsToNext, progress };
}

/** Count tasks completed and focus sessions logged today. */
function todayCounts() {
  const tasksToday = state.tasks.filter(
    (t) => t.status === 'done' && t.completedAt && isToday(t.completedAt)
  ).length;
  const pomodorosToday = state.sessions.filter(
    (s) => s.mode === 'focus' && isToday(s.date)
  ).length;
  return { tasksToday, pomodorosToday };
}

/** Tasks completed within a 7-day window starting `offsetDays` back. */
function weekTasksCompleted(offsetDays) {
  const start = daysAgo(offsetDays + 6);
  const end = new Date(daysAgo(offsetDays).getTime() + 86400000 - 1);
  return state.tasks.filter((t) => {
    if (t.status !== 'done' || !t.completedAt) return false;
    const c = new Date(t.completedAt);
    return c >= start && c <= end;
  }).length;
}

/** Focus minutes within a 7-day window starting `offsetDays` back. */
function weekFocusMinutes(offsetDays) {
  const start = daysAgo(offsetDays + 6);
  const end = new Date(daysAgo(offsetDays).getTime() + 86400000 - 1);
  return state.sessions
    .filter((s) => {
      if (s.mode !== 'focus') return false;
      const d = new Date(s.date);
      return d >= start && d <= end;
    })
    .reduce((sum, s) => sum + (s.minutes || 0), 0);
}

/** Distinct active days within a 7-day window starting `offsetDays` back. */
function weekActiveDays(activityByDay, offsetDays) {
  let count = 0;
  for (let i = 0; i < 7; i++) {
    if (activityByDay[dayKey(daysAgo(offsetDays + i))]) count++;
  }
  return count;
}

/** Persist the best score reached over time (used by the timeline). */
function updateBestScore(score) {
  if (score > (state.meta.bestScore || 0)) {
    state.meta.bestScore = score;
    state.meta.bestScoreDate = new Date().toISOString();
    saveMeta();
  }
}

/* ============================================================================
   16. EXECUTIVE SUMMARY  +  STAT TRENDS
   ========================================================================== */
function renderStatTrends(stats) {
  // Compare completions this week vs last for the "completed" card.
  const t = trendMarkup(stats.weeklyTrend);
  const el = $('#trend-completed');
  el.className = `stat-card__trend ${t.cls}`;
  el.innerHTML = `${t.html} vs semana ant.`;

  const rate = Math.round(stats.completionRate * 100);
  $('#trend-total').className = 'stat-card__trend flat';
  $('#trend-total').innerHTML = `${rate}% concluído`;

  $('#trend-pending').className = 'stat-card__trend flat';
  $('#trend-pending').textContent = stats.pendingTasks
    ? `${stats.pendingTasks} por concluir`
    : 'tudo em dia';

  $('#trend-projects').className = 'stat-card__trend flat';
  $('#trend-projects').textContent = `${stats.completedProjects} concluídos`;
}

function renderExecutiveSummary(stats) {
  const ring = $('#exec-ring');
  ring.style.setProperty('--value', stats.score);
  animateNumber($('#exec-score'), stats.score);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 19 ? 'Boa tarde' : 'Boa noite';
  $('#exec-greeting').textContent = `${greeting} — panorama de desempenho em tempo real`;

  const hours = Math.floor(stats.focusMinutes / 60);
  const mins = stats.focusMinutes % 60;
  const focusLabel = hours ? `${hours}h ${mins}m` : `${mins}m`;
  const rate = Math.round(stats.completionRate * 100);
  const trend = trendMarkup(stats.weeklyTrend);
  const bestProject = stats.topProject ? stats.topProject.name : '—';

  const metric = (icon, label, value, sub) => `
    <div class="exec-metric">
      <div class="exec-metric__label">${icon} ${label}</div>
      <div class="exec-metric__value">${value}</div>
      <div class="exec-metric__sub">${sub}</div>
    </div>`;

  const i = {
    tasks: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    rate: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-6M6 20V10M18 20V4"/></svg>',
    focus: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>',
    project: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    trend: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>',
    score: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg>',
  };

  $('#exec-metrics').innerHTML =
    metric(i.tasks, 'Total tarefas', stats.totalTasks, `${stats.completedTasks} concluídas`) +
    metric(i.rate, 'Taxa de sucesso', `${rate}%`, `${stats.pendingTasks} pendentes`) +
    metric(i.focus, 'Horas de foco', focusLabel, `${stats.pomodoroSessions} sessões`) +
    metric(i.project, 'Melhor projeto', escapeHtml(bestProject), stats.topProject ? `${stats.topProjectValue} tarefas` : 'sem dados') +
    metric(i.trend, 'Evolução semanal', trend.cls === 'flat' ? '—' : (stats.weeklyTrend > 0 ? `+${stats.weeklyTrend}%` : `${stats.weeklyTrend}%`), 'vs semana anterior') +
    metric(i.score, 'Productivity Score', `${stats.score}/100`, `média diária ${stats.dailyAverage}`);
}

/* ============================================================================
     PRODUCTIVITY INSIGHTS
   ========================================================================== */
function renderInsights(stats) {
  const grid = $('#insights-grid');
  const rate = Math.round(stats.completionRate * 100);
  const hours = Math.floor(stats.focusMinutes / 60);
  const mins = stats.focusMinutes % 60;
  const focusLabel = hours ? `${hours}h ${mins}m` : `${mins} min`;
  const trend = trendMarkup(stats.weeklyTrend);

  const card = (icon, tone, label, value, sub, subCls = '') => `
    <div class="insight-card">
      <div class="insight-card__icon insight-card__icon--${tone}">${icon}</div>
      <div class="insight-card__body">
        <div class="insight-card__label">${label}</div>
        <div class="insight-card__value" title="${escapeHtml(String(value))}">${value}</div>
        <div class="insight-card__sub ${subCls}">${sub}</div>
      </div>
    </div>`;

  const glyph = {
    calendar: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>',
    folder: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>',
    trend: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>',
    gauge: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-6M6 20V10M18 20V4"/></svg>',
  };

  grid.innerHTML =
    card(glyph.calendar, 'blue', 'Melhor dia da semana',
      stats.bestWeekday >= 0 ? WEEKDAYS[stats.bestWeekday] : '—',
      stats.bestWeekday >= 0 ? 'Maior atividade registada' : 'Ainda sem dados') +
    card(glyph.check, 'green', 'Taxa de conclusão',
      `${rate}%`,
      `${stats.completedTasks} de ${stats.totalTasks} tarefas`) +
    card(glyph.folder, 'violet', 'Projeto mais produtivo',
      stats.topProject ? escapeHtml(stats.topProject.name) : '—',
      stats.topProject ? `${stats.topProjectValue} tarefas concluídas` : 'Sem projetos ativos') +
    card(glyph.clock, 'amber', 'Tempo total de foco',
      focusLabel,
      `${stats.pomodoroSessions} sessões Pomodoro`) +
    card(glyph.trend, stats.weeklyTrend >= 0 ? 'cyan' : 'red', 'Tendência semanal',
      trend.cls === 'flat' ? 'Estável' : (stats.weeklyTrend > 0 ? `+${stats.weeklyTrend}%` : `${stats.weeklyTrend}%`),
      'Face à semana anterior',
      trend.cls) +
    card(glyph.gauge, 'blue', 'Média diária',
      `${stats.dailyAverage}`,
      'Pontos de produtividade / dia');
}

/* ============================================================================
   17. ADVANCED CHARTS (line / column / area)
   ========================================================================== */
function renderAdvancedCharts(stats) {
  const daily = [];
  for (let i = 6; i >= 0; i--) {
    const d = daysAgo(i);
    daily.push({
      label: WEEKDAYS_SHORT[d.getDay()],
      value: stats.activityByDay[dayKey(d)] || 0,
    });
  }
  renderLineChart('#chart-weekly', daily, '#2563eb');
  $('#weekly-total-badge').textContent = `${Math.round(stats.thisWeek)} pts`;

  // Focus hours per day (last 7).
  const focusByDay = [];
  for (let i = 6; i >= 0; i--) {
    const key = dayKey(daysAgo(i));
    const mins = state.sessions
      .filter((s) => s.mode === 'focus' && dayKey(s.date) === key)
      .reduce((sum, s) => sum + s.minutes, 0);
    focusByDay.push({ label: WEEKDAYS_SHORT[daysAgo(i).getDay()], value: Math.round((mins / 60) * 10) / 10 });
  }
  renderColumnChart('#chart-focus', focusByDay, false);
  const totalFocusH = Math.round((stats.focusMinutes / 60) * 10) / 10;
  $('#focus-total-badge').textContent = `${totalFocusH}h`;

  // Tasks completed per week (last 6 weeks).
  const tasksByWeek = [];
  for (let w = 5; w >= 0; w--) {
    const start = daysAgo((w + 1) * 7 - 1);
    const end = daysAgo(w * 7);
    const count = state.tasks.filter((t) => {
      if (t.status !== 'done' || !t.completedAt) return false;
      const c = new Date(t.completedAt);
      return c >= start && c <= new Date(end.getTime() + 86400000 - 1);
    }).length;
    tasksByWeek.push({ label: w === 0 ? 'Atual' : `-${w}s`, value: count });
  }
  renderColumnChart('#chart-tasks-week', tasksByWeek, true);

  // Performance evolution (cumulative completions over last 14 days).
  const evolution = [];
  let cumulative = 0;
  const startCount = state.tasks.filter((t) =>
    t.status === 'done' && t.completedAt && new Date(t.completedAt) < daysAgo(13)
  ).length;
  cumulative = startCount;
  for (let i = 13; i >= 0; i--) {
    const key = dayKey(daysAgo(i));
    const dayDone = state.tasks.filter((t) =>
      t.status === 'done' && t.completedAt && dayKey(t.completedAt) === key
    ).length;
    cumulative += dayDone;
    if (i % 2 === 1 || i === 0) {
      evolution.push({ label: `${14 - i}`, value: cumulative });
    }
  }
  renderAreaChart('#chart-evolution', evolution);
  $('#evolution-caption').textContent = `${cumulative} concluídas em 14 dias`;
}

/** Draw a smooth-ish SVG line chart into `sel`. */
function renderLineChart(sel, data, color) {
  const container = $(sel);
  const w = 300;
  const h = 150;
  const pad = 10;
  const max = Math.max(1, ...data.map((d) => d.value));
  const stepX = (w - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((d, idx) => ({
    x: pad + idx * stepX,
    y: h - pad - (d.value / max) * (h - pad * 2),
  }));
  const path = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const grid = [0.25, 0.5, 0.75].map((g) => `<line x1="${pad}" y1="${(h * g).toFixed(0)}" x2="${w - pad}" y2="${(h * g).toFixed(0)}"/>`).join('');
  const dots = points.map((p, idx) => `<circle class="chart-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" style="animation-delay:${0.6 + idx * 0.08}s"><title>${data[idx].label}: ${data[idx].value}</title></circle>`).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <g class="line-chart__grid">${grid}</g>
      <path class="line-chart__path" d="${path}" style="stroke:${color}"/>
      ${dots}
    </svg>
    <div class="chart-axis">${data.map((d) => `<span>${d.label}</span>`).join('')}</div>`;
}

/** Draw a column/bar chart into `sel`. */
function renderColumnChart(sel, data, green) {
  const container = $(sel);
  const max = Math.max(1, ...data.map((d) => d.value));
  container.classList.toggle('column-chart--green', !!green);
  container.innerHTML = data
    .map((d, idx) => {
      const pct = Math.round((d.value / max) * 100);
      return `
      <div class="column-chart__col">
        <span class="column-chart__value">${d.value}</span>
        <div class="column-chart__bar-wrap">
          <div class="column-chart__bar" style="height:0" data-h="${pct}"></div>
        </div>
        <span class="column-chart__label">${d.label}</span>
      </div>`;
    })
    .join('');
  // Trigger height transition after paint.
  requestAnimationFrame(() => {
    container.querySelectorAll('.column-chart__bar').forEach((bar, idx) => {
      setTimeout(() => { bar.style.height = `${bar.dataset.h}%`; }, idx * 60);
    });
  });
}

/** Draw a filled area chart into `sel`. */
function renderAreaChart(sel, data) {
  const container = $(sel);
  const w = 300;
  const h = 150;
  const pad = 10;
  const max = Math.max(1, ...data.map((d) => d.value));
  const min = Math.min(...data.map((d) => d.value));
  const range = Math.max(1, max - min);
  const stepX = (w - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((d, idx) => ({
    x: pad + idx * stepX,
    y: h - pad - ((d.value - min) / range) * (h - pad * 2),
  }));
  const line = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1].x.toFixed(1)},${h - pad} L${points[0].x.toFixed(1)},${h - pad} Z`;
  const dots = points.map((p, idx) => `<circle class="chart-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" style="animation-delay:${0.6 + idx * 0.1}s"><title>Dia ${data[idx].label}: ${data[idx].value}</title></circle>`).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path class="area-chart__fill" d="${area}"/>
      <path class="area-chart__path" d="${line}"/>
      ${dots}
    </svg>
    <div class="chart-axis">${data.map((d) => `<span>${d.label}</span>`).join('')}</div>`;
}

/* ============================================================================
   18. PRODUCTIVITY HEATMAP (last 30 days)
   ========================================================================== */
function renderHeatmap(stats) {
  const container = $('#heatmap');
  const cells = [];
  const values = [];
  for (let i = 29; i >= 0; i--) {
    const d = daysAgo(i);
    values.push(stats.activityByDay[dayKey(d)] || 0);
  }
  const max = Math.max(1, ...values);

  for (let i = 29; i >= 0; i--) {
    const d = daysAgo(i);
    const value = stats.activityByDay[dayKey(d)] || 0;
    let level = 0;
    if (value > 0) {
      const ratio = value / max;
      level = ratio > 0.75 ? 4 : ratio > 0.5 ? 3 : ratio > 0.25 ? 2 : 1;
    }
    const dateLabel = d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
    const activityLabel = value === 0 ? 'sem atividade' : `${Math.round(value * 10) / 10} pts`;
    cells.push(`<div class="heat-cell heat-${level} has-tip" data-tip="${dateLabel} · ${activityLabel}"></div>`);
  }
  container.innerHTML = cells.join('');
}

/* ============================================================================
   19. ACTIVITY FEED
   ========================================================================== */
const ACTIVITY_META = {
  task_done: { tone: 'green', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>' },
  task_new: { tone: 'blue', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' },
  project_new: { tone: 'violet', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>' },
  project_done: { tone: 'green', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>' },
  pomodoro: { tone: 'amber', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>' },
  achievement: { tone: 'amber', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg>' },
  report_export: { tone: 'blue', icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>' },
};

/** Re-render just the activity feed (used after logging events outside a full render). */
function refreshActivityFeed() {
  if ($('#activity-feed')) renderActivityFeed();
}

function renderActivityFeed() {
  const container = $('#activity-feed');
  const items = [...state.activity].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 25);
  $('#feed-count').textContent = state.activity.length;
  if (items.length === 0) {
    container.innerHTML = emptyState(
      'Sem atividade',
      'As tuas ações vão aparecer aqui.',
      '<circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/>',
      '📊 Regista o teu progresso'
    );
    return;
  }

  container.innerHTML = items
    .map((a, idx) => {
      const meta = ACTIVITY_META[a.type] || ACTIVITY_META.task_new;
      return `
      <div class="activity-item" style="animation-delay:${idx * 0.03}s">
        <div class="activity-item__icon activity-item__icon--${meta.tone}">${meta.icon}</div>
        <div class="activity-item__main">
          <div class="activity-item__text">${a.text}</div>
          <div class="activity-item__time">${timeAgo(a.date)} · ${formatDateTime(a.date)}</div>
        </div>
      </div>`;
    })
    .join('');
}

/* ============================================================================
   20. ACHIEVEMENTS SYSTEM
   ========================================================================== */
/** Stats snapshot used by achievement checks. */
function achievementStats() {
  const focusSessions = state.sessions.filter((s) => s.mode === 'focus');
  const s = computeStats();
  return {
    completedTasks: s.completedTasks,
    totalProjects: s.totalProjects,
    completedProjects: s.completedProjects,
    pomodoroSessions: focusSessions.length,
    focusMinutes: s.focusMinutes,
    activeDays: s.activeDays,
    score: s.score,
  };
}

/**
 * Evaluate all achievements. Unlocks newly-earned ones.
 * When `silent` is true (initial load) no toast/activity is emitted.
 */
function checkAchievements(silent) {
  const stats = achievementStats();
  let changed = false;
  ACHIEVEMENTS.forEach((a) => {
    if (!state.achievements.includes(a.id) && a.check(stats)) {
      state.achievements.push(a.id);
      if (!state.meta.achievements[a.id]) {
        state.meta.achievements[a.id] = new Date().toISOString();
      }
      changed = true;
      if (!silent) {
        justUnlockedAchievements.add(a.id);
        toast(`Conquista desbloqueada: ${a.medal} ${a.name}`, 'success');
        logActivity('achievement', `Conquista <b>${escapeHtml(a.name)}</b> desbloqueada`);
      }
    }
  });
  if (changed) {
    saveAchievements();
    saveMeta();
  }
  return changed;
}

function renderAchievements(stats) {
  const grid = $('#achievements-grid');
  const snapshot = {
    completedTasks: stats.completedTasks,
    totalProjects: stats.totalProjects,
    completedProjects: stats.completedProjects,
    pomodoroSessions: stats.pomodoroSessions,
    focusMinutes: stats.focusMinutes,
    activeDays: stats.activeDays,
    score: stats.score,
  };
  const unlockedCount = ACHIEVEMENTS.filter((a) => state.achievements.includes(a.id)).length;
  $('#achievements-count').textContent = `${unlockedCount} / ${ACHIEVEMENTS.length}`;

  grid.innerHTML = ACHIEVEMENTS.map((a) => {
    const unlocked = state.achievements.includes(a.id);
    const isNew = justUnlockedAchievements.has(a.id);
    return `
    <div class="achievement ${unlocked ? 'is-unlocked' : 'is-locked'}${isNew ? ' is-new' : ''}">
      <div class="achievement__medal">${a.medal}</div>
      <div class="achievement__body">
        <div class="achievement__name">${escapeHtml(a.name)}</div>
        <div class="achievement__desc">${escapeHtml(a.desc)}</div>
      </div>
      <span class="achievement__check">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
      </span>
    </div>`;
  }).join('');
  // Pop animation is consumed on the first render after unlocking.
  justUnlockedAchievements.clear();
}

/* ============================================================================
   21. EXPORT (PDF + CSV)
   ========================================================================== */
/** Trigger a client-side file download from a Blob. */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (value) => {
  const s = String(value == null ? '' : value).replace(/"/g, '""');
  return /[",\n;]/.test(s) ? `"${s}"` : s;
};

/** Export all data + statistics as a structured CSV file. */
function exportCSV() {
  const stats = computeStats();
  const lines = [];
  const row = (arr) => lines.push(arr.map(csvCell).join(';'));

  row(['TaskForge — Relatório de Produtividade']);
  row(['Gerado em', new Date().toLocaleString('pt-PT')]);
  row([]);

  row(['RESUMO EXECUTIVO']);
  row(['Métrica', 'Valor']);
  row(['Productivity Score', `${stats.score}/100`]);
  row(['Total de tarefas', stats.totalTasks]);
  row(['Tarefas concluídas', stats.completedTasks]);
  row(['Tarefas pendentes', stats.pendingTasks]);
  row(['Taxa de conclusão', `${Math.round(stats.completionRate * 100)}%`]);
  row(['Projetos ativos', stats.activeProjects]);
  row(['Projetos concluídos', stats.completedProjects]);
  row(['Sessões Pomodoro', stats.pomodoroSessions]);
  row(['Minutos de foco', stats.focusMinutes]);
  row(['Melhor dia da semana', stats.bestWeekday >= 0 ? WEEKDAYS[stats.bestWeekday] : '—']);
  row(['Projeto mais produtivo', stats.topProject ? stats.topProject.name : '—']);
  row(['Tendência semanal', `${stats.weeklyTrend}%`]);
  row(['Média diária', stats.dailyAverage]);
  row([]);

  row(['TAREFAS']);
  row(['Título', 'Prioridade', 'Estado', 'Projeto', 'Data limite', 'Criada', 'Concluída']);
  state.tasks.forEach((t) => {
    const project = state.projects.find((p) => p.id === t.projectId);
    row([
      t.title,
      PRIORITIES[t.priority]?.label || t.priority,
      STATUSES[t.status]?.label || t.status,
      project ? project.name : '',
      t.dueDate || '',
      t.createdAt ? formatDate(t.createdAt) : '',
      t.completedAt ? formatDate(t.completedAt) : '',
    ]);
  });
  row([]);

  row(['PROJETOS']);
  row(['Nome', 'Estado', 'Progresso', 'Total tarefas', 'Concluídas', 'Criado']);
  state.projects.forEach((p) => {
    const pTasks = state.tasks.filter((t) => t.projectId === p.id);
    const done = pTasks.filter((t) => t.status === 'done').length;
    row([
      p.name,
      PROJECT_STATUSES[p.status]?.label || p.status,
      `${projectProgress(p.id)}%`,
      pTasks.length,
      done,
      p.createdAt ? formatDate(p.createdAt) : '',
    ]);
  });

  // BOM for correct accent rendering in Excel.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `taskforge-relatorio-${dayKey(new Date())}.csv`);
  logActivity('report_export', 'Dados <b>CSV</b> exportados');
  refreshActivityFeed();
  toast('CSV exportado com sucesso', 'success');
  closeAllMenus();
}

/**
 * Export a polished, print-ready executive report and open the browser print
 * dialog (user can "Guardar como PDF"). No external libraries required.
 * Structure: cover page · executive summary · insights · recommendations ·
 * achievements · projects & tasks · final "Resumo e Recomendações" page.
 */
function exportPDF() {
  const stats = computeStats();
  const esc = escapeHtml;
  const rate = Math.round(stats.completionRate * 100);
  const hours = Math.floor(stats.focusMinutes / 60);
  const mins = stats.focusMinutes % 60;
  const focusLabel = hours ? `${hours}h ${mins}m` : `${mins}m`;
  const band = SCORE_MESSAGES.find((b) => stats.score >= b.min && stats.score <= b.max) || SCORE_MESSAGES[0];
  const level = getLevel(stats.score);
  const breakdown = computeScoreBreakdown();
  const insights = buildExecutiveInsights(stats);
  const recos = buildRecommendations(stats);
  const author = state.username ? state.username : 'Utilizador TaskForge';
  const now = new Date();
  const generated = now.toLocaleString('pt-PT');
  const coverDate = now.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
  const reportId = `TF-${dayKey(now).replace(/-/g, '')}-${String(stats.score).padStart(3, '0')}`;

  const TONE = { red: '#e11d48', amber: '#d97706', blue: '#2563eb', violet: '#7c3aed', green: '#16a34a' };

  const metric = (label, value, sub) => `
    <div class="m">
      <div class="m-label">${esc(label)}</div>
      <div class="m-value">${esc(String(value))}</div>
      ${sub ? `<div class="m-sub">${esc(sub)}</div>` : ''}
    </div>`;

  // Score composition bars (points achieved per weighted signal).
  const compositionRows = [
    { label: 'Tarefas concluídas', value: breakdown.tasks, max: SCORE_CONFIG.completedTasks.weight, color: '#2563eb' },
    { label: 'Projetos concluídos', value: breakdown.projects, max: SCORE_CONFIG.completedProjects.weight, color: '#7c3aed' },
    { label: 'Sessões Pomodoro', value: breakdown.pomodoro, max: SCORE_CONFIG.pomodoroSessions.weight, color: '#e11d48' },
    { label: 'Consistência diária', value: breakdown.consistency, max: SCORE_CONFIG.consistency.weight, color: '#16a34a' },
    { label: 'Taxa de conclusão', value: breakdown.rate, max: SCORE_CONFIG.completionRate.weight, color: '#d97706' },
  ].map((c) => `
    <div class="comp">
      <div class="comp__label">${esc(c.label)}</div>
      <div class="comp__track"><div class="comp__fill" style="width:${Math.round((c.value / c.max) * 100)}%;background:${c.color}"></div></div>
      <div class="comp__val">${c.value}<span>/${c.max}</span></div>
    </div>`).join('');

  const insightsList = insights.map((i) => `
    <li class="insight"><span class="insight__emoji">${i.emoji}</span><span class="insight__text">${i.text}</span></li>`).join('');

  const recosList = recos.slice(0, 6).map((r) => `
    <div class="reco-row">
      <span class="reco-dot" style="background:${TONE[r.tone] || '#2563eb'}"></span>
      <span class="reco-body">${r.text}</span>
    </div>`).join('');

  const actionPlan = recos.slice(0, 5).map((r, idx) => `
    <div class="action">
      <div class="action__num" style="background:${TONE[r.tone] || '#2563eb'}">${idx + 1}</div>
      <div class="action__body">
        <div class="action__title">${esc(r.title)}</div>
        <div class="action__text">${esc(r.plain)}</div>
      </div>
    </div>`).join('');

  const taskRows = state.tasks.slice(0, 40).map((t) => {
    const project = state.projects.find((p) => p.id === t.projectId);
    return `<tr>
      <td>${esc(t.title)}</td>
      <td>${esc(PRIORITIES[t.priority]?.label || t.priority)}</td>
      <td>${esc(STATUSES[t.status]?.label || t.status)}</td>
      <td>${esc(project ? project.name : '—')}</td>
    </tr>`;
  }).join('');

  const projectRows = state.projects.map((p) => {
    const pTasks = state.tasks.filter((t) => t.projectId === p.id);
    const done = pTasks.filter((t) => t.status === 'done').length;
    return `<tr>
      <td>${esc(p.name)}</td>
      <td>${esc(PROJECT_STATUSES[p.status]?.label || p.status)}</td>
      <td>${projectProgress(p.id)}%</td>
      <td>${done}/${pTasks.length}</td>
    </tr>`;
  }).join('');

  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements.includes(a.id));
  const achievementsList = unlocked.length
    ? unlocked.map((a) => `<span class="chip">${a.medal} ${esc(a.name)}</span>`).join('')
    : '<span class="muted">Ainda sem conquistas desbloqueadas.</span>';

  const assessment = stats.score >= 81 ? 'um desempenho de excelência, consistente e maduro'
    : stats.score >= 61 ? 'um desempenho forte, com boa cadência de execução'
    : stats.score >= 31 ? 'um desempenho sólido, com espaço claro para otimização'
    : 'um ponto de partida com margem significativa de melhoria';

  const html = `<!DOCTYPE html>
<html lang="pt"><head><meta charset="UTF-8"><title>TaskForge — Relatório Executivo de Produtividade</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  :root { --brand:#2563eb; --ink:#0f172a; --muted:#64748b; --line:#e2e8f0; }
  body { font-family:'Segoe UI',-apple-system,Arial,sans-serif; color:var(--ink); line-height:1.55; }
  .page { padding:46px 52px; position:relative; }
  .page + .page { page-break-before:always; }

  /* ---- Cover ---- */
  .cover { min-height:100vh; background:linear-gradient(150deg,#0b1e46 0%,#1e3a8a 45%,#2563eb 100%); color:#fff; padding:60px 56px; display:flex; flex-direction:column; page-break-after:always; }
  .cover__top { display:flex; align-items:center; gap:14px; }
  .cover__logo { width:52px; height:52px; border-radius:14px; background:rgba(255,255,255,.14); display:grid; place-items:center; border:1px solid rgba(255,255,255,.25); }
  .cover__logo svg { width:28px; height:28px; }
  .cover__brand { font-size:24px; font-weight:800; letter-spacing:-.02em; }
  .cover__eyebrow { font-size:11px; letter-spacing:.32em; text-transform:uppercase; opacity:.75; margin-top:2px; }
  .cover__center { margin-top:auto; margin-bottom:auto; }
  .cover__kicker { font-size:13px; letter-spacing:.28em; text-transform:uppercase; color:#93c5fd; font-weight:700; }
  .cover__title { font-size:46px; font-weight:800; letter-spacing:-.025em; margin-top:14px; max-width:16ch; line-height:1.05; }
  .cover__sub { font-size:16px; opacity:.82; margin-top:18px; max-width:52ch; }
  .cover__hero { display:flex; align-items:center; gap:28px; margin-top:44px; }
  .cover__ring { width:160px; height:160px; border-radius:50%; background:conic-gradient(#fff ${stats.score * 3.6}deg, rgba(255,255,255,.16) 0); display:grid; place-items:center; flex-shrink:0; }
  .cover__ring-inner { width:124px; height:124px; border-radius:50%; background:#0b1e46; display:grid; place-items:center; text-align:center; }
  .cover__ring-num { font-size:44px; font-weight:800; line-height:1; }
  .cover__ring-max { font-size:12px; opacity:.7; letter-spacing:.1em; }
  .cover__level { }
  .cover__level-tag { display:inline-flex; align-items:center; gap:8px; background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.28); border-radius:999px; padding:8px 16px; font-size:15px; font-weight:700; }
  .cover__level-msg { font-size:15px; opacity:.85; margin-top:12px; max-width:34ch; }
  .cover__foot { display:flex; justify-content:space-between; align-items:flex-end; border-top:1px solid rgba(255,255,255,.2); padding-top:22px; margin-top:44px; font-size:12px; }
  .cover__foot b { display:block; font-size:14px; margin-top:3px; font-weight:700; }
  .cover__foot .lbl { opacity:.65; letter-spacing:.08em; text-transform:uppercase; font-size:10px; }

  /* ---- Running header ---- */
  .rhead { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid var(--brand); padding-bottom:12px; margin-bottom:26px; }
  .rhead__brand { font-size:17px; font-weight:800; color:var(--brand); letter-spacing:-.02em; }
  .rhead__brand span { color:var(--ink); }
  .rhead__meta { font-size:11px; color:var(--muted); text-align:right; }

  /* ---- Section titles ---- */
  h2 { font-size:13px; text-transform:uppercase; letter-spacing:.08em; color:var(--brand); margin:30px 0 14px; display:flex; align-items:center; gap:10px; }
  h2::before { content:''; width:16px; height:3px; border-radius:2px; background:var(--brand); }
  h2:first-of-type { margin-top:6px; }
  .lead { font-size:14px; color:#334155; margin-bottom:20px; }
  .lead b { color:var(--ink); }

  /* ---- Metrics ---- */
  .metrics { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; }
  .m { border:1px solid var(--line); border-radius:12px; padding:15px 16px; background:#fbfdff; }
  .m-label { font-size:10.5px; color:var(--muted); font-weight:700; text-transform:uppercase; letter-spacing:.05em; }
  .m-value { font-size:23px; font-weight:800; margin-top:5px; letter-spacing:-.01em; }
  .m-sub { font-size:11px; color:#94a3b8; margin-top:3px; }

  /* ---- Score composition ---- */
  .comp { display:grid; grid-template-columns:150px 1fr 54px; align-items:center; gap:12px; margin-bottom:9px; }
  .comp__label { font-size:12px; color:#475569; font-weight:600; }
  .comp__track { height:9px; background:#eef2f7; border-radius:6px; overflow:hidden; }
  .comp__fill { height:100%; border-radius:6px; }
  .comp__val { font-size:12px; font-weight:700; text-align:right; }
  .comp__val span { color:#94a3b8; font-weight:600; }

  /* ---- Insights ---- */
  .insights { list-style:none; display:grid; gap:11px; }
  .insight { display:flex; gap:12px; align-items:flex-start; background:#f8fafc; border:1px solid var(--line); border-left:3px solid var(--brand); border-radius:10px; padding:12px 15px; }
  .insight__emoji { font-size:17px; line-height:1.3; }
  .insight__text { font-size:13px; color:#334155; }
  .insight__text b { color:var(--ink); }

  /* ---- Recommendations (inline) ---- */
  .recos { display:grid; gap:9px; }
  .reco-row { display:flex; gap:11px; align-items:flex-start; font-size:13px; color:#334155; }
  .reco-dot { width:9px; height:9px; border-radius:50%; margin-top:5px; flex-shrink:0; }
  .reco-body b { color:var(--ink); }

  /* ---- Tables ---- */
  table { width:100%; border-collapse:collapse; font-size:12px; margin-top:6px; }
  th { text-align:left; background:#f1f5f9; padding:9px 11px; font-size:10.5px; text-transform:uppercase; letter-spacing:.04em; color:#475569; }
  td { padding:8px 11px; border-bottom:1px solid #eef2f7; }
  tr:nth-child(even) td { background:#fbfdff; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; }
  .chip { background:#eff6ff; color:#1d4ed8; border:1px solid #dbeafe; border-radius:999px; padding:6px 13px; font-size:12px; font-weight:600; }
  .muted { color:#94a3b8; font-size:13px; }

  /* ---- Final page ---- */
  .conclusion { background:linear-gradient(135deg,#1e3a8a,#2563eb); color:#fff; border-radius:16px; padding:26px 30px; margin-bottom:24px; }
  .conclusion h3 { font-size:12px; text-transform:uppercase; letter-spacing:.14em; opacity:.8; margin-bottom:10px; }
  .conclusion p { font-size:15px; line-height:1.6; }
  .conclusion p b { font-weight:800; }
  .action { display:flex; gap:14px; align-items:flex-start; padding:14px 0; border-bottom:1px solid var(--line); }
  .action:last-child { border-bottom:none; }
  .action__num { width:28px; height:28px; border-radius:8px; color:#fff; font-weight:800; font-size:14px; display:grid; place-items:center; flex-shrink:0; }
  .action__title { font-size:14px; font-weight:800; color:var(--ink); }
  .action__text { font-size:12.5px; color:#475569; margin-top:2px; }
  .signoff { margin-top:30px; padding-top:18px; border-top:1px solid var(--line); display:flex; justify-content:space-between; align-items:flex-end; }
  .signoff__note { font-size:11px; color:#94a3b8; max-width:44ch; }
  .signoff__brand { text-align:right; }
  .signoff__brand b { font-size:15px; color:var(--brand); }
  .signoff__brand span { display:block; font-size:10px; color:#94a3b8; letter-spacing:.14em; text-transform:uppercase; margin-top:2px; }

  .foot { margin-top:30px; padding-top:13px; border-top:1px solid var(--line); font-size:10.5px; color:#94a3b8; text-align:center; letter-spacing:.02em; }
  @media print { .page { padding:32px 40px; } .cover { padding:48px 44px; } }
</style></head><body>

  <!-- ===================== COVER ===================== -->
  <section class="cover">
    <div class="cover__top">
      <div class="cover__logo">
        <svg viewBox="0 0 24 24" fill="none"><path d="M5 6h14M5 12h14M5 18h9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>
      </div>
      <div>
        <div class="cover__brand">TaskForge</div>
        <div class="cover__eyebrow">Productivity Intelligence</div>
      </div>
    </div>

    <div class="cover__center">
      <div class="cover__kicker">Relatório Executivo</div>
      <div class="cover__title">Relatório Executivo de Produtividade</div>
      <div class="cover__sub">Análise integrada de desempenho, foco e execução, com insights automáticos e recomendações inteligentes para o próximo ciclo.</div>

      <div class="cover__hero">
        <div class="cover__ring">
          <div class="cover__ring-inner">
            <div>
              <div class="cover__ring-num">${stats.score}</div>
              <div class="cover__ring-max">/ 100 SCORE</div>
            </div>
          </div>
        </div>
        <div class="cover__level">
          <div class="cover__level-tag">${level.emoji} Nível ${esc(level.name)}</div>
          <div class="cover__level-msg">${esc(band.text)}</div>
        </div>
      </div>
    </div>

    <div class="cover__foot">
      <div>
        <div class="lbl">Preparado para</div>
        <b>${esc(author)}</b>
      </div>
      <div>
        <div class="lbl">Data de emissão</div>
        <b>${esc(coverDate)}</b>
      </div>
      <div>
        <div class="lbl">Referência</div>
        <b>${esc(reportId)}</b>
      </div>
    </div>
  </section>

  <!-- ===================== ANALYSIS ===================== -->
  <section class="page">
    <div class="rhead">
      <div class="rhead__brand">Task<span>Forge</span></div>
      <div class="rhead__meta">Relatório Executivo de Produtividade<br>${esc(generated)}</div>
    </div>

    <h2>Resumo Executivo</h2>
    <p class="lead">Este relatório apresenta uma análise integrada do desempenho de <b>${esc(author)}</b>, com base em <b>${stats.totalTasks} tarefas</b>, <b>${stats.totalProjects} projetos</b> e <b>${stats.pomodoroSessions} sessões de foco</b>. O índice global de produtividade é de <b>${stats.score}/100</b>, correspondente ao nível <b>${esc(level.name)}</b>.</p>
    <div class="metrics">
      ${metric('Total de tarefas', stats.totalTasks, `${stats.completedTasks} concluídas`)}
      ${metric('Taxa de conclusão', rate + '%', `${stats.pendingTasks} pendentes`)}
      ${metric('Horas de foco', focusLabel, `${stats.pomodoroSessions} sessões`)}
      ${metric('Melhor projeto', stats.topProject ? stats.topProject.name : '—', stats.topProject ? stats.topProjectValue + ' tarefas' : 'sem dados')}
      ${metric('Melhor dia', stats.bestWeekday >= 0 ? WEEKDAYS[stats.bestWeekday] : '—', 'maior atividade')}
      ${metric('Evolução semanal', (stats.weeklyTrend > 0 ? '+' : '') + stats.weeklyTrend + '%', 'vs semana anterior')}
    </div>

    <h2>Composição do Productivity Score</h2>
    ${compositionRows}

    <h2>Insights Automáticos</h2>
    <ul class="insights">${insightsList}</ul>

    <h2>Recomendações Inteligentes</h2>
    <div class="recos">${recosList}</div>
  </section>

  <!-- ===================== DATA ===================== -->
  <section class="page">
    <div class="rhead">
      <div class="rhead__brand">Task<span>Forge</span></div>
      <div class="rhead__meta">Conquistas · Projetos · Tarefas</div>
    </div>

    <h2>Conquistas (${unlocked.length}/${ACHIEVEMENTS.length})</h2>
    <div class="chips">${achievementsList}</div>

    <h2>Projetos</h2>
    <table>
      <thead><tr><th>Nome</th><th>Estado</th><th>Progresso</th><th>Tarefas</th></tr></thead>
      <tbody>${projectRows || '<tr><td colspan="4" class="muted">Sem projetos.</td></tr>'}</tbody>
    </table>

    <h2>Tarefas</h2>
    <table>
      <thead><tr><th>Título</th><th>Prioridade</th><th>Estado</th><th>Projeto</th></tr></thead>
      <tbody>${taskRows || '<tr><td colspan="4" class="muted">Sem tarefas.</td></tr>'}</tbody>
    </table>
  </section>

  <!-- ===================== CONCLUSION ===================== -->
  <section class="page">
    <div class="rhead">
      <div class="rhead__brand">Task<span>Forge</span></div>
      <div class="rhead__meta">Conclusão do relatório</div>
    </div>

    <h2>Resumo e Recomendações</h2>
    <div class="conclusion">
      <h3>Síntese de desempenho</h3>
      <p>Com um Productivity Score de <b>${stats.score}/100</b> (nível <b>${esc(level.name)}</b>), ${esc(author)} demonstra ${assessment}. Foram concluídas <b>${rate}%</b> das tarefas e dedicadas <b>${focusLabel}</b> de foco em <b>${stats.pomodoroSessions}</b> sessões. As prioridades para o próximo ciclo estão detalhadas no plano de ação seguinte.</p>
    </div>

    <h2>Plano de Ação Prioritário</h2>
    <div class="actions">${actionPlan}</div>

    <div class="signoff">
      <div class="signoff__note">Relatório gerado automaticamente pela plataforma TaskForge com base nos dados de produtividade registados. Documento de uso interno.</div>
      <div class="signoff__brand">
        <b>TaskForge</b>
        <span>Build · Organize · Deliver</span>
      </div>
    </div>

    <div class="foot">TaskForge · Productivity Intelligence · ${esc(reportId)} · ${esc(generated)}</div>
  </section>

</body></html>`;

  const win = window.open('', '_blank');
  if (!win) {
    toast('Permite pop-ups para exportar o PDF', 'error');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  // Give the new document a moment to render before printing.
  setTimeout(() => { win.focus(); win.print(); }, 500);
  logActivity('report_export', 'Relatório executivo <b>PDF</b> exportado');
  refreshActivityFeed();
  toast('Relatório PDF gerado — usa "Guardar como PDF"', 'success');
  closeAllMenus();
}

/* ============================================================================
   22. PRODUCTIVITY INTELLIGENCE
       (Welcome · Daily Goals · Levels · Recommendations ·
        Weekly Comparison · Performance Timeline)
   ========================================================================== */

// Small icon set reused across the intelligence widgets.
const INTEL_ICONS = {
  warn: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-6M6 20V10M18 20V4"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg>',
  flame: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
};

/** Dynamic greeting widget personalized with the current data. */
function renderWelcome(stats) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 19 ? 'Boa tarde' : 'Boa noite';
  const avatar = hour < 12 ? '☀️' : hour < 19 ? '🌤️' : '🌙';
  $('#welcome-greeting').textContent = greeting + ',';
  $('#welcome-avatar').textContent = avatar;
  $('#welcome-name').textContent = state.username || 'Utilizador';

  const pendingLabel = stats.pendingTasks === 1 ? 'tarefa pendente' : 'tarefas pendentes';
  const projectLabel = stats.activeProjects === 1 ? 'projeto ativo' : 'projetos ativos';
  $('#welcome-summary').innerHTML =
    `Tens <b>${stats.pendingTasks}</b> ${pendingLabel}, ` +
    `<b>${stats.activeProjects}</b> ${projectLabel} e ` +
    `um Productivity Score de <b>${stats.score}</b>.`;

  const level = getLevel(stats.score);
  $('#welcome-level').innerHTML =
    `<span class="welcome__level-pill" style="background:${level.gradient}">
       <span class="lvl-emoji">${level.emoji}</span> ${level.name}
     </span>`;
}

/** Prompt the user to personalize their display name. */
function promptUsername() {
  const name = window.prompt('Como te chamas?', state.username || '');
  if (name === null) return; // cancelled
  const clean = name.trim().slice(0, 40);
  if (!clean) return;
  state.username = clean;
  saveUsername();
  renderWelcome(computeStats());
  updateUserChip();
  toast('Nome atualizado', 'success');
}

/** Automatic daily goals with live progress. */
function renderDailyGoals() {
  const { tasksToday, pomodorosToday } = todayCounts();
  const progress = { tasks: tasksToday, pomodoro: pomodorosToday };

  const rows = DAILY_GOALS.map((g) => {
    const raw = progress[g.id] || 0;
    const current = Math.min(raw, g.target);
    const done = raw >= g.target;
    const pct = Math.round((current / g.target) * 100);
    const icon = done
      ? '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
      : g.icon;
    return `
      <div class="goal ${done ? 'is-complete' : ''}">
        <div class="goal__head">
          <span class="goal__icon">${icon}</span>
          <span class="goal__label">${g.label}</span>
          <span class="goal__count">${current}/${g.target}</span>
        </div>
        <div class="goal__bar"><div class="goal__fill" data-w="${pct}"></div></div>
      </div>`;
  }).join('');

  const completed = DAILY_GOALS.filter((g) => (progress[g.id] || 0) >= g.target).length;
  const remaining = DAILY_GOALS.length - completed;
  $('#goals-badge').textContent = `${completed} / ${DAILY_GOALS.length}`;

  const summary = remaining === 0
    ? '<div class="goals-summary is-done">🎉 Objetivos do dia cumpridos!</div>'
    : `<div class="goals-summary">Faltam <b>${remaining}</b> ${remaining === 1 ? 'objetivo' : 'objetivos'} para completar o dia.</div>`;

  $('#daily-goals').innerHTML = rows + summary;

  requestAnimationFrame(() => {
    $$('#daily-goals .goal__fill').forEach((bar) => {
      bar.style.width = `${bar.dataset.w}%`;
    });
  });
}

/** Productivity level card with progress toward the next tier. */
function renderLevel(stats) {
  const level = getLevel(stats.score);
  const badge = $('#level-badge');
  badge.textContent = `${stats.score}/100`;
  badge.className = 'badge';
  badge.style.color = level.color;

  const nextMarkup = level.next
    ? `<div class="level-next">Faltam <b>${level.pointsToNext}</b> ${level.pointsToNext === 1 ? 'ponto' : 'pontos'} para <b style="color:${level.next.color}">${level.next.emoji} ${level.next.name}</b></div>`
    : '<div class="level-next is-max">🏆 Atingiste o nível máximo — Legend!</div>';

  $('#level-body').innerHTML = `
    <div class="level-hero">
      <div class="level-emoji" style="background:${level.gradient}">${level.emoji}</div>
      <div>
        <div class="level-hero__name" style="color:${level.color}">${level.name}</div>
        <div class="level-hero__sub">Nível ${level.index + 1} de ${PRODUCTIVITY_LEVELS.length} · ${level.min}–${level.max} pts</div>
      </div>
    </div>
    <div class="level-progress">
      <div class="level-progress__track">
        <div class="level-progress__fill" data-w="${level.progress}" style="background:${level.gradient}"></div>
      </div>
      <div class="level-progress__labels">
        <span>${level.name}</span>
        <span>${level.next ? level.next.name : 'Máximo'}</span>
      </div>
    </div>
    ${nextMarkup}`;

  requestAnimationFrame(() => {
    const fill = $('#level-body .level-progress__fill');
    if (fill) fill.style.width = `${fill.dataset.w}%`;
  });
}

/** Pick the active project that most needs attention (overdue / low progress). */
function pickProjectNeedingAttention() {
  const candidates = state.projects
    .filter((p) => p.status === 'active')
    .map((p) => {
      const pTasks = state.tasks.filter((t) => t.projectId === p.id);
      const pending = pTasks.filter((t) => t.status !== 'done').length;
      const overdue = pTasks.filter(
        (t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < new Date()
      ).length;
      return { p, pending, overdue, progress: projectProgress(p.id) };
    })
    .filter((x) => x.pending > 0);
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (b.overdue - a.overdue) || (a.progress - b.progress));
  return candidates[0].p;
}

/**
 * Build dynamic smart recommendations (data only) from the current stats.
 * Each item carries: tone, icon (dashboard), title + plain (executive PDF).
 * Reused by the dashboard widget and the executive PDF report.
 */
function buildRecommendations(stats) {
  const { pomodorosToday, tasksToday } = todayCounts();
  const level = getLevel(stats.score);
  const recos = [];

  if (stats.pendingTasks >= 5) {
    recos.push({
      tone: 'red', icon: INTEL_ICONS.warn, title: 'Priorizar tarefas pendentes',
      text: `Tens <b>${stats.pendingTasks} tarefas pendentes</b>. Prioriza as mais urgentes para aliviar a carga.`,
      plain: `Existem ${stats.pendingTasks} tarefas pendentes. Priorize as de maior urgência e prazo para reduzir a carga acumulada.`,
    });
  }
  if (pomodorosToday === 0) {
    recos.push({
      tone: 'amber', icon: INTEL_ICONS.clock, title: 'Aumentar sessões Pomodoro',
      text: 'Faz uma <b>sessão Pomodoro</b> para aumentar o teu Productivity Score.',
      plain: 'Ainda não há sessões de foco registadas hoje. Reserve blocos Pomodoro para elevar o foco e o Productivity Score.',
    });
  }
  if (level.next && level.pointsToNext <= 15) {
    recos.push({
      tone: 'violet', icon: INTEL_ICONS.trophy, title: `Alcançar o nível ${level.next.name}`,
      text: `Estás a <b>${level.pointsToNext} pontos</b> de alcançar o nível <b>${level.next.name}</b>.`,
      plain: `Faltam apenas ${level.pointsToNext} pontos para atingir o nível ${level.next.name}. Mantenha o ritmo atual para subir de patamar.`,
    });
  }
  const attention = pickProjectNeedingAttention();
  if (attention) {
    recos.push({
      tone: 'blue', icon: INTEL_ICONS.folder, title: 'Dar atenção a um projeto',
      text: `O projeto <b>"${escapeHtml(attention.name)}"</b> necessita de atenção.`,
      plain: `O projeto "${attention.name}" concentra tarefas por concluir ou em atraso e requer atenção prioritária.`,
    });
  }
  if (stats.totalTasks >= 4 && stats.completionRate < 0.4) {
    recos.push({
      tone: 'amber', icon: INTEL_ICONS.chart, title: 'Melhorar a taxa de conclusão',
      text: 'A tua <b>taxa de conclusão</b> está baixa. Foca-te em terminar o que já começaste.',
      plain: `A taxa de conclusão está em ${Math.round(stats.completionRate * 100)}%. Concentre esforços em finalizar tarefas iniciadas antes de abrir novas frentes.`,
    });
  }
  if (stats.activeDaysLast7 < 5) {
    recos.push({
      tone: 'violet', icon: INTEL_ICONS.flame, title: 'Melhorar a consistência diária',
      text: `Estiveste ativo <b>${stats.activeDaysLast7}/7 dias</b>. Mais consistência reforça o teu progresso.`,
      plain: `Registou atividade em ${stats.activeDaysLast7} dos últimos 7 dias. Uma cadência diária mais regular sustenta o crescimento do desempenho.`,
    });
  }
  const tasksGoalLeft = Math.max(0, 2 - tasksToday);
  if (tasksGoalLeft > 0) {
    recos.push({
      tone: 'blue', icon: INTEL_ICONS.check, title: 'Concluir o objetivo diário',
      text: `Completa mais <b>${tasksGoalLeft} ${tasksGoalLeft === 1 ? 'tarefa' : 'tarefas'}</b> para atingir o objetivo diário.`,
      plain: `Faltam ${tasksGoalLeft} ${tasksGoalLeft === 1 ? 'tarefa' : 'tarefas'} para cumprir o objetivo diário de produtividade.`,
    });
  }
  if (recos.length === 0) {
    recos.push({
      tone: 'green', icon: INTEL_ICONS.star, title: 'Manter o excelente ritmo',
      text: 'Excelente ritmo! Mantém a consistência e continua assim. 🎯',
      plain: 'Desempenho consistente e equilibrado. Mantenha a cadência atual e continue a monitorizar os indicadores.',
    });
  }
  return recos;
}

/** Dynamic smart recommendations rendered in the dashboard command centre. */
function renderRecommendations(stats) {
  const recos = buildRecommendations(stats);
  $('#recommendations').innerHTML = recos.slice(0, 4).map((r, idx) => `
    <div class="reco" style="animation-delay:${idx * 0.05}s">
      <span class="reco__icon reco__icon--${r.tone}">${r.icon}</span>
      <span class="reco__text">${r.text}</span>
    </div>`).join('');
}

/**
 * Automatic narrative insights (plain text) derived from the stats.
 * Used to give the executive PDF a "consulting analysis" feel.
 */
function buildExecutiveInsights(stats) {
  const rate = Math.round(stats.completionRate * 100);
  const hours = Math.floor(stats.focusMinutes / 60);
  const mins = stats.focusMinutes % 60;
  const focusLabel = hours ? `${hours}h ${mins}m` : `${mins} min`;
  const level = getLevel(stats.score);
  const insights = [];

  insights.push({
    emoji: level.emoji,
    text: `O desempenho global situa-se em <b>${stats.score}/100</b>, correspondente ao nível <b>${escapeHtml(level.name)}</b>${level.next ? ` — a ${level.pointsToNext} pontos de ${escapeHtml(level.next.name)}.` : ' — o patamar máximo.'}`,
  });

  if (stats.bestWeekday >= 0) {
    insights.push({
      emoji: '📅',
      text: `<b>${WEEKDAYS[stats.bestWeekday]}</b> é o dia de maior atividade, ideal para agendar o trabalho de maior exigência.`,
    });
  }

  insights.push({
    emoji: rate >= 60 ? '✅' : '⚠️',
    text: `A taxa de conclusão é de <b>${rate}%</b> (${stats.completedTasks} de ${stats.totalTasks} tarefas)${rate >= 60 ? ', um indicador saudável de execução.' : ', com margem para melhorar a finalização de tarefas.'}`,
  });

  if (stats.topProject) {
    insights.push({
      emoji: '📁',
      text: `O projeto <b>${escapeHtml(stats.topProject.name)}</b> lidera em execução, com ${stats.topProjectValue} ${stats.topProjectValue === 1 ? 'tarefa concluída' : 'tarefas concluídas'}.`,
    });
  }

  insights.push({
    emoji: '⏱️',
    text: `Foram acumulados <b>${focusLabel}</b> de foco em ${stats.pomodoroSessions} ${stats.pomodoroSessions === 1 ? 'sessão' : 'sessões'} Pomodoro.`,
  });

  const trendWord = stats.weeklyTrend > 0 ? 'subiu' : stats.weeklyTrend < 0 ? 'desceu' : 'manteve-se';
  insights.push({
    emoji: stats.weeklyTrend >= 0 ? '📈' : '📉',
    text: `A produtividade semanal <b>${trendWord}</b> ${stats.weeklyTrend !== 0 ? `<b>${Math.abs(stats.weeklyTrend)}%</b> ` : ''}face à semana anterior, com atividade em <b>${stats.activeDaysLast7}/7</b> dias.`,
  });

  return insights;
}

/** Weekly comparison — this week vs the previous week. */
function renderWeeklyComparison(stats) {
  const thisTasks = weekTasksCompleted(0);
  const lastTasks = weekTasksCompleted(7);
  const thisFocus = weekFocusMinutes(0);
  const lastFocus = weekFocusMinutes(7);
  const thisDays = weekActiveDays(stats.activityByDay, 0);
  const lastDays = weekActiveDays(stats.activityByDay, 7);
  const thisScore = Math.round(stats.thisWeek);
  const lastScore = Math.round(stats.lastWeek);

  const delta = (now, prev) => {
    if (prev === 0) return now > 0 ? 100 : 0;
    return Math.round(((now - prev) / prev) * 100);
  };
  const toHours = (m) => Math.round((m / 60) * 10) / 10;

  const items = [
    { icon: INTEL_ICONS.star, label: 'Score', now: `${thisScore}`, prev: `${lastScore} pts`, d: delta(thisScore, lastScore) },
    { icon: INTEL_ICONS.check, label: 'Tarefas', now: `${thisTasks}`, prev: `${lastTasks} concluídas`, d: delta(thisTasks, lastTasks) },
    { icon: INTEL_ICONS.clock, label: 'Horas de foco', now: `${toHours(thisFocus)}h`, prev: `${toHours(lastFocus)}h antes`, d: delta(thisFocus, lastFocus) },
    { icon: INTEL_ICONS.flame, label: 'Produtividade', now: `${thisDays}/7`, prev: `${lastDays}/7 dias`, d: delta(thisDays, lastDays) },
  ];

  $('#weekly-compare').innerHTML = items.map((it, idx) => {
    const t = trendMarkup(it.d);
    return `
      <div class="compare" style="animation-delay:${idx * 0.05}s">
        <div class="compare__head">${it.icon} ${it.label}</div>
        <div class="compare__value">${it.now}</div>
        <div class="compare__prev">Semana anterior: ${it.prev}</div>
        <span class="compare__delta ${t.cls}">${t.html}</span>
      </div>`;
  }).join('');
}

/** Build the chronological milestones for the performance timeline. */
function computeMilestones() {
  const list = [];

  const firstTask = [...state.tasks]
    .filter((t) => t.createdAt)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];
  list.push({
    emoji: '📝', title: 'Primeira tarefa',
    desc: firstTask ? escapeHtml(firstTask.title) : 'Cria a tua primeira tarefa',
    date: firstTask ? firstTask.createdAt : null,
    reached: !!firstTask,
  });

  const firstFocus = state.sessions
    .filter((s) => s.mode === 'focus')
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  list.push({
    emoji: '🍅', title: 'Primeira sessão Pomodoro',
    desc: firstFocus ? `${firstFocus.minutes} min de foco concentrado` : 'Completa a tua primeira sessão',
    date: firstFocus ? firstFocus.date : null,
    reached: !!firstFocus,
  });

  const achDates = Object.values(state.meta.achievements || {})
    .filter(Boolean)
    .sort((a, b) => new Date(a) - new Date(b));
  const firstAchEvent = [...state.activity]
    .filter((a) => a.type === 'achievement')
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  const hasAch = state.achievements.length > 0;
  const firstAchDate = achDates[0] || (firstAchEvent ? firstAchEvent.date : null);
  list.push({
    emoji: '🏅', title: 'Primeira conquista',
    desc: hasAch ? `${state.achievements.length} ${state.achievements.length === 1 ? 'conquista desbloqueada' : 'conquistas desbloqueadas'}` : 'Desbloqueia a tua primeira conquista',
    date: firstAchDate,
    reached: hasAch,
  });

  list.push({
    emoji: '🏆', title: 'Melhor score',
    desc: state.meta.bestScore ? `${state.meta.bestScore}/100 — nível ${getLevel(state.meta.bestScore).name}` : 'Continua a acumular pontos',
    date: state.meta.bestScoreDate,
    reached: state.meta.bestScore > 0,
    best: true,
  });

  return list;
}

/** Performance timeline of productivity milestones. */
function renderTimeline() {
  const container = $('#performance-timeline');
  const milestones = computeMilestones();

  // Chronological: dated reached first, then undated reached, then pending.
  milestones.sort((a, b) => {
    const rank = (m) => (m.reached ? (m.date ? 0 : 1) : 2);
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 0) return new Date(a.date) - new Date(b.date);
    return 0;
  });

  container.innerHTML = milestones.map((m, idx) => {
    const dateLabel = m.date ? formatDate(m.date) : (m.reached ? 'Concluído' : 'Pendente');
    const cls = m.best && m.reached ? 'is-best' : m.reached ? 'is-reached' : 'is-pending';
    return `
      <div class="timeline__item ${cls}" style="animation-delay:${idx * 0.06}s">
        <div class="timeline__marker">${m.emoji}</div>
        <div class="timeline__body">
          <div class="timeline__title">${m.title}</div>
          <div class="timeline__desc">${m.desc}</div>
        </div>
        <div class="timeline__date">${dateLabel}</div>
      </div>`;
  }).join('');
}

document.addEventListener('DOMContentLoaded', init);

