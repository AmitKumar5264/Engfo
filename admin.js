// ==================== ENGFO ADMIN — Neon DB + AI Generator ====================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCOItj1_f_4o5EWk7al405ohJq3JgOtjR8",
  authDomain: "engfo-efed1.firebaseapp.com",
  projectId: "engfo-efed1",
  storageBucket: "engfo-efed1.firebasestorage.app",
  messagingSenderId: "1060066364662",
  appId: "1:1060066364662:web:4c757d0fb3ac7e47bc30d7"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// ── State ──
let usersData = [];
let vocabData = [];
let quizData = [];
let previewData = null; // holds AI-generated preview before saving

// ==================== INIT ====================

document.addEventListener('DOMContentLoaded', async () => {
  onAuthStateChanged(auth, async (user) => {
    if (!user) { window.location.href = 'login.html'; return; }
    document.querySelector('.admin-name').textContent = user.displayName || user.email.split('@')[0];
    document.querySelector('.admin-avatar').textContent = (user.displayName || user.email).charAt(0).toUpperCase();
    await Promise.all([fetchUsers(), fetchVocab(), fetchQuiz()]);
    updateDashboard();
    updateTime();
    setInterval(updateTime, 1000);
  });
});

// ==================== API HELPERS ====================

async function fetchUsers() {
  try {
    const res = await fetch('/api/leaderboard');
    if (res.ok) {
      const data = await res.json();
      usersData = data.map(u => ({
        id: u.uid, name: u.displayName, email: u.email || '—',
        xp: u.xp, wordsKnown: u.wordsKnown, lessonsDone: u.lessonsDone,
        status: 'active', joined: new Date().toISOString()
      }));
    }
  } catch (e) { console.warn('Users fetch failed:', e); }
}

async function fetchVocab() {
  try {
    const res = await fetch('/api/content?type=vocab');
    if (res.ok) vocabData = await res.json();
  } catch (e) { console.warn('Vocab fetch failed:', e); }
}

async function fetchQuiz() {
  try {
    const res = await fetch('/api/content?type=quiz');
    if (res.ok) quizData = await res.json();
  } catch (e) { console.warn('Quiz fetch failed:', e); }
}

// ==================== DASHBOARD ====================

function updateDashboard() {
  document.getElementById('stat-users').textContent = usersData.length;
  document.getElementById('stat-vocab').textContent = vocabData.length;
  document.getElementById('stat-quizzes').textContent = quizData.length;
  const avgXp = usersData.length > 0
    ? Math.round(usersData.reduce((s, u) => s + u.xp, 0) / usersData.length) : 0;
  document.getElementById('stat-avg-xp').textContent = avgXp;

  const recentEl = document.getElementById('recent-users');
  if (usersData.length === 0) {
    recentEl.innerHTML = '<p class="empty-state">No users yet</p>';
  } else {
    recentEl.innerHTML = usersData.slice(0, 5).map(u => `
      <div class="user-item">
        <div>
          <div class="user-item-name">${u.name}</div>
          <div class="user-item-email">${u.email}</div>
        </div>
        <div class="user-item-name" style="color:var(--p2)">${u.xp} XP</div>
      </div>`).join('');
  }

  const totalCards = vocabData.reduce((s, v) => s + (v.cards?.length || 0), 0);
  const totalQs = quizData.reduce((s, q) => s + (q.questions?.length || 0), 0);
  document.getElementById('activity-vocab').textContent = totalCards;
  document.getElementById('activity-quizzes').textContent = totalQs;
  document.getElementById('activity-hours').textContent = (usersData.length * 0.4).toFixed(1);
  updateTopUsers();
}

function updateTopUsers() {
  const el = document.getElementById('top-users');
  const top = [...usersData].sort((a,b) => b.xp - a.xp).slice(0, 5);
  if (top.length === 0) { el.innerHTML = '<p class="empty-state">No user data</p>'; return; }
  el.innerHTML = top.map((u, i) => `
    <div class="leaderboard-entry">
      <div style="display:flex;align-items:center;flex:1">
        <div class="leaderboard-rank">${i+1}</div>
        <div class="leaderboard-info">
          <div class="leaderboard-name">${u.name}</div>
          <div class="leaderboard-xp">📖 ${u.wordsKnown} words</div>
        </div>
      </div>
      <div class="leaderboard-value">${u.xp} XP</div>
    </div>`).join('');
}

function updateTime() {
  const now = new Date();
  document.getElementById('time-display').textContent =
    `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}

// ==================== TABS ====================

window.switchTab = function(tabName) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`tab-${tabName}`).classList.add('active');
  event.target.closest('.nav-item').classList.add('active');
  if (tabName === 'users') loadUsers();
  else if (tabName === 'vocab') loadVocabSets();
  else if (tabName === 'quizzes') loadQuizSets();
  else if (tabName === 'analytics') updateTopUsers();
};

// ==================== USERS ====================

function loadUsers() {
  const tbody = document.getElementById('users-tbody');
  if (usersData.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7" class="empty-state">No users yet.</td></tr>';
    return;
  }
  tbody.innerHTML = usersData.map(u => `
    <tr>
      <td style="font-size:10px;color:var(--muted)">${u.id.substring(0,8)}...</td>
      <td>${u.name}</td>
      <td>${u.email}</td>
      <td style="color:var(--p2);font-weight:700">${u.xp}</td>
      <td>${new Date(u.joined).toLocaleDateString()}</td>
      <td><span class="status-badge active">active</span></td>
      <td><div class="action-buttons">
        <button class="btn-small" onclick="editUser('${u.id}')">Edit</button>
        <button class="btn-small danger" onclick="deleteUser('${u.id}')">Delete</button>
      </div></td>
    </tr>`).join('');
}

window.filterUsers = function() {
  const q = document.getElementById('user-search').value.toLowerCase();
  const filtered = usersData.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  const tbody = document.getElementById('users-tbody');
  tbody.innerHTML = filtered.map(u => `
    <tr>
      <td style="font-size:10px;color:var(--muted)">${u.id.substring(0,8)}...</td>
      <td>${u.name}</td><td>${u.email}</td>
      <td style="color:var(--p2);font-weight:700">${u.xp}</td>
      <td>${new Date(u.joined).toLocaleDateString()}</td>
      <td><span class="status-badge active">active</span></td>
      <td></td>
    </tr>`).join('') || '<tr><td colspan="7" class="empty-state">No results</td></tr>';
};

window.sortUsers = function() {
  const by = document.getElementById('user-sort').value;
  if (by === 'name') usersData.sort((a,b) => a.name.localeCompare(b.name));
  else if (by === 'xp') usersData.sort((a,b) => b.xp - a.xp);
  loadUsers();
};

window.openAddUserModal = () => showToast('ℹ️ Users sign up themselves via the app');
window.editUser = (id) => showToast('📝 Edit coming soon');
window.deleteUser = async (id) => {
  if (!confirm('Delete this user from the database?')) return;
  try {
    await fetch(`/api/user?uid=${id}`, { method: 'DELETE' });
    usersData = usersData.filter(u => u.id !== id);
    loadUsers(); updateDashboard();
    showToast('🗑️ User deleted');
  } catch(e) { showToast('❌ Delete failed'); }
};
window.updateUser = (e) => { e.preventDefault(); showToast('📝 Edit coming soon'); };

// ==================== VOCAB SETS ====================

function loadVocabSets() {
  const grid = document.getElementById('vocab-grid');
  if (vocabData.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px">
      <p style="color:var(--muted);margin-bottom:16px">No vocab sets yet. Generate some with AI! 🤖</p>
      <button class="btn btn-primary" onclick="openGenerateModal('vocab')">🤖 Generate with AI</button>
    </div>`;
    return;
  }
  grid.innerHTML = vocabData.map(v => `
    <div class="content-card">
      <h4>${v.name}</h4>
      <p>${v.description || ''}</p>
      <div class="content-card-tags">
        <span class="tag">${v.level}</span>
        <span class="tag">${v.cards?.length || 0} cards</span>
      </div>
      <div class="content-card-actions">
        <button class="btn-small danger" onclick="deleteVocab(${v.id})">Delete</button>
      </div>
    </div>`).join('');
}

window.filterVocab = function() {
  const q = document.getElementById('vocab-search').value.toLowerCase();
  const filtered = vocabData.filter(v => v.name.toLowerCase().includes(q));
  const grid = document.getElementById('vocab-grid');
  grid.innerHTML = filtered.map(v => `
    <div class="content-card">
      <h4>${v.name}</h4><p>${v.description || ''}</p>
      <div class="content-card-tags">
        <span class="tag">${v.level}</span>
        <span class="tag">${v.cards?.length || 0} cards</span>
      </div>
    </div>`).join('') || '<p class="empty-state">No results</p>';
};

window.deleteVocab = async (id) => {
  if (!confirm('Delete this vocab set?')) return;
  await fetch(`/api/content?type=vocab&id=${id}`, { method: 'DELETE' });
  await fetchVocab(); loadVocabSets(); updateDashboard();
  showToast('🗑️ Vocab set deleted');
};

window.openAddVocabModal = () => openGenerateModal('vocab');
window.addVocabCard = () => {};
window.removeVocabCard = () => {};
window.saveVocabSet = (e) => { e.preventDefault(); };
window.editVocab = () => showToast('📝 Edit coming soon');

// ==================== QUIZ SETS ====================

function loadQuizSets() {
  const grid = document.getElementById('quizzes-grid');
  if (quizData.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px">
      <p style="color:var(--muted);margin-bottom:16px">No quizzes yet. Generate some with AI! 🤖</p>
      <button class="btn btn-primary" onclick="openGenerateModal('quiz')">🤖 Generate with AI</button>
    </div>`;
    return;
  }
  grid.innerHTML = quizData.map(q => `
    <div class="content-card">
      <h4>${q.name}</h4>
      <p>${q.description || ''}</p>
      <div class="content-card-tags">
        <span class="tag">${q.topic}</span>
        <span class="tag">${q.questions?.length || 0} questions</span>
      </div>
      <div class="content-card-actions">
        <button class="btn-small danger" onclick="deleteQuiz(${q.id})">Delete</button>
      </div>
    </div>`).join('');
}

window.filterQuizzes = function() {
  const q = document.getElementById('quiz-search').value.toLowerCase();
  const filtered = quizData.filter(v => v.name.toLowerCase().includes(q));
  document.getElementById('quizzes-grid').innerHTML = filtered.map(q => `
    <div class="content-card"><h4>${q.name}</h4>
      <div class="content-card-tags">
        <span class="tag">${q.topic}</span>
        <span class="tag">${q.questions?.length || 0} questions</span>
      </div>
    </div>`).join('') || '<p class="empty-state">No results</p>';
};

window.deleteQuiz = async (id) => {
  if (!confirm('Delete this quiz?')) return;
  await fetch(`/api/content?type=quiz&id=${id}`, { method: 'DELETE' });
  await fetchQuiz(); loadQuizSets(); updateDashboard();
  showToast('🗑️ Quiz deleted');
};

window.openAddQuizModal = () => openGenerateModal('quiz');
window.addQuizQuestion = () => {};
window.removeQuizQuestion = () => {};
window.saveQuizSet = (e) => { e.preventDefault(); };
window.editQuiz = () => showToast('📝 Edit coming soon');

// ==================== AI GENERATOR ====================

window.openGenerateModal = openGenerateModal;
function openGenerateModal(type) {
  const isVocab = type === 'vocab';
  const existing = document.getElementById('ai-generate-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'ai-generate-modal';
  modal.className = 'modal active';
  modal.innerHTML = `
    <div class="modal-content modal-wide" style="max-width:680px">
      <div class="modal-header">
        <h2>🤖 AI Content Generator — ${isVocab ? 'Vocabulary Set' : 'Quiz Set'}</h2>
        <button class="close-btn" onclick="closeGenerateModal()">&times;</button>
      </div>
      <div class="modal-body">

        <div id="gen-form">
          <div class="form-group">
            <label>Topic / Subject *</label>
            <input type="text" id="gen-topic" placeholder="${isVocab ? 'e.g. Medical English, IELTS Vocabulary, Food & Cooking, Travel' : 'e.g. Present Perfect, Phrasal Verbs, Business English'}" />
          </div>
          <div class="form-group">
            <label>Set Name *</label>
            <input type="text" id="gen-name" placeholder="${isVocab ? 'e.g. Medical Vocabulary' : 'e.g. Present Perfect Quiz'}" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="form-group">
              <label>Difficulty Level</label>
              <select id="gen-level">
                <option value="beginner">Beginner</option>
                <option value="intermediate" selected>Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div class="form-group">
              <label>${isVocab ? 'Number of Words' : 'Number of Questions'}</label>
              <select id="gen-count">
                <option value="8">8</option>
                <option value="10" selected>10</option>
                <option value="15">15</option>
                <option value="20">20</option>
              </select>
            </div>
          </div>
          ${!isVocab ? `<div class="form-group">
            <label>Grammar Topic</label>
            <select id="gen-quiz-topic">
              <option value="tenses">Tenses</option>
              <option value="articles">Articles</option>
              <option value="prepositions">Prepositions</option>
              <option value="conditionals">Conditionals</option>
              <option value="modals">Modals</option>
              <option value="vocabulary">Vocabulary</option>
              <option value="phrasal-verbs">Phrasal Verbs</option>
              <option value="general">General</option>
            </select>
          </div>` : ''}
          <button class="btn btn-primary" onclick="generateContent('${type}')" id="gen-btn" style="width:100%;padding:14px;font-size:15px">
            ✨ Generate with AI
          </button>
        </div>

        <div id="gen-preview" style="display:none;margin-top:20px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <div style="font-size:14px;font-weight:700;color:var(--text)">Preview — Review before saving:</div>
            <button class="btn btn-secondary" onclick="regenerateContent('${type}')" style="font-size:12px;padding:6px 12px">🔄 Regenerate</button>
          </div>
          <div id="gen-preview-content" style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px"></div>
          <div style="display:flex;gap:10px;margin-top:16px;padding-top:16px;border-top:1px solid var(--border)">
            <button class="btn btn-secondary" onclick="closeGenerateModal()" style="flex:1">Cancel</button>
            <button class="btn btn-primary" onclick="saveGenerated('${type}')" style="flex:2;padding:12px">
              ✅ Save to App
            </button>
          </div>
        </div>

      </div>
    </div>`;
  document.body.appendChild(modal);
}

window.closeGenerateModal = function() {
  const modal = document.getElementById('ai-generate-modal');
  if (modal) modal.remove();
  previewData = null;
};

let genCooldownEnd = 0;

window.generateContent = async function(type) {
  const topic = document.getElementById('gen-topic').value.trim();
  const name = document.getElementById('gen-name').value.trim();
  const level = document.getElementById('gen-level').value;
  const count = parseInt(document.getElementById('gen-count').value);

  if (!topic || !name) { showToast('⚠️ Enter a topic and name first'); return; }

  // Check cooldown
  const now = Date.now();
  if (now < genCooldownEnd) {
    const secs = Math.ceil((genCooldownEnd - now) / 1000);
    showToast('⏳ Please wait ' + secs + ' more seconds');
    return;
  }

  const btn = document.getElementById('gen-btn');
  btn.textContent = '⏳ Generating...';
  btn.disabled = true;

  try {
    const body = { type, topic, level, count };
    if (type === 'quiz') body.topic = document.getElementById('gen-quiz-topic')?.value || 'general';

    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const result = await res.json();
    if (result.error && result.error.includes('Rate limit')) throw new Error('Rate limit hit — wait 60 seconds and try again'); if (!result.success) throw new Error(result.error);

    previewData = { type, name, level, topic: body.topic, data: result.data };
    showPreview(type, result.data);
    // Start 65 second cooldown (5 RPM = 1 per 12s, but be safe)
    genCooldownEnd = Date.now() + 65000;
    let secs = 65;
    const timer = setInterval(() => {
      secs--;
      if (secs <= 0) {
        clearInterval(timer);
        btn.textContent = '✨ Generate with AI';
        btn.disabled = false;
      } else {
        btn.textContent = '⏳ Wait ' + secs + 's before next generation';
        btn.disabled = true;
      }
    }, 1000);
  } catch (err) {
    const msg = err.message.includes('429') || err.message.includes('Rate limit') ? '⏳ Rate limit hit — wait 60 seconds and try again' : '❌ Generation failed: ' + err.message; showToast(msg);
    btn.textContent = '✨ Generate with AI';
    btn.disabled = false;
  }
};

window.regenerateContent = function(type) {
  document.getElementById('gen-preview').style.display = 'none';
  document.getElementById('gen-btn').click();
};

function showPreview(type, data) {
  const previewEl = document.getElementById('gen-preview');
  const contentEl = document.getElementById('gen-preview-content');
  previewEl.style.display = 'block';

  if (type === 'vocab') {
    contentEl.innerHTML = data.map((card, i) => `
      <div style="background:rgba(168,85,247,0.07);border:1px solid var(--border);border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:12px">
        <div style="background:var(--p);color:#fff;width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${i+1}</div>
        <div>
          <div style="font-weight:800;color:var(--text);font-size:14px">${card.w}</div>
          <div style="color:var(--p2);font-size:12px;font-weight:600;margin:2px 0">${card.t}</div>
          <div style="color:var(--muted);font-size:12px;font-style:italic">${card.e}</div>
        </div>
      </div>`).join('');
  } else {
    contentEl.innerHTML = data.map((q, i) => `
      <div style="background:rgba(168,85,247,0.07);border:1px solid var(--border);border-radius:10px;padding:12px 14px">
        <div style="font-weight:700;color:var(--text);font-size:13px;margin-bottom:8px">${i+1}. ${q.q}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
          ${q.o.map((opt, oi) => `
            <div style="font-size:12px;padding:5px 8px;border-radius:6px;${oi===q.a ? 'background:rgba(34,197,94,0.15);color:#86EFAC;font-weight:700' : 'color:var(--muted)'}">
              ${oi===q.a ? '✓' : '○'} ${opt}
            </div>`).join('')}
        </div>
      </div>`).join('');
  }
}

window.saveGenerated = async function(type) {
  if (!previewData) return;
  const btn = event.target;
  btn.textContent = 'Saving...';
  btn.disabled = true;

  try {
    const body = type === 'vocab'
      ? { name: previewData.name, description: `AI generated · ${previewData.level}`, level: previewData.level, cards: previewData.data }
      : { name: previewData.name, description: `AI generated · ${previewData.level}`, topic: previewData.topic, questions: previewData.data };

    const res = await fetch(`/api/content?type=${type}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) throw new Error('Save failed');

    closeGenerateModal();
    if (type === 'vocab') { await fetchVocab(); loadVocabSets(); }
    else { await fetchQuiz(); loadQuizSets(); }
    updateDashboard();
    showToast(`✅ ${type === 'vocab' ? 'Vocab set' : 'Quiz'} saved to app!`);
  } catch (err) {
    showToast('❌ Save failed: ' + err.message);
    btn.textContent = '✅ Save to App';
    btn.disabled = false;
  }
};

// ==================== MODALS ====================

window.openModal = (id) => document.getElementById(id).classList.add('active');
window.closeModal = (id) => document.getElementById(id).classList.remove('active');

document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal')) e.target.classList.remove('active');
});

// ==================== UTILS ====================

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}
window.showToast = showToast;

window.handleAdminLogout = async function() {
  if (confirm('Exit admin panel?')) {
    await signOut(auth);
    window.location.href = 'landing.html';
  }
};

// Initial loads
loadUsers();
loadVocabSets();
loadQuizSets();

// Add AI Generate buttons to the page header buttons
document.addEventListener('DOMContentLoaded', () => {
  // Will be handled by openAddVocabModal and openAddQuizModal redirecting to generator
});