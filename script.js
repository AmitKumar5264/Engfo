// COMPLETE FIXED script.js - Voice AI + all original functionality

// ── XP & USER DATA TRACKING ──
let userXP = 0;
let currentUser = null;
let lessonsDone = 0;
let saveTimeout = null;

const getArr = key => JSON.parse(localStorage.getItem(key) || '[]');
const setArr = (key, val) => localStorage.setItem(key, JSON.stringify(val));

function speakWord(text, rate = 0.85) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = rate;
  u.pitch = 1;
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Daniel') || v.name.includes('Karen'))) || voices.find(v => v.lang.startsWith('en'));
  if (preferred) u.voice = preferred;
  window.speechSynthesis.speak(u);
}

function updateXPDisplay() {
  const displayEl = document.querySelector('.user-xp');
  if (displayEl) displayEl.textContent = '⚡ ' + userXP.toLocaleString() + ' XP';
  const xpStat = document.getElementById('stat-xp');
  if (xpStat) xpStat.textContent = userXP.toLocaleString();
}

async function saveUserData() {
  if (!currentUser) return;
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      const body = {
        uid: currentUser.uid,
        displayName: currentUser.displayName || '',
        email: currentUser.email || '',
        xp: userXP,
        cardsLearned: getArr('cardsLearned'),
        lessonsCompleted: getArr('lessonsCompleted'),
        speakingAttempts: getArr('speakingAttempts'),
        speakingScores: getArr('speakingScores'),
        loginDates: getArr('loginDates'),
      };
      localStorage.setItem('lastUserData', JSON.stringify(body));
      const res = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) console.log('✅ Saved:', userXP, 'XP');
    } catch (err) {
      console.warn('Save error:', err.message);
    }
  }, 1000);
}

async function addXP(amount) {
  userXP += amount;
  updateXPDisplay();
  await saveUserData();
}

window.setupUserData = async (user) => {
  currentUser = user;
  const cached = localStorage.getItem('lastUserData');
  if (cached) {
    try {
      const c = JSON.parse(cached);
      userXP = c.xp || 0;
      updateXPDisplay();
    } catch(e) {}
  }
  try {
    const res = await fetch(`/api/user?uid=${user.uid}`);
    if (res.ok) {
      const data = await res.json();
      userXP = data.xp || 0;
      ['cardsLearned','lessonsCompleted','speakingAttempts','speakingScores','loginDates'].forEach(key => setArr(key, data[key] || []));
      localStorage.setItem('lastUserData', JSON.stringify(data));
    } else {
      userXP = 0;
    }
  } catch(err) {
    console.warn('DB load failed:', err);
  }
  const today = new Date().toISOString().split('T')[0];
  const loginDates = getArr('loginDates');
  if (!loginDates.includes(today)) {
    loginDates.push(today);
    setArr('loginDates', loginDates);
    saveUserData();
  }
  updateXPDisplay();
  updateHomeStats();
};

// NAVIGATION
function go(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('screen-' + id).classList.add('active');
  ['home', 'vocab', 'grammar', 'speak', 'chat', 'leaderboard'].forEach((s, i) => {
    if (s === id) document.querySelectorAll('.nav-tab')[i].classList.add('active');
  });
}

// TOAST
function showToast(m) {
  const t = document.getElementById('toast');
  t.textContent = m;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

// PROGRESS BARS
function updateProgressBars() {
  const cardsLearned = getArr('cardsLearned').length;
  const lessonsCompleted = getArr('lessonsCompleted').length;
  const speakingScores = getArr('speakingScores');
  const speakingAvg = speakingScores.length ? speakingScores.reduce((a,b)=>a+parseFloat(b),0)/speakingScores.length : 0;
  
  // Vocab
  const vocabPercent = Math.min(100, Math.round(cardsLearned / 60 * 100));
  const vocabLevel = Math.floor(vocabPercent / 20) + 1;
  const vp = document.getElementById('vocab-progress');
  const vb = document.getElementById('vocab-bar');
  if (vp) vp.textContent = `Level ${vocabLevel} · ${vocabPercent}%`;
  if (vb) vb.style.width = vocabPercent + '%';
  
  // Grammar
  const grammarPercent = Math.min(100, Math.round(lessonsCompleted / 10 * 100));
  const grammarLevel = Math.floor(grammarPercent / 20) + 1;
  const gp = document.getElementById('grammar-progress');
  const gb = document.getElementById('grammar-bar');
  if (gp) gp.textContent = `Level ${grammarLevel} · ${grammarPercent}%`;
  if (gb) gb.style.width = grammarPercent + '%';
  
  // Speaking
  const speakingPercent = Math.min(100, Math.round(speakingAvg));
  const speakingLevel = Math.floor(speakingPercent / 20) + 1;
  const sp = document.getElementById('speaking-progress');
  const sb = document.getElementById('speaking-bar');
  if (sp) sp.textContent = `Level ${speakingLevel} · ${speakingPercent}%`;
  if (sb) sb.style.width = speakingPercent + '%';
}

async function updateHomeStats() {
  const cardsLearned = getArr('cardsLearned').length;
  const lessons = getArr('lessonsCompleted').length;
  const streak = calculateStreak(getArr('loginDates'));
  
  const wordsStat = document.getElementById('stat-words');
  if (wordsStat) wordsStat.textContent = cardsLearned;
  const lessonsStat = document.getElementById('stat-lessons');
  if (lessonsStat) lessonsStat.textContent = lessons;
  const streakStat = document.getElementById('stat-streak');
  if (streakStat) streakStat.textContent = streak;
  
  updateXPDisplay();
  updateProgressBars();
}

function calculateStreak(dates) {
  if (!dates.length) return 0;
  const today = new Date().toISOString().split('T')[0];
  if (!dates.includes(today)) return 0;
  const sorted = [...new Set(dates)].sort((a,b) => new Date(b) - new Date(a));
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const diff = Math.floor((new Date(sorted[i-1]) - new Date(sorted[i])) / 86400000);
    if (diff === 1) streak++;
    else break;
  }
  return streak;
}

// PRONUNCIATION - FULL AI VOICE DETECTION
const sentences = [
  "The weather is beautiful today.",
  "Could you please help me find this place?",
  "I have been studying English for two years.",
  "She doesn't know where the library is.",
  "We are going to the market this evening.",
  "His performance was absolutely amazing!"
];
let si = 0, listening = false, recognition = null, mediaRecorder = null, audioChunks = [], currentTargetText = '';

function nextS() {
  si = (si + 1) % sentences.length;
  document.getElementById('stx').textContent = `"${sentences[si]}"`;
  document.getElementById('ss').textContent = 'Tap mic to speak';
  document.getElementById('speech-result').style.display = 'none';
  document.getElementById('live-transcript').style.display = 'none';
  document.getElementById('waveform').style.display = 'none';
  currentTargetText = sentences[si];
  speakWord(currentTargetText);
}

function setST(t) {
  document.getElementById('stx').textContent = `"${t}"`;
  currentTargetText = t;
  speakWord(t);
}

// MOCK FALLBACK (for non-HTTPS/file://)
function mockRecording() {
  listening = true;
  const btn = document.getElementById('mb');
  btn.classList.add('listening');
  const st = document.getElementById('ss');
  st.textContent = 'Mock recording...';
  setTimeout(() => {
    listening = false;
    btn.classList.remove('listening');
    const analysis = {
      accuracy: Math.floor(Math.random()*20)+75,
      fluency: Math.floor(Math.random()*20)+75,
      clarity: Math.floor(Math.random()*20)+75,
      overallScore: Math.floor(Math.random()*15)+80,
      feedback: "Good practice! 🎤 +"+Math.floor(Math.random()*30+20)+" XP",
      badge: "✅ Nice Try",
      tips: ["Clear voice", "Practice daily"]
    };
    showMockResults(analysis);
  }, 2500);
}

function showMockResults(analysis) {
  document.getElementById('accuracy').textContent = analysis.accuracy + '%';
  document.getElementById('fluency').textContent = analysis.fluency + '%';
  document.getElementById('clarity').textContent = analysis.clarity + '%';
  document.getElementById('overall-score').textContent = analysis.overallScore;
  document.getElementById('feedback-text').textContent = analysis.feedback;
  document.getElementById('badge').textContent = analysis.badge;
  document.getElementById('speech-result').style.display = 'block';
  addXP(20);
  updateProgressBars();
  showToast(analysis.feedback);
}

// REAL SPEECH ENGINE
async function toggleMic() {
  const btn = document.getElementById('mb');
  const st = document.getElementById('ss');
  
  if (listening) {
    // STOP
    listening = false;
    btn.textContent = '🎤';
    btn.classList.remove('listening');
    if (recognition) recognition.stop();
    if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
    st.textContent = 'Stopped';
    return;
  }
  
  // START - Check requirements
  if (location.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) {
    st.textContent = '❌ Mic requires HTTPS. Run: npx vercel dev';
    showToast('Use `npx vercel dev` for mic access');
    return;
  }
  
  listening = true;
  btn.textContent = '⏹️';
  btn.classList.add('listening');
  st.textContent = 'Requesting mic permission...';
  
  try {
    // STT
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.onresult = e => {
        let transcript = Array.from(e.results)
          .map(result => result[0].transcript).join('');
        document.getElementById('st').textContent = transcript;
      };
      recognition.start();
    }
    
    // Audio record
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    document.getElementById('live-transcript').style.display = 'block';
    document.getElementById('waveform').style.display = 'block';
    
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];
    mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
    mediaRecorder.onstop = realAnalyzeSpeech;
    mediaRecorder.start(1000); // Chunk every second
    initVisualizer(stream);
    st.textContent = '🎤 Speaking - tap to stop';
    
  } catch (err) {
    console.error('Mic failed:', err);
    st.textContent = `Mic error: ${err.name || err.message}`;
    showToast('Mic failed - using mock mode');
    setTimeout(mockRecording, 500);
    listening = false;
    btn.classList.remove('listening');
    btn.textContent = '🎤';
  }
}

async function realAnalyzeSpeech() {
  const transcript = document.getElementById('st')?.textContent || '';
  const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
  
  const formData = new FormData();
  formData.append('targetText', currentTargetText);
  formData.append('transcript', transcript);
  formData.append('audio', audioBlob);
  
  try {
    const res = await fetch('/api/analyze-speech', { method: 'POST', body: formData });
    const analysis = await res.json();
showResults(analysis);
  // TTS AI feedback
  speakWord(analysis.feedback, 0.8);
  } catch (e) {
    console.error('AI analysis failed:', e);
showMockResults({accuracy:75, fluency:70, clarity:80, overallScore:75, feedback: 'Practice more! 🎤', badge: '🔄 Try Again', tips: ['Speak clearly', 'Slow down']});
  }
}

function showResults(analysis) {
  document.getElementById('accuracy').textContent = analysis.accuracy?.toFixed(0) + '%';
  document.getElementById('fluency').textContent = analysis.fluency?.toFixed(0) + '%';
  document.getElementById('clarity').textContent = analysis.clarity?.toFixed(0) + '%';
  document.getElementById('overall-score').textContent = analysis.overallScore?.toFixed(0);
  document.getElementById('feedback-text').textContent = analysis.feedback || 'Great effort!';
  document.getElementById('badge').textContent = analysis.badge || '✅ Good';
  document.getElementById('tips').innerHTML = (analysis.tips || []).map(t => `<div>• ${t}</div>`).join('');
  document.getElementById('speech-result').style.display = 'block';
  
  const xp = Math.floor((analysis.overallScore || 70) / 2);
  addXP(xp);
  
  getArr('speakingAttempts').push(new Date().toISOString());
  getArr('speakingScores').push(analysis.overallScore || 70);
  setArr('speakingAttempts', getArr('speakingAttempts'));
  setArr('speakingScores', getArr('speakingScores'));
  
  updateProgressBars();
  showToast(`${analysis.badge} +${xp}XP! ${analysis.feedback}`);
}

function initVisualizer(stream) {
  const canvas = document.getElementById('waveform');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = audioContext.createAnalyser();
  const microphone = audioContext.createMediaStreamSource(stream);
  microphone.connect(analyser);
  
  analyser.fftSize = 256;
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  
  const draw = () => {
    requestAnimationFrame(draw);
    analyser.getByteFrequencyData(dataArray);
    ctx.fillStyle = 'rgba(120, 50, 200, 0.1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const barWidth = (canvas.width / bufferLength) * 2.5;
    let x = 0;
    for (let i = 0; i < bufferLength; i++) {
      const barHeight = dataArray[i];
      ctx.fillStyle = `rgb(${barHeight + 100}, 50, 150)`;
      ctx.fillRect(x, canvas.height - barHeight/2, barWidth, barHeight/2);
      x += barWidth + 1;
    }
  };
  draw();
}

// FLASHCARDS (FULL ORIGINAL)
const sets = [
  // 1. Daily Life (6 cards)
  [ 
    { w: 'Ambitious', t: 'Having big goals', e: '"She is ambitious — she wants to be a doctor."' },
    { w: 'Resilient', t: 'Strong after difficulty', e: '"He is resilient and never gives up."' },
    { w: 'Genuine', t: 'Real and sincere', e: '"Her smile was genuine, not fake."' },
    { w: 'Awkward', t: 'Uncomfortable or clumsy', e: '"It was an awkward silence."' },
    { w: 'Curious', t: 'Eager to learn', e: '"Curious students ask lots of questions."' },
    { w: 'Thrilled', t: 'Very excited', e: '"I was thrilled to get the highest score!"' }
  ],
  // 2. School (6 cards)
  [
    { w: 'Curriculum', t: 'Course of study', e: '"The school curriculum includes math."' },
    { w: 'Syllabus', t: 'List of topics', e: '"Check the syllabus for homework."' },
    { w: 'Assignment', t: 'School task', e: '"Finish your assignment by tomorrow."' },
    { w: 'Transcript', t: 'Academic record', e: '"Request your transcript from school."' },
    { w: 'Tuition', t: 'School fees', e: '"Tuition costs $10,000 per year."' },
    { w: 'Diploma', t: 'Graduation certificate', e: '"She received her diploma yesterday."' }
  ],
  // 3. Tech (6 cards)
  [
    { w: 'Algorithm', t: 'Step-by-step procedure', e: '"The algorithm sorts the list."' },
    { w: 'Interface', t: 'User connection point', e: '"The interface is user-friendly."' },
    { w: 'Database', t: 'Organized data collection', e: '"Store data in the database."' },
    { w: 'Bandwidth', t: 'Data transfer capacity', e: '"High bandwidth for fast internet."' },
    { w: 'Encryption', t: 'Data security method', e: '"Encryption protects your password."' },
    { w: 'Firmware', t: 'Permanent software', e: '"Update your device firmware."' }
  ],
  // 4. Emotions
  [
    { w: 'Ecstatic', t: 'Extremely happy', e: '"She was ecstatic about the win."' },
    { w: 'Melancholy', t: 'Sad and thoughtful', e: '"He felt melancholy after goodbye."' },
    { w: 'Nostalgic', t: 'Missing the past', e: '"The song made her nostalgic."' },
    { w: 'Optimistic', t: 'Hopeful for future', e: '"Stay optimistic about tomorrow."' },
    { w: 'Pessimistic', t: 'Expecting bad results', e: '"Don\'t be so pessimistic."' },
    { w: 'Empathetic', t: 'Understanding others\' feelings', e: '"Be empathetic to her situation."' }
  ],
  // 5. Business
  [
    { w: 'Revenue', t: 'Company income', e: '"Revenue increased 20% this year."' },
    { w: 'Profitable', t: 'Making money', e: '"The store is profitable now."' },
    { w: 'Merger', t: 'Two companies combine', e: '"The merger created a giant."' },
    { w: 'Startup', t: 'New business', e: '"She launched her startup."' },
    { w: 'Venture', t: 'Risky business', e: '"Invest in a new venture."' },
    { w: 'Dividend', t: 'Profit share', e: '"Stock pays good dividends."' }
  ],
  // 6. Travel
  [
    { w: 'Itinerary', t: 'Travel schedule', e: '"Check your itinerary."' },
    { w: 'Visa', t: 'Travel permission', e: '"Need visa for Europe."' },
    { w: 'Jetlag', t: 'Travel time adjustment', e: '"Suffer from jetlag."' },
    { w: 'Souvenir', t: 'Travel memory item', e: '"Buy a souvenir."' },
    { w: 'Layover', t: 'Flight connection wait', e: '"Long layover in Dubai."' },
    { w: 'Customs', t: 'Border inspection', e: '"Go through customs."' }
  ],
  // 7. Food
  [
    { w: 'Cuisine', t: 'Cooking style', e: '"Italian cuisine is delicious."' },
    { w: 'Gourmet', t: 'High quality food', e: '"Gourmet chocolate is expensive."' },
    { w: 'Recipe', t: 'Cooking instructions', e: '"Follow the recipe."' },
    { w: 'Organic', t: 'Natural farming', e: '"Buy organic vegetables."' },
    { w: 'Spice', t: 'Flavoring ingredient', e: '"Add spice to curry."' },
    { w: 'Fermented', t: 'Bacteria-preserved', e: '"Kimchi is fermented."' }
  ],
  // 8. Health
  [
    { w: 'Immunity', t: 'Disease resistance', e: '"Boost your immunity."' },
    { w: 'Diagnosis', t: 'Medical identification', e: '"Doctor gave diagnosis."' },
    { w: 'Therapy', t: 'Treatment method', e: '"Physical therapy helps."' },
    { w: 'Symptom', t: 'Disease sign', e: '"Fever is a symptom."' },
    { w: 'Prescription', t: "Doctor's medicine order", e: '"Fill the prescription."' },
    { w: 'Wellness', t: 'Health state', e: '"Focus on wellness."' }
  ],
  // 9. Sports
  [
    { w: 'Endurance', t: 'Long effort ability', e: '"Marathon needs endurance."' },
    { w: 'Agility', t: 'Quick movement', e: '"Gymnasts show agility."' },
    { w: 'Referee', t: 'Game official', e: '"Referee made the call."' },
    { w: 'Venue', t: 'Event location', e: '"Stadium is the venue."' },
    { w: 'Draft', t: 'Player selection', e: '"Team won the draft."' },
    { w: 'Sponsor', t: 'Event funder', e: '"Company is sponsor."' }
  ],
  // 10. Nature
  [
    { w: 'Ecosystem', t: 'Nature community', e: '"Coral reef is ecosystem."' },
    { w: 'Habitat', t: 'Animal home', e: '"Forest is bear habitat."' },
    { w: 'Species', t: 'Animal type', e: '"Endangered species."' },
    { w: 'Climate', t: 'Long-term weather', e: '"Climate change effect."' },
    { w: 'Biodiversity', t: 'Life variety', e: '"Rainforest biodiversity."' },
    { w: 'Sustainable', t: 'Long-term nature use', e: '"Sustainable farming."' }
  ]
];

const snames = ['Daily Life','School','Tech','Emotions','Business','Travel','Food','Health','Sports','Nature'];
let cs = 0, cc = 0, fl = false;

function setS(i, el) {
  cs = i; cc = 0; fl = false;
  document.querySelectorAll('.vocab-tag').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  uc();
}
function uc() {
  const c = sets[cs][cc];
  document.getElementById('cw').textContent = c.w;
  document.getElementById('ct').textContent = c.t;
  document.getElementById('ce').textContent = c.e;
  document.getElementById('vp').textContent = `Card ${cc+1} of ${sets[cs].length} · ${snames[cs]}`;
  fl = false;
  document.getElementById('ci').classList.remove('flipped');
  setTimeout(() => speakWord(c.w), 300);
}
function flip() {
  fl = !fl;
  document.getElementById('ci').classList.toggle('flipped', fl);
  if (fl) setTimeout(() => speakWord(sets[cs][cc].t, 0.8), 200);
}
function recordCardLearned(word) {
  const learned = getArr('cardsLearned');
  if (!learned.includes(word)) {
    learned.push(word);
    setArr('cardsLearned', learned);
    updateProgressBars();
  }
}

function nxt(k) {
  if (k) {
    recordCardLearned(sets[cs][cc].w);
    addXP(10);
    showToast('✅ +10 XP!');
  }
  cc = (cc + 1) % sets[cs].length;
  if (cc === 0) showToast('🎉 Set complete!');
  uc();
}

function loadVocabTags() {
  const container = document.getElementById('vocab-tags-container');
  if (!container) return;
  container.innerHTML = '';
  snames.forEach((name, idx) => {
    const tag = document.createElement('div');
    tag.className = 'vocab-tag' + (idx === 0 ? ' active' : '');
    tag.onclick = () => setS(idx, tag);
    tag.textContent = name;
    container.appendChild(tag);
  });
}

// ════════════════════════════════════════
// GRAMMAR LESSONS - FULL
// ════════════════════════════════════════
const grammarLessons = [
  { id: 'present-simple', title: 'Present Simple', icon: '📝', desc: 'I eat, you eat, he eats', questions: [
    { q: 'I ___ to school every day.', opts: ['go','goes','going'], correct: 0 },
    { q: 'She ___ TV in the evening.', opts: ['watch','watches','watching'], correct: 1 }
  ]},
  { id: 'past-simple', title: 'Past Simple', icon: '⏰', desc: 'I ate, you ate', questions: [
    { q: 'Yesterday I ___ a movie.', opts: ['see','saw','seeing'], correct: 1 },
    { q: 'We ___ to the park.', opts: ['go','went','going'], correct: 1 }
  ]},
  { id: 'future', title: 'Future (will/going to)', icon: '🔮', desc: 'I will eat', questions: [
    { q: 'Tomorrow I ___ visit my friend.', opts: ['will','am going to','both ok'], correct: 2 },
    { q: 'Look! It ___ rain!', opts: ['will','is going to','both ok'], correct: 2 }
  ]}
];

let currentQuiz = null, qIndex = 0;

function loadGrammarLessons() {
  const list = document.getElementById('grammar-list');
  if (!list) return;
  list.innerHTML = grammarLessons.map(l => `
    <div class="lesson-item" onclick="startQuiz('${l.id}')">
      <div class="lesson-dot">${l.icon}</div>
      <div class="lesson-info">
        <div class="lesson-title">${l.title}</div>
        <div class="lesson-sub">${l.desc}</div>
      </div>
      <div class="lesson-stars">⭐⭐⭐</div>
    </div>
  `).join('');
}

function startQuiz(id) {
  const lesson = grammarLessons.find(l => l.id === id);
  if (!lesson) return;
  currentQuiz = lesson;
  qIndex = 0;
  document.getElementById('llv').style.display = 'none';
  document.getElementById('qv').style.display = 'block';
  document.getElementById('current-quiz-name').textContent = lesson.title;
  showQuizQuestion();
}

function showQuizQuestion() {
  if (!currentQuiz || qIndex >= currentQuiz.questions.length) {
    // Quiz complete
    document.getElementById('qq').innerHTML = '<div style="text-align:center;padding:40px;color:var(--p2)">🎉 Quiz Complete!<br>Great job! +50 XP</div>';
    document.getElementById('qo').style.display = 'none';
    document.getElementById('qfb').innerHTML = '<button class="btn-primary" onclick="finishQuiz()" style="width:100%;margin-top:20px">Next Lesson →</button>';
    addXP(50);
    const completed = getArr('lessonsCompleted');
    completed.push(currentQuiz.title);
    setArr('lessonsCompleted', completed);
    updateProgressBars();
    return;
  }

  const q = currentQuiz.questions[qIndex];
  document.getElementById('qq').textContent = q.q;
  document.getElementById('qf').style.width = ((qIndex / currentQuiz.questions.length) * 100) + '%';
  document.getElementById('qo').innerHTML = q.opts.map((opt, i) => 
    `<div class="quiz-opt" onclick="selectAnswer(${i})">${opt}</div>`
  ).join('');
  document.getElementById('qfb').innerHTML = '';
}

function selectAnswer(selected) {
  const q = currentQuiz.questions[qIndex];
  const correct = q.correct;
  const opts = document.querySelectorAll('.quiz-opt');
  opts.forEach((opt, i) => {
    opt.style.pointerEvents = 'none';
    if (i === correct) opt.classList.add('correct');
    if (i === selected && i !== correct) opt.classList.add('wrong');
  });

  const feedback = selected === correct ? '✅ Correct!' : `❌ Wrong. Correct: ${q.opts[correct]}`;
  document.getElementById('qfb').innerHTML = `<div style="color:${selected===correct ? '#86EFAC' : '#FCA5A5'};font-weight:700;padding:12px 0">${feedback}</div>`;
  
  if (selected === correct) addXP(25);

  setTimeout(() => {
    qIndex++;
    showQuizQuestion();
  }, 1800);
}

function finishQuiz() {
  document.getElementById('qv').style.display = 'none';
  document.getElementById('llv').style.display = 'block';
  loadGrammarLessons();
}

// ════════════════════════════════════════
// CHAT - FULL AI TUTOR w/ /api/chat
// ════════════════════════════════════════
let chatMessages = [
  { role: 'bot', content: 'Hey! 👋 I\'m Aria, your personal English tutor on Engfo! I can help you practise conversation, fix grammar, teach vocabulary, and more. What would you like to work on today?' }
];

function sg(prompt) {
  document.getElementById('cinp').value = prompt;
  document.getElementById('cinp').focus();
  showToast('Ready to chat! 💬');
}

async function sendC() {
  const inp = document.getElementById('cinp');
  const msg = inp.value.trim();
  if (!msg) return;

  // Add user message
  chatMessages.push({ role: 'user', content: msg });
  inp.value = '';
  renderChat();
  document.getElementById('cm').scrollTop = document.getElementById('cm').scrollHeight;

  // Typing indicator
  chatMessages.push({ role: 'typing' });
  renderChat();

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: chatMessages.filter(m => m.role !== 'typing') })
    });
    
    if (!res.ok) throw new Error(await res.text());

    const data = await res.json();
    chatMessages.pop(); // Remove typing
    chatMessages.push({ role: 'bot', content: data.reply });
    renderChat();
    document.getElementById('cm').scrollTop = document.getElementById('cm').scrollHeight;
    
    addXP(5);
    showToast('💬 Great question! +5 XP');
    
  } catch (err) {
    chatMessages.pop(); // Remove typing
    chatMessages.push({ role: 'bot', content: 'Sorry, I had trouble understanding. Try asking about grammar, vocabulary, or conversation practice! 🤖' });
    renderChat();
    console.warn('Chat error:', err);
  }
}

function renderChat() {
  const cm = document.getElementById('cm');
  cm.innerHTML = chatMessages.map(msg => {
    if (msg.role === 'typing') {
      return `<div class="msg bot"><div class="typing"><span></span><span></span><span></span></div></div>`;
    }
    const cls = msg.role === 'bot' ? 'msg bot' : 'msg user';
    const botName = msg.role === 'bot' ? '<div class="bot-name">Aria · Engfo AI Tutor</div>' : '';
    return `<div class="${cls}">${botName}<div>${msg.content}</div></div>`;
  }).join('');
}

// INIT - FULL
document.addEventListener('DOMContentLoaded', () => {
  loadGrammarLessons();
  loadVocabTags();
  renderChat(); // Init chat
  nextS();
});


