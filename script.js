const app = document.getElementById('app');
let quiz, order, idx, correct, wrong, answered, missed, questionOptions, answers, shuffleOn = true;
let selectToken = 0;

const themeBtn = document.getElementById('themeToggle');
function prefersDark(){
  return document.documentElement.dataset.theme === 'dark' ||
    (!document.documentElement.dataset.theme && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
function syncThemeButton(){
  const label = prefersDark() ? 'Switch to light theme' : 'Switch to dark theme';
  themeBtn.textContent = prefersDark() ? '☀️' : '🌙';
  themeBtn.setAttribute('aria-label', label);
  themeBtn.title = label;
}
try {
  const saved = localStorage.getItem('quiz-theme');
  if(saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch(e) { /* storage may be unavailable */ }
themeBtn.onclick = () => {
  const next = prefersDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('quiz-theme', next); } catch(e) { /* ignore */ }
  syncThemeButton();
};
syncThemeButton();

const cli = document.getElementById('cli');
const cliLog = document.getElementById('cliLog');
const cliInput = document.getElementById('cliInput');
let cliHistory = [], cliHistoryIndex = -1, cliDraft = '';

function syncCliHeight(){
  const height = cli.classList.contains('hide') ? 0 : cli.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--cli-height', height + 'px');
}
function cliPrint(line){
  cliLog.appendChild(el('div','',line));
  cliLog.scrollTop = cliLog.scrollHeight;
  syncCliHeight();
}
function runCommand(raw){
  const cmd = raw.toLowerCase().replace(/\s+/g,' ').trim();
  if(cmd === 'help'){
    cliPrint('end        End the quiz with your current score');
    cliPrint('end -p     End the quiz with a perfect score');
    cliPrint('do half    Cut the current quiz length in half');
    cliPrint('help       Show this command list');
    return;
  }
  if(cmd === 'end'){
    cliPrint('Ending quiz with current score...');
    navigate(() => results());
    return;
  }
  if(cmd === 'end -p'){
    correct = order.length; wrong = 0; missed = [];
    cliPrint('Ending quiz with a perfect score...');
    navigate(() => results());
    return;
  }
  if(cmd === 'do half'){
    const answeredCount = answers.filter(Boolean).length;
    const target = Math.max(1, Math.ceil(order.length / 2));
    const newLen = Math.max(target, answeredCount);
    if(newLen >= order.length){
      cliPrint('Cannot cut further — too many questions already answered.');
      return;
    }
    order = order.slice(0, newLen);
    questionOptions = questionOptions.slice(0, newLen);
    answers = answers.slice(0, newLen);
    idx = Math.min(idx, newLen - 1);
    correct = 0; wrong = 0; missed = [];
    answers.forEach((a, i) => {
      if(!a) return;
      if(a.correct) correct++;
      else { wrong++; missed.push({ q: order[i], picked: questionOptions[i][a.picked] }); }
    });
    cliPrint('Quiz cut to ' + newLen + ' questions.');
    navigate(() => render());
    return;
  }
  cliPrint('Unknown command: ' + raw + ' — type help for the list.');
}
function caretToEnd(){
  const v = cliInput.value;
  cliInput.setSelectionRange(v.length, v.length);
}
cliInput.addEventListener('keydown', e => {
  if(e.key === 'Enter'){
    e.preventDefault();
    const raw = cliInput.value.trim();
    cliInput.value = '';
    cliHistoryIndex = -1;
    cliDraft = '';
    if(!raw) return;
    if(cliHistory[cliHistory.length - 1] !== raw) cliHistory.push(raw);
    cliPrint('> ' + raw);
    runCommand(raw);
    return;
  }
  if(e.key === 'ArrowUp'){
    e.preventDefault();
    if(!cliHistory.length) return;
    if(cliHistoryIndex === -1){
      cliDraft = cliInput.value;
      cliHistoryIndex = cliHistory.length - 1;
    } else if(cliHistoryIndex > 0){
      cliHistoryIndex--;
    }
    cliInput.value = cliHistory[cliHistoryIndex];
    caretToEnd();
    return;
  }
  if(e.key === 'ArrowDown'){
    e.preventDefault();
    if(cliHistoryIndex === -1) return;
    if(cliHistoryIndex < cliHistory.length - 1){
      cliHistoryIndex++;
      cliInput.value = cliHistory[cliHistoryIndex];
    } else {
      cliHistoryIndex = -1;
      cliInput.value = cliDraft;
    }
    caretToEnd();
  }
});
document.addEventListener('keydown', e => {
  if(e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  if(!document.body.classList.contains('quiz-active')) return;
  if(e.target === cliInput) return;
  const tag = (e.target && e.target.tagName) || '';
  if(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  e.preventDefault();
  cliInput.focus();
});

function el(tag, cls, text){
  const e = document.createElement(tag);
  if(cls) e.className = cls;
  if(text !== undefined) e.textContent = text;
  return e;
}
function animateIn(){
  app.classList.remove('screen-in');
  void app.offsetWidth;
  app.classList.add('screen-in');
}
function navigate(update){
  if(app.classList.contains('leaving')) return;
  app.classList.add('leaving');
  setTimeout(() => {
    app.classList.remove('leaving');
    update();
  }, 150);
}
function confirmExit(hasProgress = true){
  return window.confirm(hasProgress
    ? 'Leave this quiz and go back to the library? Your progress will not be saved.'
    : 'Go back to the library?');
}
function shuffle(a){
  a = a.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
let availableQuizzes = [];
let selectedQuizFile = '';

function normalizeQuiz(data){
  if(!data || !Array.isArray(data.questions) || !data.questions.length)
    throw new Error('No questions found in this JSON file.');

  // Format A: questions use answerOptions / isCorrect / rationale.
  // Format B: questions use options (strings or { text, rationale } objects),
  //           correct_index, and an optional explanation for legacy string options.
  const questions = data.questions.map((q, index) => {
    if(Array.isArray(q.answerOptions)) {
      return {
        ...q,
        question: q.question || `Question ${index + 1}`,
        answerOptions: q.answerOptions.map(o => ({
          text: String(o.text ?? ''),
          isCorrect: Boolean(o.isCorrect),
          rationale: o.rationale || ''
        }))
      };
    }
    if(Array.isArray(q.options)) {
      const normalizedOptions = q.options.map((option, optionIndex) => {
        const isObject = option !== null && typeof option === 'object';
        return {
          text: String(isObject ? (option.text ?? '') : option),
          isCorrect: optionIndex === Number(q.correct_index),
          rationale: isObject
            ? String(option.rationale ?? option.explanation ?? '')
            : (optionIndex === Number(q.correct_index) ? (q.explanation || '') : '')
        };
      });
      return {
        ...q,
        question: q.question || `Question ${index + 1}`,
        topic: q.topic || '',
        hint: q.hint || '',
        correctAnswer: q.correct_answer || q.correctAnswer || (normalizedOptions[Number(q.correct_index)] || {}).text || '',
        answerOptions: normalizedOptions
      };
    }
    throw new Error(`Question ${index + 1} has an unsupported format.`);
  });

  return { ...data, title: data.title || 'Untitled quiz', questions };
}

async function loadQuizList(){
  const response = await fetch('./quizzes/index.json');
  if(!response.ok) throw new Error('Quiz list unavailable.');
  availableQuizzes = await response.json();
  showStart();
}

async function selectQuiz(filename){
  selectedQuizFile = filename;
  const token = ++selectToken;
  if(!filename){
    quiz = null;
    showStart();
    return;
  }
  quiz = null;
  showStart(null, null, true);
  try {
    const response = await fetch('./quizzes/' + encodeURIComponent(filename));
    if(!response.ok) throw new Error('Quiz unavailable.');
    const loaded = normalizeQuiz(await response.json());
    if(token !== selectToken) return;
    quiz = loaded;
    document.title = quiz.title || 'QuizLib';
    showStart();
  } catch(error) {
    if(token !== selectToken) return;
    showStart('We couldn’t open this quiz. Please try again.', () => selectQuiz(selectedQuizFile));
  }
}

function addFeedback(card, msg, retry){
  if(!msg) return;
  const box = el('div','fb');
  box.setAttribute('role','status');
  box.setAttribute('aria-live','polite');
  box.appendChild(document.createTextNode(msg));
  if(retry){
    const btn = el('button','link-btn','Try again');
    btn.type = 'button';
    btn.onclick = retry;
    box.appendChild(btn);
  }
  card.appendChild(box);
}

function showStart(msg, retry, loading = false){
  app.replaceChildren();
  cli.classList.add('hide');
  document.body.classList.remove('quiz-active');
  cliLog.replaceChildren();
  syncCliHeight();
  if(!quiz || !selectedQuizFile) document.title = 'QuizLib';
  app.appendChild(el('h1','','QuizLib'));
  app.appendChild(el('p','sub','Pick a quiz below to get started.'));
  const card = el('div','card');

  const label = el('label');
  label.textContent = 'Select a quiz';
  label.htmlFor = 'quizSelect';
  label.style.display = 'block';
  label.style.fontWeight = '600';
  label.style.marginBottom = '8px';
  const select = el('select');
  select.id = 'quizSelect';
  select.style.cssText = 'width:100%;font:inherit;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);margin-bottom:16px';
  const placeholder = el('option','','Choose a quiz…');
  placeholder.value = '';
  select.appendChild(placeholder);
  availableQuizzes.forEach(item => {
    const option = el('option','',item.title + (item.questionCount ? ` (${item.questionCount} questions)` : ''));
    option.value = item.filename;
    select.appendChild(option);
  });
  select.value = selectedQuizFile;
  select.onchange = () => selectQuiz(select.value);
  card.append(label, select);

  if(quiz && selectedQuizFile && !loading){
    card.appendChild(el('h2','',quiz.title || 'Selected quiz'));
    card.appendChild(el('p','sub',quiz.questions.length + ' questions. Take your time — you’ll see an explanation after each answer.'));
    const shuffleLabel = el('label','chk');
    const cb = el('input'); cb.type='checkbox'; cb.checked = shuffleOn;
    cb.onchange = () => shuffleOn = cb.checked;
    shuffleLabel.append(cb, el('span','','Shuffle questions and answers'));
    card.appendChild(shuffleLabel);
    const start = el('button','btn','Start quiz');
    start.onclick = () => navigate(() => begin(quiz.questions));
    card.appendChild(start);
  } else {
    const hint = loading ? 'Loading quiz…'
      : (availableQuizzes.length ? 'Select a quiz above to begin.' : 'No quizzes are available right now. Please check back later.');
    card.appendChild(el('p','hint', hint));
  }
  addFeedback(card, msg, retry);
  app.appendChild(card);
  animateIn();
}

function begin(list){
  cliLog.replaceChildren();
  cliHistory = []; cliHistoryIndex = -1; cliDraft = ''; cliInput.value = '';
  order = shuffleOn ? shuffle(list) : list.slice();
  questionOptions = order.map(q => shuffleOn ? shuffle(q.answerOptions) : q.answerOptions.slice());
  answers = new Array(order.length).fill(null);
  idx = 0; correct = 0; wrong = 0; answered = false; missed = [];
  render();
}

function showFeedback(fb, opts, pickedIndex, isCorrect){
  const picked = opts[pickedIndex];
  fb.classList.remove('hide');
  fb.replaceChildren(el('b','', isCorrect ? 'Correct! ' : 'Not quite — '), document.createTextNode(picked.rationale || ''));
  if(!isCorrect){
    const right = opts.find(x => x.isCorrect);
    if(right){
      fb.append(document.createElement('br'), el('b','','The correct answer is: '), document.createTextNode(right.text));
      if(right.rationale) fb.append(document.createElement('br'), document.createTextNode(right.rationale));
    }
  }
}

function render(){
  app.replaceChildren();
  const total = order.length;
  const q = order[idx];

  const hud = el('div','hud');
  const stats = el('div','stats mono');
  stats.append(el('span','','Question ' + (idx+1) + ' / ' + total));
  const right = el('span','counts');
  const okS = el('span','ok','Correct: ' + correct);
  const badS = el('span','bad','Incorrect: ' + wrong);
  right.append(okS, badS);
  stats.appendChild(right);
  const bar = el('div','bar');
  const bOk = el('i','b-ok'); bOk.style.width = (correct/total*100) + '%';
  const bBad = el('i','b-bad'); bBad.style.width = (wrong/total*100) + '%';
  bar.append(bOk, bBad);
  bar.setAttribute('role','progressbar');
  bar.setAttribute('aria-valuemin','0'); bar.setAttribute('aria-valuemax', total);
  bar.setAttribute('aria-valuenow', correct+wrong);
  hud.append(stats, bar);
  app.appendChild(hud);

  const card = el('div','card');
  if(q.topic) card.appendChild(el('div','topic mono', q.topic));
  card.appendChild(el('p','q', q.question));

  const opts = questionOptions[idx];
  const previousAnswer = answers[idx];
  answered = Boolean(previousAnswer);
  const box = el('div','opts');
  const fb = el('div','fb hide');
  fb.setAttribute('role','status');
  fb.setAttribute('aria-live','polite');
  const next = el('button','btn', idx === total-1 ? 'See results' : 'Next');
  next.disabled = !answered;

  opts.forEach((o,i) => {
    const b = el('button','opt');
    b.append(el('span','k', String.fromCharCode(65+i)), el('span','', o.text));
    b.onclick = () => {
      if(answered) return;
      answered = true;
      answers[idx] = { picked: i, correct: o.isCorrect };
      [...box.children].forEach((c,j) => {
        c.disabled = true;
        if(opts[j].isCorrect) c.classList.add('ok');
      });
      if(o.isCorrect){ correct++; }
      else { wrong++; b.classList.add('bad'); missed.push({q, picked:o}); }
      showFeedback(fb, opts, i, o.isCorrect);
      bOk.style.width = (correct/total*100) + '%';
      bBad.style.width = (wrong/total*100) + '%';
      okS.textContent = 'Correct: ' + correct; badS.textContent = 'Incorrect: ' + wrong;
      bar.setAttribute('aria-valuenow', correct+wrong);
      next.disabled = false; next.focus();
    };
    box.appendChild(b);
  });
  if(previousAnswer){
    [...box.children].forEach((c,j) => {
      c.disabled = true;
      if(opts[j].isCorrect) c.classList.add('ok');
    });
    if(!previousAnswer.correct) box.children[previousAnswer.picked].classList.add('bad');
    showFeedback(fb, opts, previousAnswer.picked, previousAnswer.correct);
  }
  card.appendChild(box);

  if(q.hint){
    const h = el('div','hint');
    const hb = el('button','','Need a hint?');
    hb.onclick = () => { h.replaceChildren(document.createTextNode('Hint: ' + q.hint)); };
    h.appendChild(hb);
    card.appendChild(h);
  }
  card.appendChild(fb);
  const nav = el('div','nav');
  const navLeft = el('div','nav-left');
  if(idx > 0){
    const prev = el('button','btn ghost','Previous');
    prev.onclick = () => navigate(() => { idx--; render(); window.scrollTo(0,0); });
    navLeft.appendChild(prev);
  }
  const exit = el('button','btn ghost','Back to library');
  exit.onclick = () => {
    if(!confirmExit()) return;
    navigate(() => { selectToken++; quiz = null; selectedQuizFile = ''; showStart(); });
  };
  navLeft.appendChild(exit);
  nav.append(navLeft, next);
  next.onclick = () => navigate(() => {
    if(idx < total-1){ idx++; render(); window.scrollTo(0,0); } else results();
  });
  card.appendChild(nav);
  app.appendChild(card);
  cli.classList.remove('hide');
  document.body.classList.add('quiz-active');
  syncCliHeight();
  animateIn();
}

function results(){
  app.replaceChildren();
  cli.classList.add('hide');
  document.body.classList.remove('quiz-active');
  cliLog.replaceChildren();
  syncCliHeight();
  const total = order.length;
  const pct = Math.round(correct/total*100);
  const card = el('div','card');
  card.appendChild(el('div','topic mono','Final score'));
  card.appendChild(el('div','big', pct + '%'));
  const sr = el('div','score-row mono');
  const a = el('div'); a.append(el('div','', String(correct)), el('small','','correct'));
  const b = el('div'); b.append(el('div','', String(wrong)), el('small','','incorrect'));
  a.style.color = 'var(--ok)'; b.style.color = 'var(--bad)';
  sr.append(a,b); card.appendChild(sr);
  const bar = el('div','bar');
  const x = el('i','b-ok'); x.style.width = (correct/total*100)+'%';
  const y = el('i','b-bad'); y.style.width = (wrong/total*100)+'%';
  bar.append(x,y); card.appendChild(bar);

  const r = el('div','row'); r.style.marginTop='18px';
  const again = el('button','btn','Try again'); again.onclick = () => navigate(() => begin(quiz.questions));
  r.appendChild(again);
  if(missed.length){
    const rw = el('button','btn ghost',`Retry ${missed.length} missed question${missed.length === 1 ? '' : 's'}`);
    const list = missed.map(m => m.q);
    rw.onclick = () => navigate(() => begin(list));
    r.appendChild(rw);
  }
  const home = el('button','btn ghost','Back to library');
  home.onclick = () => {
    if(!confirmExit(false)) return;
    navigate(() => { selectToken++; quiz = null; selectedQuizFile = ''; showStart(); });
  };
  r.appendChild(home);
  card.appendChild(r);

  if(missed.length){
    card.appendChild(el('h2','', 'Questions you missed'));
    missed.forEach(m => {
      const d = el('div','miss');
      d.appendChild(el('div','', m.q.question));
      d.appendChild(el('small','','Your answer: ' + m.picked.text));
      d.appendChild(el('small','','Correct answer: ' + (m.q.correctAnswer || (m.q.answerOptions.find(o=>o.isCorrect)||{}).text)));
      card.appendChild(d);
    });
  }
  app.appendChild(card);
  animateIn();
}

loadQuizList().catch(() => showStart('We couldn’t load QuizLib. Please refresh or try again.', loadQuizList));

window.addEventListener('resize', syncCliHeight);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
