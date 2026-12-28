/* =========================================================
   아이비 영어 내비게이션 (영어 레벨테스트) - 화면 동작 (기획서 v2.3)
   시작 → 응시자 확인 → 시험 안내 → 소리 확인 → 적응형 시험 → 결과 리포트
   ========================================================= */
(function () {
  var IVY = window.IVY, C = IVY.config, E = IVY.Engine;
  var $ = function (id) { return document.getElementById(id); };
  var DOM = {}; C.domains.forEach(function (d) { DOM[d.id] = d; });
  var SAVE_KEY = 'ivyLT_progress', PREF_KEY = 'ivyLT_timerVisible', PEND_KEY = 'ivyLT_pending';

  /* ---------- 홈페이지 안(iframe)에 넣었을 때 ---------- */
  var embedded = window.self !== window.top || /[?&]embed=1/.test(location.search);
  if (embedded) document.body.classList.add('embedded');
  function tellParent(msg) {
    if (window.parent && window.parent !== window) { try { window.parent.postMessage(msg, '*'); } catch (e) {} }
  }
  function sendHeight() { tellParent({ type: 'ivy-leveltest-height', height: document.documentElement.scrollHeight }); }
  if ('ResizeObserver' in window) new ResizeObserver(sendHeight).observe(document.body);

  /* ---------- 공통 ---------- */
  var SCREENS = ['intro', 'member', 'trial', 'guide', 'sound', 'test', 'loading', 'result', 'admin'];
  function show(id) {
    SCREENS.forEach(function (s) { $(s).hidden = s !== id; });
    $('topProgress').hidden = id !== 'test';
    $('topAdmin').hidden = id === 'test';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    sendHeight();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function isPic(s) { return /^\s*(\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(s) && s.trim().length <= 8; }
  function fmtL(x) { return x < 100 ? '100L 미만' : x + 'L'; }
  function mmss(sec) { return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }
  function store(k, v) { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  /* ---------- 1. 시작 화면 (원생 / 체험 / 안내) ---------- */
  var who = null; // { kind:'member'|'trial', no, name, phone, grade }
  var picked = { member: null, trial: null };

  document.querySelectorAll('.grade-grid').forEach(function (grid) {
    var key = grid.getAttribute('data-for');
    C.grades.filter(function (g) { return !g.closed; }).forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'grade-btn'; b.textContent = g.label;
      b.addEventListener('click', function () {
        picked[key] = g;
        grid.querySelectorAll('.grade-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
      grid.appendChild(b);
    });
  });

  $('roleMember').addEventListener('click', function () { show('member'); setTimeout(function () { $('memberName').focus(); }, 300); });
  $('roleTrial').addEventListener('click', function () { show('trial'); setTimeout(function () { $('trialName').focus(); }, 300); });
  $('topAdmin').addEventListener('click', function () { show('admin'); setTimeout(function () { (adminPw ? $('adminSearch') : $('adminPw')).focus(); }, 300); });
  $('heroStart').addEventListener('click', function () { $('roleBlock').scrollIntoView({ behavior: 'smooth' }); });
  $('heroHow').addEventListener('click', function () { $('howBlock').scrollIntoView({ behavior: 'smooth' }); });
  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-back')); });
  });

  function formError(id, msg) { var el = $(id); el.textContent = msg; el.hidden = !msg; }

  $('memberForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('memberName').value.trim().replace(/\s+/g, ' ');
    var pw = $('memberPw').value.trim();
    if (name.length < 2) return formError('memberError', '이름을 넣어 주세요.');
    if (!picked.member) return formError('memberError', '학년을 골라 주세요.');
    if (!pw) return formError('memberError', '원생 비밀번호를 넣어 주세요.');
    var btn = this.querySelector('button[type=submit]'); btn.disabled = true;
    formError('memberError', '비밀번호를 확인하고 있어요…');
    IVY.server.checkMember(pw, name, picked.member.label).then(function (res) {
      btn.disabled = false;
      if (!res || !res.ok) return formError('memberError', '비밀번호가 맞지 않아요. 학원에 물어봐 주세요.');
      formError('memberError', '');
      who = { kind: 'member', name: name, grade: picked.member, pw: pw, roster: res.match };
      // 명단에 없거나 같은 이름이 여럿이어도 시험은 볼 수 있음 (선생님 화면에 표시)
      if (res.match === 'none') toast('학원 명단에서 이름을 찾지 못했어요. 시험은 그대로 볼 수 있고, 선생님이 확인할게요.');
      openGuide('member');
    }, function () {
      btn.disabled = false;
      formError('memberError', '학원 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    });
  });

  $('trialPhone').addEventListener('input', function () {
    var d = this.value.replace(/\D/g, '').slice(0, 11);
    this.value = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
  });
  $('trialForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('trialName').value.trim(), phone = $('trialPhone').value.replace(/\D/g, '');
    if (!name) return formError('trialError', '학생 이름을 넣어 주세요.');
    if (!picked.trial) return formError('trialError', '학년을 골라 주세요.');
    if (phone.length < 10) return formError('trialError', '보호자 연락처를 끝까지 넣어 주세요.');
    if (!$('trialConsent').checked) return formError('trialError', '보호자께서 개인정보 수집·이용에 동의해 주셔야 시험을 볼 수 있어요.');
    if (!$('trialGuardian').value.trim()) return formError('trialError', '동의하신 보호자 성함을 넣어 주세요.');
    formError('trialError', '');
    who = { kind: 'trial', name: name, phone: $('trialPhone').value, grade: picked.trial,
      consentBy: $('trialGuardian').value.trim(), consentAt: new Date().toISOString() };
    openGuide('trial');
  });

  function openGuide(from) {
    var g = who.grade, form = C.forms[g.form], total = 0;
    $('guideBack').onclick = function () { show(from); };
    $('guideHello').textContent = who.kind === 'member'
      ? who.name + ' 학생 · ' + g.label
      : who.name + ' 학생 · ' + g.label + ' · 체험 응시';
    var html = '';
    var shown = C.domains.filter(function (d) { return form.counts[d.id] > 0; });
    shown.forEach(function (d, i) {
      var n = form.counts[d.id]; total += n;
      html += '<div class="ga" style="--c:' + d.color + '"><span class="ga-step">' + (i + 1) + '</span><span class="ga-icon">' + IVY.icon(d.icon) + '</span><b>' + d.name + '</b><small>' + n + '문항</small></div>';
      if (i < shown.length - 1) html += '<span class="ga-arrow" aria-hidden="true">›</span>';
    });
    $('guideAreas').innerHTML = html;
    $('guideForm').innerHTML = '<b>' + form.name + '</b> · ' + total + '문항 · ' + form.minutes +
      (g.form === 'SHORT' ? '<small>저학년은 짧게 봐요</small>' : g.form === 'KIDS' ? '<small>유아부는 듣고 그림을 고르는 문제만 봐요. 보호자가 옆에서 도와주세요.</small>' : '');
    show('guide');
  }

  $('soundGoBtn').addEventListener('click', function () { openSound(); });

  /* ---------- 2. 소리 확인 ---------- */
  var voices = [];
  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    var all = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); });
    var pref = [/Google US English/i, /Samantha/i, /Aria|Jenny|Guy/i, /Natural/i, /en[-_]US/i, /en[-_]GB/i];
    all.sort(function (a, b) {
      function rank(v) { for (var i = 0; i < pref.length; i++) if (pref[i].test(v.name) || pref[i].test(v.lang)) return i; return 99; }
      return rank(a) - rank(b);
    });
    voices = all;
  }
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

  /* lines: [{who:'A', t:'...'}] 또는 글자 하나. 다 읽으면 done() */
  function speak(lines, rate, done) {
    if (typeof lines === 'string') lines = [{ who: 'A', t: lines }];
    if (!('speechSynthesis' in window)) { toast('이 기기에서는 소리를 낼 수 없어요. 다른 인터넷 창으로 열어 주세요.'); done && done(); return; }
    speechSynthesis.cancel();
    var vA = voices[0] || null, vB = voices.find(function (v) { return v !== vA && v.lang === (vA && vA.lang); }) || voices[1] || vA;
    lines.forEach(function (ln, i) {
      var u = new SpeechSynthesisUtterance(ln.t);
      u.lang = 'en-US'; u.rate = rate || 0.9;
      var v = ln.who === 'B' ? vB : vA; if (v) u.voice = v;
      if (i === lines.length - 1) { u.onend = u.onerror = function () { done && done(); }; }
      speechSynthesis.speak(u);
    });
  }
  /* 소리 파일(audio/문항번호.mp3)을 먼저 틀고, 파일이 없거나 안 열리면 기기 음성으로 읽기 */
  var curAudio = null;
  function playFile(src, fallback, done) {
    var started = false, fell = false, a = new Audio(src);
    // 다음 문제로 넘어간 뒤(curAudio가 바뀜)에는 옛 소리의 뒤처리를 하지 않음. 기기 음성은 한 번만 부름
    function fall() { if (fell || curAudio !== a) return; fell = true; fallback(); }
    if (curAudio) { try { curAudio.pause(); } catch (e) {} }
    curAudio = a;
    a.onplaying = function () { started = true; };
    a.onended = function () { if (curAudio === a) done && done(); };
    a.onerror = function () { if (curAudio !== a) return; if (!started) fall(); else done && done(); };
    a.play().catch(function () { if (!started) fall(); });
  }
  function playAudio(item, done) {
    var src = item.audio || ('audio/' + item.id + '.mp3');
    playFile(src, function () { speak(item.say, item.lv <= 2 ? 0.85 : 0.92, done); }, done);
  }

  function openSound() {
    $('soundAsk').hidden = true; $('soundHelp').hidden = true;
    show('sound');
  }
  $('soundTest').addEventListener('click', function () {
    var btn = this; btn.disabled = true; $('soundIcon').classList.add('on');
    playFile('audio/hello.mp3', function () { speak('Hello! Welcome to the IVY English test. Can you hear me?', 0.92, afterHello); }, afterHello);
    function afterHello() {
      btn.disabled = false; $('soundIcon').classList.remove('on'); $('soundAsk').hidden = false; sendHeight();
    }
    setTimeout(function () { $('soundAsk').hidden = false; }, 4500);
  });
  $('soundNo').addEventListener('click', function () { $('soundHelp').hidden = false; sendHeight(); });
  $('soundOk').addEventListener('click', function () { startTest(); });

  /* ---------- 3. 시험 ---------- */
  var S = null;            // 엔진 세션
  var view = null;         // 지금 보이는 문제 { item, opts, plays, shownAt }
  var choice = null, timerId = null;

  /* 지난 문항 기록의 이름표: 이름·전화번호가 그대로 남지 않게 알아볼 수 없는 숫자로 바꿔 씀 */
  function hash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function digits(p) { return String(p || '').replace(/\D/g, ''); }
  function studentKey(w) { return hash((w.kind === 'member' ? 'm:' : 't:') + w.name + ':' + (w.grade && w.grade.id || '')); }
  /* 예전 판이 기기에 남긴 이름·전화번호 지우기 */
  function cleanOld() {
    try {
      localStorage.removeItem('ivyLT_history');
      Object.keys(localStorage).forEach(function (k) {
        var m = /^ivyLT_seen_([mt]):/.exec(k); if (!m) return;
        if (m[1] === 'm') localStorage.setItem('ivyLT_seen_' + hash(k.slice(11)), localStorage.getItem(k));
        localStorage.removeItem(k);
      });
      var p = load(SAVE_KEY);
      if (p && p.who && (p.who.pw || p.who.phone)) localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  }
  function itemById(id) { return IVY.items.find(function (x) { return x.id === id; }); }

  function startTest() {
    var seen = load('ivyLT_seen_' + studentKey(who)) || [];   // 재응시: 지난 시험 문항 빼기
    S = E.create({ config: C, grade: who.grade, exclude: seen });
    document.body.classList.toggle('young', who.grade.form === 'SHORT' || who.grade.form === 'KIDS');
    enterTest();
    nextQuestion();
  }

  function enterTest() {
    show('test');
    try { history.pushState({ ivyTest: 1 }, ''); } catch (e) {}
    window.addEventListener('beforeunload', warnLeave);
    if (!timerId) timerId = setInterval(tick, 1000);
    applyTimerPref();
  }
  function warnLeave(e) { e.preventDefault(); e.returnValue = ''; }
  window.addEventListener('popstate', function () {
    if (!$('test').hidden) { try { history.pushState({ ivyTest: 1 }, ''); } catch (e) {} toast('시험 중에는 앞 문제로 돌아갈 수 없어요.'); }
  });

  function nextQuestion() {
    var item = E.next(S, C, IVY.items);
    if (!item) return finish();
    view = { item: item, opts: shuffle(item.opts), plays: 0, shownAt: Date.now() };
    saveProgress();
    renderQuestion();
  }

  function phoneCheck(p) { return parseInt(hash('p' + digits(p)), 36) % 9973; }
  function saveProgress() {
    // 비밀번호와 보호자 연락처는 기기에 남기지 않음 (이어서 풀 때 다시 넣음). 연락처는 맞는지 볼 짧은 확인 숫자만 둠
    var w = JSON.parse(JSON.stringify(who)); delete w.pw; delete w.phone;
    if (who.phone) w.pc = phoneCheck(who.phone);
    store(SAVE_KEY, { who: w, S: S, view: view && { id: view.item.id, opts: view.opts, plays: view.plays }, savedAt: Date.now() });
  }

  function renderDtabs() {
    var html = '', d0 = S.order[S.di];
    S.order.forEach(function (id, i) {
      var d = DOM[id], n = S.counts[id];
      var doneN = S.answers.filter(function (a) { return a.d === id; }).length;
      var st = i < S.di ? 'done' : i === S.di ? 'on' : '';
      html += '<div class="dtab ' + st + '" style="--c:' + d.color + '"><span class="dt-ic">' + (st === 'done' ? IVY.icon('check') : IVY.icon(d.icon)) + '</span><span class="dt-name">' + d.name + '</span><span class="dt-n">' + (st === 'on' ? (doneN + 1) + '/' + n : st === 'done' ? '완료' : n + '문항') + '</span></div>';
    });
    $('dtabs').innerHTML = html;
  }

  function renderQuestion() {
    var it = view.item, d = DOM[it.d], n = S.answers.length + 1, total = E.total(S);
    $('topCount').textContent = n + ' / ' + total;
    $('progressBar').style.width = (S.answers.length / total * 100) + '%';
    renderDtabs();
    var chip = $('qChip'); chip.textContent = d.name + ' · ' + d.en; chip.style.setProperty('--c', d.color);
    $('qNum').textContent = 'QUESTION ' + n;
    var ask = it.ask || (it.d === 'LSN' || it.say ? '잘 듣고 물음에 알맞은 답을 고르세요.' : it.p ? '글을 읽고 물음에 알맞은 답을 고르세요.' : '알맞은 답을 고르세요.');
    $('qAsk').textContent = ask;
    var qt = $('qText'); qt.textContent = it.q; qt.classList.toggle('pic', isPic(it.q));
    var hasP = !!it.p;
    $('passage').hidden = !hasP; $('qWrap').classList.toggle('has-passage', hasP);
    if (hasP) $('passageText').textContent = IVY.passages[it.p];

    var isL = it.d === 'LSN' || !!it.say;
    $('listenBox').hidden = !isL;
    if (isL) updatePlays();
    if (it.kid && view.plays === 0) setTimeout(function () { if (view && view.item === it && view.plays === 0) $('listenBtn').click(); }, 600);

    var pics = view.opts.every(isPic);
    // 보기 번호는 1~4. 보기가 숫자(시각·나이)이거나 개수를 세는 그림이면 번호와 헷갈리므로 A~D
    var keys = pics || view.opts.some(function (o) { return /^\s*\d/.test(o); }) ? 'ABCD' : '1234';
    var box = $('options'); box.innerHTML = ''; box.classList.toggle('pics', pics);
    view.opts.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt' + (pics ? ' pic' : ''); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
      b.innerHTML = '<span class="key">' + keys[i] + '</span><span class="otext">' + esc(o) + '</span>';
      b.addEventListener('click', function () { choose(i); });
      box.appendChild(b);
    });
    choice = null;
    $('nextBtn').disabled = true;
    $('nextBtn').innerHTML = n === total ? '결과 보기 ' + IVY.icon('check') : '다음 문제 ' + IVY.icon('arrow');
    $('timerHint').textContent = '권장 ' + d.sec + '초';
    tick();
    // 새 문제는 늘 처음부터 보이게: 컴퓨터·태블릿은 맨 위, 휴대폰은 지문(없으면 문제) 시작 자리로
    var small = window.innerWidth <= 600, first = hasP ? $('passage') : $('questionCard');
    window.scrollTo(0, small ? Math.max(0, first.getBoundingClientRect().top + window.pageYOffset - 76) : 0);
    var qc = $('questionCard'); qc.style.animation = 'none'; void qc.offsetWidth; qc.style.animation = '';
    sendHeight();
  }

  function updatePlays() {
    var left = 2 - view.plays;
    $('playsLeft').textContent = '남은 횟수 ' + left + '/2';
    $('listenBtn').disabled = left <= 0 || $('listenBox').classList.contains('playing');
    $('listenLabel').textContent = view.plays === 0 ? '듣기' : left > 0 ? '한 번 더 듣기' : '다 들었어요';
  }
  $('listenBtn').addEventListener('click', function () {
    if (!view || view.plays >= 2) return;
    view.plays++; saveProgress();
    $('listenBox').classList.add('playing'); updatePlays();
    var v = view;
    playAudio(v.item, function () { if (view !== v) return; $('listenBox').classList.remove('playing'); updatePlays(); });
  });

  function choose(i) {
    choice = i;
    document.querySelectorAll('#options .opt').forEach(function (b, k) {
      b.classList.toggle('on', k === i); b.setAttribute('aria-checked', String(k === i));
    });
    $('nextBtn').disabled = false;
  }

  function submit() {
    if (choice === null || !view) return;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (curAudio) { try { curAudio.pause(); } catch (e) {} curAudio = null; }
    $('listenBox').classList.remove('playing');   // 소리가 끝나기 전에 넘어가도 다음 듣기 단추가 잠기지 않게
    var sec = Math.round((Date.now() - view.shownAt) / 1000);
    E.answer(S, C, view.item, view.opts[choice], { sec: sec, plays: view.plays });
    view = null;
    if (S.done) finish(); else nextQuestion();
  }
  $('nextBtn').addEventListener('click', submit);
  document.addEventListener('keydown', function (e) {
    if ($('test').hidden || !view) return;
    if (e.key >= '1' && e.key <= '4') choose(+e.key - 1);
    else if (e.key === 'Enter' && choice !== null) { e.preventDefault(); submit(); }
  });

  /* 시간: 보이기/숨기기만 하고, 시간이 지나도 틀린 것으로 하지 않음 */
  function tick() {
    if (!view) return;
    var sec = Math.round((Date.now() - view.shownAt) / 1000);
    $('timerText').textContent = mmss(sec);
    $('timerBtn').classList.toggle('over', sec > DOM[view.item.d].sec);
  }
  function applyTimerPref() { $('timerBtn').classList.toggle('hide', load(PREF_KEY) === false); }
  $('timerBtn').addEventListener('click', function () {
    var vis = load(PREF_KEY) !== false; store(PREF_KEY, !vis); applyTimerPref();
    toast(vis ? '시간을 숨겼어요.' : '시간을 보여 줘요.');
  });

  /* ---------- 이어서 풀기 (30분 안) ---------- */
  function checkResume() {
    var p = load(SAVE_KEY);
    if (!p || !p.S || p.S.done) return;
    var pg = p.who && C.grades.find(function (g) { return g.id === p.who.grade.id; });
    if (!pg || pg.closed) { store(SAVE_KEY); return; }   // 이제 볼 수 없는 학년(유아부)의 풀던 시험은 이어 풀지 않음
    var mins = (Date.now() - p.savedAt) / 60000;
    if (mins > C.resumeMinutes) { store(SAVE_KEY); return; }
    var w = p.who, name = w.name + ' 학생', isM = w.kind === 'member', inp = $('resumeSecret');
    inp.type = isM ? 'password' : 'tel'; inp.value = '';
    inp.placeholder = isM ? '원생 비밀번호' : '보호자 연락처';
    $('resumeTitle').textContent = name + '이 풀던 시험이 있어요';
    $('resumeSub').textContent = p.S.answers.length + '문항까지 풀었어요 · ' + Math.round(mins) + '분 전 · ' + (isM ? '원생 비밀번호를' : '보호자 연락처를') + ' 다시 넣으면 이어서 풀 수 있어요';
    $('resumeBox').hidden = false;
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('resumeBtn').click(); } };
    $('resumeBtn').onclick = function () {
      var btn = this, v = inp.value.trim();
      if (!v) { formError('resumeError', inp.placeholder + '를 넣어 주세요.'); return; }
      if (!isM) {
        if (phoneCheck(v) !== w.pc) { formError('resumeError', '처음에 넣은 보호자 연락처와 달라요.'); return; }
        w.phone = digits(v).replace(/^(\d{3})(\d+)(\d{4})$/, '$1-$2-$3'); go(); return;
      }
      btn.disabled = true; formError('resumeError', '비밀번호를 확인하고 있어요…');
      IVY.server.checkMember(v, w.name, w.grade.label).then(function (res) {
        btn.disabled = false;
        if (!res || !res.ok) return formError('resumeError', '비밀번호가 맞지 않아요.');
        w.pw = v; go();
      }, function () { btn.disabled = false; formError('resumeError', '학원 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); });
    };
    function go() {
      formError('resumeError', ''); inp.value = '';
      who = w; S = p.S;
      document.body.classList.toggle('young', who.grade.form === 'SHORT' || who.grade.form === 'KIDS');
      enterTest();
      var it = p.view && itemById(p.view.id);
      if (it && S.pending) { view = { item: it, opts: p.view.opts, plays: p.view.plays, shownAt: Date.now() }; renderQuestion(); }
      else nextQuestion();
    }
    $('resumeDrop').onclick = function () { store(SAVE_KEY); $('resumeBox').hidden = true; };
  }

  /* ---------- 4. 결과 ---------- */
  function finish() {
    window.removeEventListener('beforeunload', warnLeave);
    clearInterval(timerId); timerId = null;
    $('progressBar').style.width = '100%';
    show('loading');
    var sc = E.score(S, C);
    var r = {
      who: who, grade: who.grade.label, form: S.form, date: new Date().toISOString(),
      durationSec: Math.round(((S.finishedAt || Date.now()) - S.startedAt) / 1000),
      score: sc, answers: S.answers, scoringVersion: C.scoringVersion
    };
    store(SAVE_KEY);
    // 최근 80문항(기본형 두 번치)을 기억해 두고 다음 시험에서 뺌
    store('ivyLT_seen_' + studentKey(who), S.exclude.concat(S.answers.filter(function (a) { return a.id; }).map(function (a) { return a.id; })).slice(-80));
    tellParent({ type: 'ivy-leveltest-result', result: { grade: r.grade, form: r.form, total: sc.total, className: sc.level.cls, gradeLevel: sc.glName, arEstimate: sc.AR, L: sc.L, ar: sc.level.ar, domains: sc.domains } });
    r.books = IVY.pickBooks(sc, C, IVY.books || [], (who.name || '') + r.date, 8);
    keepPending(r);
    setTimeout(function () { renderResult(r); sendToAcademy(r); }, 1300);
  }

  /* 아직 학원에 닿지 않은 결과: 창을 닫아도 사라지지 않게 기기에 잠깐 두고, 보내지면 바로 지움 (비밀번호는 두지 않음, 7일 지나면 지움) */
  var PEND_DAYS = 7;
  function pendings() {
    var a = load(PEND_KEY) || [];
    return a.filter(function (x) { return x && x.payload && Date.now() - x.at < PEND_DAYS * 86400000; });
  }
  function setPendings(a) { store(PEND_KEY, a.length ? a : undefined); }
  function keepPending(r) {
    r.pid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    setPendings(pendings().concat([{ pid: r.pid, at: Date.now(), payload: payloadOf(r) }]).slice(-30));
  }
  function dropPending(pid) { setPendings(pendings().filter(function (x) { return x.pid !== pid; })); }
  function sendPending(list, pw) {   // 하나씩 차례로 보내고 { ok, bad, fail } 를 돌려줌
    var out = { ok: 0, bad: 0, fail: 0 };
    return list.reduce(function (p, x) {
      return p.then(function () {
        return IVY.server.saveResult(x.payload.kind === 'member' ? pw : '', x.payload).then(function () { dropPending(x.pid); out.ok++; },
          function (e) { if (e.code === 'bad_password') out.bad++; else out.fail++; });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  function checkPending() {
    setPendings(pendings());   // 오래된 것 지우기
    var trials = pendings().filter(function (x) { return x.payload.kind === 'trial'; });
    if (trials.length) sendPending(trials).then(function (o) { if (o.ok) toast('지난번에 못 보낸 결과 ' + o.ok + '건을 학원으로 보냈어요.'); drawPending(); });
    drawPending();
  }
  function drawPending() {
    var a = pendings().filter(function (x) { return x.payload.kind === 'member'; });
    $('pendBox').hidden = !a.length;
    $('pendTitle').textContent = '학원에 아직 보내지 못한 결과가 ' + a.length + '건 있어요';
    sendHeight();
  }
  $('pendBtn').addEventListener('click', function () {
    var btn = this, pw = $('pendPw').value.trim();
    if (!pw) return formError('pendError', '원생 비밀번호를 넣어 주세요.');
    btn.disabled = true; formError('pendError', '보내고 있어요…');
    sendPending(pendings().filter(function (x) { return x.payload.kind === 'member'; }), pw).then(function (o) {
      btn.disabled = false; $('pendPw').value = '';
      formError('pendError', o.bad ? '비밀번호가 맞지 않아요.' : o.fail ? '학원 서버에 연결하지 못했어요. 조금 뒤에 다시 눌러 주세요.' : '');
      if (o.ok) toast('결과 ' + o.ok + '건을 학원으로 보냈어요.');
      drawPending();
    });
  });

  /* 학원 서버에 결과 보내기 (원생=비밀번호 확인, 체험=보호자 동의 확인) */
  function payloadOf(r) {
    var w = r.who, sc = r.score;
    return {
      kind: w.kind, name: w.name, grade: r.grade, phone: w.phone || null, guardian: w.consentBy || null,
      consent: w.kind === 'trial' ? !!w.consentAt : true, form: r.form, total: sc.total, class_name: sc.level.cls,
      grade_level: sc.glName, ar: sc.AR, lexile: sc.L, domains: sc, answers: r.answers, books: r.books,
      duration_sec: r.durationSec, scoring_version: r.scoringVersion
    };
  }
  function sendToAcademy(r) {
    var el = $('saveState'), w = r.who;
    function state(cls, html) { el.className = 'save-state ' + cls; el.innerHTML = html; el.hidden = false; }
    state('wait', '학원으로 결과를 보내는 중…');
    if (r.saved || r.sending) return;
    r.sending = true;
    IVY.server.saveResult(w.pw, payloadOf(r)).then(function () {
      r.sending = false; r.saved = true; dropPending(r.pid); state('ok', '✓ 학원으로 결과가 전달되었어요.');
    }, function (e) {
      r.sending = false;
      state('bad', (e.code === 'bad_password' ? '비밀번호가 바뀌어 학원으로 보내지 못했어요.' : e.code === 'network' ? '인터넷 연결 문제로 학원으로 보내지 못했어요.' : '학원 서버 문제로 결과를 보내지 못했어요.') +
        ' <button type="button" class="link-btn" id="saveRetry">다시 보내기</button> · 결과는 이 기기에 7일 동안 보관돼요. 같은 기기로 이 시험 첫 화면을 다시 열면 보낼 수 있어요.');
      $('saveRetry').onclick = function () { sendToAcademy(r); };
    });
  }
  // 인터넷이 다시 이어지면 보고 있던 결과를 저절로 다시 보냄
  window.addEventListener('online', function () { var r = window._ivyLast; if (r && r.pid && !r.saved && !$('result').hidden) sendToAcademy(r); });

  /* 학습 안내: 수준별 자세한 공부 방법 (config.js guides) */
  function bookRange(sc) {
    var lo = Math.max(0.5, sc.AR - 0.5), hi = sc.AR + 0.3;
    return 'AR ' + lo.toFixed(1) + '~' + hi.toFixed(1);
  }
  function guideHTML(sc, sheet) {
    var g = (C.guides || {})[sc.guide || sc.level.cls];
    if (!g) return '<p>' + esc(sc.level.home) + '</p>';
    var li = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; };
    return '<div class="guide' + (sheet ? ' s-guide' : '') + '">' +
      '<div class="g-goal"><small>목표</small><b>' + esc(g.goal) + '</b><span class="g-meta">' + esc(g.time) + ' · 책은 ' + bookRange(sc) + ' 정도가 알맞아요</span></div>' +
      '<div class="g-grid">' +
        '<div class="g-box"><h4>매일 이렇게 해요</h4>' + li(g.daily) + '</div>' +
        '<div class="g-box"><h4>일주일 계획</h4>' + li(g.weekly) +
          '<h4>부모님이 도와주세요</h4><p>' + esc(g.parent) + '</p></div>' +
      '</div>' +
      '<p class="g-next"><b>다음 단계로 가려면</b> ' + esc(g.next) + '</p></div>';
  }

  /* 유아형은 쉬운 문항(L1~L2)만 있어 지수가 최고 38점이라, 화면과 결과지에는 맞힌 비율로 보여 줌 (저장되는 점수와 레벨은 그대로) */
  function viewScore(r) {
    if (r.form !== 'KIDS') return r.score;
    var v = JSON.parse(JSON.stringify(r.score)), sum = 0, n = 0;
    C.domains.forEach(function (dm) {
      var x = v.domains[dm.id]; if (!x || x.na) return;
      x.score = x.total ? Math.round(x.right / x.total * 100) : 0; sum += x.score; n++;
    });
    v.total = n ? Math.round(sum / n) : 0; v.kids = true;
    return v;
  }

  function renderResult(r) {
    show('result');
    var sc = viewScore(r), an = analysis(sc), lv = sc.level, d = new Date(r.date), w = r.who;
    window._ivyLast = r;
    $('rName').textContent = w.name ? w.name + ' 학생' : '학생 번호 ' + w.no;
    $('rMeta').textContent = r.grade + ' · ' + C.forms[r.form].name + ' ' + r.answers.length + '문항 · ' +
      d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' · 소요 ' + Math.max(1, Math.round(r.durationSec / 60)) + '분' + (w.kind === 'trial' ? ' · 체험 응시' : '');

    drawRing(sc.total, lv.color);
    countUp($('rTotal'), sc.total);
    $('rClass').textContent = sc.glName + ' 레벨'; $('rClass').style.color = lv.color;
    $('rClassEn').textContent = sc.gradeEq;
    $('rL').textContent = '약 ' + fmtL(sc.L);
    $('rLBand').textContent = '(' + lv.lLabel + ' 구간)';
    $('rAR').textContent = '약 ' + sc.AR.toFixed(1); $('rARnote').textContent = '미국 학년 기준 읽기 수준';
    $('glStrip').innerHTML = glStrip(sc.gl, maxGl(r));
    $('glMax').textContent = IVY.GRADE_LEVELS[maxGl(r)];

    var dg = '';
    C.domains.forEach(function (dm) {
      var x = sc.domains[dm.id];
      if (x.na) return;
      dg += '<div class="dcard2" style="--c:' + dm.color + '">' +
        '<div class="dc-top"><span class="di">' + IVY.icon(dm.icon) + '</span><div><b>' + dm.name + '</b><small>' + dm.en + '</small></div>' +
        '<div class="dc-score"><b>' + Math.round(x.score) + '</b><small>/100</small></div></div>' +
        '<div class="bar"><i data-w="' + Math.max(2, x.score) + '"></i></div>' +
        '<div class="dc-meta"><span>도달 난이도 <b>L' + x.reached.toFixed(1) + '</b></span><span>맞힌 문항 ' + x.right + '/' + x.total + '</span></div>' +
        (x.early ? '<div class="early">' + IVY.icon('think') + C.earlyExitNote + '</div>' : '') +
        '</div>';
    });
    $('domGrid').innerHTML = dg;
    setTimeout(function () { document.querySelectorAll('#domGrid .bar i').forEach(function (i) { i.style.width = i.getAttribute('data-w') + '%'; }); }, 150);

    var strong = an.strong, weak = an.weak;
    $('strengths').innerHTML = strong.map(function (o) {
      return '<div class="sw-item good" style="--c:' + o.dm.color + '"><b>' + IVY.icon('check') + o.dm.name + ' ' + Math.round(o.x.score) + '점</b><p>' + (o.x.score >= 50 ? o.dm.good : '여러 영역 가운데 가장 힘을 낸 영역이에요. 이 영역부터 자신감을 키워 가요.') + '</p></div>';
    }).join('');
    $('weaknesses').innerHTML = weak.length ? weak.map(function (o) {
      return '<div class="sw-item" style="--c:' + o.dm.color + '"><b>' + IVY.icon('target') + o.dm.name + ' ' + Math.round(o.x.score) + '점</b><p>' + o.dm.tip + '</p></div>';
    }).join('') : '<p class="muted">' + evenNote(an) + ' 지금처럼 꾸준히 읽기를 이어 가세요.</p>';

    drawChart(r.answers, S ? S.order : C.domains.map(function (x) { return x.id; }), chartTop(r));

    $('resultGuide').innerHTML = guideHTML(sc, false);

    var rows = '<tr><th>#</th><th>영역</th><th>난이도</th><th>문제</th><th>학생 답</th><th>정답</th><th></th><th>시간</th><th>듣기</th></tr>';
    r.answers.forEach(function (a) {
      if (a.skipped) { rows += '<tr class="skip"><td>' + a.order + '</td><td>' + DOM[a.d].name + '</td><td colspan="7">조기 종료로 풀지 않음 (틀린 것으로 계산)</td></tr>'; return; }
      var it = itemById(a.id) || {};
      var qt = it.say ? '[듣기] ' + (typeof it.say === 'string' ? it.say : (it.say || []).map(function (l) { return l.who + ': ' + l.t; }).join(' / ')) + ' → ' + it.q : it.q;
      rows += '<tr><td>' + a.order + '</td><td>' + DOM[a.d].name + '</td><td>L' + a.lv + '</td><td class="qcell">' + esc(qt) + '</td><td>' + esc(a.picked) + '</td><td>' + esc(a.answer) + '</td><td class="' + (a.correct ? 'ok">○' : 'no">✕') + '</td><td>' + a.sec + '초</td><td>' + (a.d === 'LSN' ? a.plays + '번' : '-') + '</td></tr>';
    });
    rows += '<tr class="ref"><td colspan="9">참고용 정답 점수(v2.2 방식, 반 배정에는 안 씀): ' + C.domains.filter(function (dm) { return !sc.domains[dm.id].na; }).map(function (dm) { return dm.name + ' ' + sc.domains[dm.id].refScore; }).join(' · ') + ' · 점수 기준 ' + C.scoringVersion + '</td></tr>';
    $('detailTable').innerHTML = rows;
    $('disclaimer').textContent = '※ ' + (sc.kids ? '유아부 점수는 맞힌 비율입니다. ' : '') + scaleNote(r) + C.disclaimer + ' 점수 구간과 AR 범위는 시범 운영에서 NELT 결과와 비교해 고쳐 나갈 예정입니다.';
  }

  function chartTop(r) { return Math.max(5, C.forms[r.form].maxLevel || 5); }
  function scaleNote(r) { return C.forms[r.form].maxLevel > 5 ? '중등형 점수는 중3 수준을 100점으로 합니다. 초등 시험 점수와 바로 견주지 말고 학년 레벨로 견주세요. ' : ''; }

  function countUp(el, to) {
    var t0 = performance.now(), dur = 1200;
    (function step(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  function drawRing(v, color) {
    var r = 64, len = 2 * Math.PI * r;
    $('totalRing').innerHTML = '<circle cx="80" cy="80" r="' + r + '" stroke="#eeedfb" stroke-width="14" fill="none"/>' +
      '<circle id="ringArc" cx="80" cy="80" r="' + r + '" stroke="' + color + '" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="' + len + '" stroke-dashoffset="' + len + '" transform="rotate(-90 80 80)" style="transition:stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)"/>';
    setTimeout(function () { var a = document.getElementById('ringArc'); if (a) a.style.strokeDashoffset = len * (1 - v / 100); }, 60);
  }

  /* 영역 색을 글씨에 쓸 때는 같은 색을 진하게 (흰 바탕에서 또렷하게) */
  function dark(hex) {
    var ink = [29, 33, 64];
    return 'rgb(' + [1, 3, 5].map(function (p, i) { return Math.round(parseInt(hex.substr(p, 2), 16) * .6 + ink[i] * .4); }).join(',') + ')';
  }

  function chartSVG(answers, order, W, top) {
    top = top || 5;
    var real = answers.filter(function (a) { return !a.skipped; });
    var H = W < 500 ? 240 : 270, pl = 40, pr = 12, pt = 40, pb = 30, n = real.length;
    var dot = Math.max(2.8, Math.min(W < 500 ? 4.5 : 6, (W - pl - pr - 24) / Math.max(1, n - 1) * .46));   // 문항이 많아도 점이 겹치지 않게
    var x = function (i) { return pl + 12 + (W - pl - pr - 24) * (n <= 1 ? 0.5 : i / (n - 1)); };
    var y = function (v) { return pt + (H - pt - pb) * (1 - (v - 1) / (top - 1)); };
    var g = '', start = 0;
    order.forEach(function (id) {
      var cnt = real.filter(function (a) { return a.d === id; }).length; if (!cnt) return;
      var x0 = start === 0 ? pl : (x(start - 1) + x(start)) / 2, x1 = start + cnt >= n ? W - pr : (x(start + cnt - 1) + x(start + cnt)) / 2;
      g += '<rect x="' + x0 + '" y="' + (pt - 32) + '" width="' + (x1 - x0) + '" height="' + (H - pb - pt + 32) + '" fill="' + DOM[id].color + '" opacity=".07"/>' +
        '<text x="' + ((x0 + x1) / 2) + '" y="' + (pt - 16) + '" font-size="12" font-weight="700" fill="' + dark(DOM[id].color) + '" text-anchor="middle">' + DOM[id].name + '</text>';
      start += cnt;
    });
    for (var v = 1; v <= top; v++) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#eceaf6"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4) + '" font-size="11" fill="#636883" text-anchor="end">L' + v + '</text>';
    g += '<path d="' + real.map(function (a, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(a.lv).toFixed(1); }).join(' ') + '" fill="none" stroke="#c9c7e6" stroke-width="2.5" stroke-linejoin="round"/>';
    real.forEach(function (a, i) {
      g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(a.lv).toFixed(1) + '" r="' + dot.toFixed(1) + '" fill="' + (a.correct ? '#10b981' : '#fff') + '" stroke="' + (a.correct ? '#fff' : '#ef4444') + '" stroke-width="' + (dot < 4 ? 1.4 : a.correct ? 2 : 2.5) + '"/>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="문제 난이도 변화">' + g + '</svg>' +
      '<div class="legend"><span><b style="color:#10b981">●</b> 맞힘</span><span><b style="color:#ef4444">○</b> 틀림</span><span>가로: 문제 순서 · 세로: 난이도 L1~L' + top + '</span></div>';
  }
  function drawChart(answers, order, top) {
    $('chart').innerHTML = chartSVG(answers, order, Math.round(Math.min(860, Math.max(320, $('chart').clientWidth || 860))), top);
  }

  /* ---------- 학부모용 A4 결과지 ---------- */
  /* 보완할 점이 따로 없을 때: 점수가 정말 높을 때만 '높아요' 라고 말함 */
  function evenNote(an) { return an.list.every(function (o) { return o.x.score >= 75; }) ? '모든 영역이 고르게 높아요.' : '영역마다 점수가 고르게 나왔어요.'; }
  function analysis(sc) {
    var list = C.domains.filter(function (dm) { return !sc.domains[dm.id].na; }).map(function (dm) { return { dm: dm, x: sc.domains[dm.id] }; });
    var sorted = list.slice().sort(function (a, b) { return b.x.score - a.x.score; });
    var avg = list.reduce(function (t, o) { return t + o.x.score; }, 0) / list.length;
    var strong = sorted.filter(function (o) { return !o.x.early && o.x.score >= Math.max(50, avg); }).slice(0, 2);
    if (!strong.length) strong = [sorted[0]];
    var weak = sorted.slice().reverse().filter(function (o) { return strong.indexOf(o) < 0 && (o.x.early || o.x.score < Math.max(70, avg)); }).slice(0, 2);
    if (!weak.length) weak = [sorted[sorted.length - 1]].filter(function (o) { return strong.indexOf(o) < 0; });
    return { list: list, strong: strong, weak: weak };
  }
  /* 학년 레벨 줄: 유치 · 초1~6 · 중1~3 · 고1~3, 지금 레벨 칠하기. 시험이 잴 수 있는 곳은 시험 형태마다 다름 (config.js forms 의 maxGl) */
  function maxGl(r) { return C.forms[r.form].maxGl || r.score.maxGl || 6; }
  function glStrip(gl, maxGl) {
    return IVY.GRADE_LEVELS.map(function (n, i) {
      var grp = i === 0 ? 'k' : i <= 6 ? 'e' : i <= 9 ? 'm' : 'h';
      return '<span class="gl ' + grp + (i === gl ? ' on' : i < gl ? ' past' : '') + (i > (maxGl || 6) ? ' out' : '') + '">' + n + '</span>';
    }).join('');
  }
  function bookPicks(r) {
    if (!r.books) r.books = IVY.pickBooks(r.score, C, IVY.books || [], (r.who.no || r.who.name || '') + r.date, 8);
    return r.books;
  }
  function bookListHTML(bk, sheet) {
    var sc = window._ivyLast && window._ivyLast.score;
    var head = sheet ? '' : '<p class="bk-note">학생 예상 AR <b>약 ' + (sc && sc.AR != null ? sc.AR.toFixed(1) : '-') + '</b> 가까이에서, 학원에 있는 책 가운데 골랐어요. 같은 시리즈는 2권까지만 넣었어요.</p>';
    if (sheet) {
      return '<ol class="s-bk">' + bk.list.map(function (b) {
        return '<li><span class="t">' + esc(b.title) + (b.below ? ' <em class="bk-easy">쉬운 책</em>' : '') + '</span>' +
          '<span class="a">' + b.atos.toFixed(1) + '</span><span class="q">' + (b.quiz ? 'Q ' + b.quiz : (b.ar ? 'AR' : '자체')) + '</span><span class="c">☐</span></li>';
      }).join('') + '</ol>';
    }
    var rows = bk.list.map(function (b, i) {
      return '<tr><td class="n">' + (i + 1) + '</td><td class="t">' + esc(b.title) + (b.below ? ' <em class="bk-easy">한 단계 쉬운 책</em>' : '') + '</td>' +
        '<td class="a">' + b.atos.toFixed(1) + '</td><td class="q">' + (b.quiz ? 'AR 퀴즈 ' + b.quiz : (b.ar ? 'AR' : '학원 자체')) + '</td>' +
        '<td class="c">' + (b.copies ? b.copies + '권' : '-') + '</td></tr>';
    }).join('');
    return head + '<table class="bk-table"><tr><th>#</th><th>책 제목</th><th>ATOS</th><th>퀴즈</th><th>학원 보유</th></tr>' + rows + '</table>';
  }
  function status(x, kids) {
    if (kids) return x.score >= 80 ? ['아주 잘해요', '#059669'] : x.score >= 50 ? ['잘하고 있어요', '#2563eb'] : ['이제 시작이에요', '#b45309'];
    if (x.early) return ['기초 다지기', '#c2410c'];
    if (x.score >= 75) return ['우수', '#059669'];
    if (x.score >= 50) return ['보통', '#2563eb'];
    return ['보완 필요', '#c2410c'];
  }
  function ringSVG(v, color, size) {
    var r = 64, len = 2 * Math.PI * r;
    return '<svg viewBox="0 0 160 160" width="' + size + '" height="' + size + '"><circle cx="80" cy="80" r="' + r + '" stroke="#eeedfb" stroke-width="14" fill="none"/>' +
      '<circle cx="80" cy="80" r="' + r + '" stroke="' + color + '" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="' + len + '" stroke-dashoffset="' + (len * (1 - v / 100)) + '" transform="rotate(-90 80 80)"/>' +
      '<text x="80" y="88" text-anchor="middle" font-size="44" font-weight="900" fill="#1d2140">' + Math.round(v) + '</text><text x="80" y="110" text-anchor="middle" font-size="11" fill="#636883">종합 지수 / 100</text></svg>';
  }

  function buildSheet(r, withDetail) {
    var sc = viewScore(r), lv = sc.level, w = r.who, d = new Date(r.date), A = C.academy, an = analysis(sc);
    var dateStr = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    var next = new Date(d); next.setMonth(next.getMonth() + C.retestMonths);
    var name = w.kind === 'member' ? (w.name || '학생 번호 ' + w.no) : w.name;
    var head = '<header class="s-head"><div class="s-brand"><span class="mark">IVY</span><div><b>' + A.name + '</b><small>' + A.en + '</small></div></div>' +
      '<div class="s-title"><span class="ivelt ivelt-sm" role="img" aria-label="IVELT 아이비 영어 레벨테스트"><b class="ivelt-w" aria-hidden="true"><i>I</i><i>V</i><i>E</i><i>L</i><i>T</i></b><small>아이비 영어 레벨테스트</small></span><b>아이비 영어 내비게이션 결과지</b></div></header>';
    var p1 = '<div class="a4">' + head +
      '<table class="s-info"><tr><th>이름</th><td>' + esc(name) + '</td><th>학년</th><td>' + esc(r.grade) + '</td><th>구분</th><td>' + (w.kind === 'member' ? '재원생' : '외부 학생 (체험 응시)') + '</td></tr>' +
      '<tr><th>응시일</th><td>' + dateStr + '</td><th>시험</th><td>' + C.forms[r.form].name + ' ' + r.answers.length + '문항</td><th>소요 시간</th><td>' + Math.max(1, Math.round(r.durationSec / 60)) + '분</td></tr></table>' +

      '<section class="s-sum"><div class="s-ring">' + ringSVG(sc.total, lv.color, 120) + '</div>' +
      '<div class="s-cls"><small>학년 레벨</small><b style="color:' + lv.color + '">' + sc.glName + ' 레벨</b><p>' + sc.gradeEq + '</p></div>' +
      '<div class="s-facts"><div><small>예상 읽기 수준</small><b>약 ' + fmtL(sc.L) + '</b><em>' + lv.lLabel + ' 구간</em></div><div><small>AR 수준 (추정)</small><b>약 ' + sc.AR.toFixed(1) + '</b><em>미국 학년 기준 읽기 수준</em></div></div></section>' +
      '<div class="gl-strip s-gl">' + glStrip(sc.gl, maxGl(r)) + '</div>' +

      '<h3><span>1</span>영역별 진단 결과</h3><table class="s-dom"><tr><th>영역</th><th>점수</th><th class="w">점수 막대</th><th>도달 난이도</th><th>맞힌 문항</th><th>평가</th></tr>' +
      an.list.map(function (o) {
        var st = status(o.x, sc.kids);
        return '<tr><td><b style="color:' + dark(o.dm.color) + '">' + o.dm.name + '</b><small>' + o.dm.what + '</small></td><td class="num">' + Math.round(o.x.score) + '</td>' +
          '<td class="w"><div class="s-bar"><i style="width:' + Math.max(2, o.x.score) + '%;background:' + o.dm.color + '"></i></div></td>' +
          '<td>L' + o.x.reached.toFixed(1) + '</td><td>' + o.x.right + ' / ' + o.x.total + '</td><td><span class="s-st" style="--c:' + st[1] + '">' + st[0] + '</span></td></tr>' +
          '';
      }).join('') + '</table>' +
      (an.list.some(function (o) { return o.x.early; }) ? '<p class="s-early-note">※ ' + an.list.filter(function (o) { return o.x.early; }).map(function (o) { return o.dm.name; }).join('·') + ': ' + C.earlyExitNote + '</p>' : '') +

      '<div class="s-two"><div><h3><span>2</span>잘하는 점</h3>' + an.strong.map(function (o) {
        return '<p class="s-pt good"><b>' + o.dm.name + '</b> ' + (o.x.score >= 50 ? o.dm.good : '여러 영역 가운데 가장 힘을 낸 영역이에요.') + '</p>';
      }).join('') + '</div><div><h3><span>3</span>보완할 점</h3>' + (an.weak.length ? an.weak.map(function (o) {
        return '<p class="s-pt"><b>' + o.dm.name + '</b> ' + o.dm.tip + '</p>';
      }).join('') : '<p class="s-pt good">' + evenNote(an) + '</p>') + '</div></div>' +

      '<h3><span>4</span>학습 안내 <small>' + sc.glName + ' 레벨 · AR 약 ' + sc.AR.toFixed(1) + '</small></h3>' + guideHTML(sc, true) +

      '<footer class="s-foot"><p>※ ' + (sc.kids ? '유아부 점수는 맞힌 비율입니다. ' : '') + scaleNote(r) + C.disclaimer + '</p><p>다음 진단은 ' + next.getFullYear() + '년 ' + (next.getMonth() + 1) + '월쯤(' + C.retestMonths + '개월 뒤) 다시 보시면 성장 정도를 비교할 수 있어요.</p>' +
      '<p class="s-addr"><b>' + A.name + '</b> · ' + A.tagline + ' · ' + A.address + '</p></footer></div>';

    if (!withDetail) return p1;
    var th = '<tr><th>#</th><th>영역</th><th>난이도</th><th>문제</th><th>학생 답</th><th>정답</th><th></th></tr>';
    // 긴 문제가 많아도 인쇄할 때 아래가 잘리지 않게, 줄 높이를 어림해 쪽을 나눔
    var lines = function (s, per) { var n = 0; String(s || '').split('').forEach(function (ch) { n += ch > '\u1100' ? 1.8 : 1; }); return Math.ceil(n / per) || 1; };
    var tall = r.answers.map(function (x) {
      if (x.skipped) return 24;
      var it = itemById(x.id) || {};
      return 8 + 16.5 * Math.max(lines(it.q, 46), lines(x.picked, 25), lines(x.answer, 25));
    });
    var rows = r.answers.map(function (x) {
      if (x.skipped) return '<tr><td>' + x.order + '</td><td>' + DOM[x.d].name + '</td><td colspan="5">조기 종료로 풀지 않음</td></tr>';
      var it = itemById(x.id) || {};
      return '<tr><td>' + x.order + '</td><td>' + DOM[x.d].name + '</td><td>L' + x.lv + '</td><td class="q">' + esc(it.q) + '</td><td>' + esc(x.picked) + '</td><td>' + esc(x.answer) + '</td><td class="' + (x.correct ? 'ok">○' : 'no">✕') + '</td></tr>';
    });
    var pages = '', first = true;
    while (rows.length) {
      var room = first ? 600 : 940, cnt = 0;
      while (cnt < rows.length && (cnt === 0 || room >= tall[cnt])) { room -= tall[cnt]; cnt++; }
      var chunk = rows.splice(0, cnt); tall.splice(0, cnt);
      pages += '<div class="a4">' + head +
        (first ? '<h3><span>5</span>문제 난이도 변화</h3><div class="s-chart">' + chartSVG(r.answers, C.domains.map(function (x) { return x.id; }), 700, chartTop(r)) + '</div><h3><span>6</span>문제별 결과</h3>' : '<h3><span>6</span>문제별 결과 (이어서)</h3>') +
        '<table class="s-detail">' + th + chunk.join('') + '</table></div>';
      first = false;
    }
    return p1 + pages;
  }

  function openSheet() {
    var r = window._ivyLast; if (!r) return;
    $('sheetPages').innerHTML = buildSheet(r, $('sheetDetail').checked);
    $('sheetModal').hidden = false; document.body.classList.add('sheet-open');
  }
  $('sheetBtn').addEventListener('click', openSheet);
  $('sheetDetail').addEventListener('change', openSheet);
  $('sheetClose').addEventListener('click', function () { $('sheetModal').hidden = true; document.body.classList.remove('sheet-open'); });
  $('sheetPrint').addEventListener('click', function () { window.print(); });

  /* 결과 복사 / 인쇄 / 처음으로 */
  $('copyBtn').addEventListener('click', function () {
    var r = window._ivyLast; if (!r) return;
    var sc = viewScore(r), w = r.who;
    var text = '[' + C.academyName + ' ' + C.testName + ']\n' +
      (w.name ? '이름: ' + w.name : '학생 번호: ' + w.no) + ' (' + r.grade + ', ' + C.forms[r.form].name + ')\n' +
      '종합 지수: ' + Math.round(sc.total) + '점 → 학년 레벨 ' + sc.glName + ' (AR 약 ' + sc.AR.toFixed(1) + ', ' + sc.gradeEq + ')\n' +
      '예상 읽기 수준: 약 ' + fmtL(sc.L) + ' (내부 참고용 추정치)\n' +
      '영역: ' + C.domains.filter(function (dm) { return !sc.domains[dm.id].na; }).map(function (dm) { return dm.name + ' ' + Math.round(sc.domains[dm.id].score); }).join(' · ');
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
      function () { toast('결과를 복사했어요. 문자나 카톡에 붙여 넣으세요.'); },
      function () { window.prompt('아래 글을 복사하세요', text); });
  });

  $('againBtn').addEventListener('click', function () { location.href = location.pathname + location.search; });

  /* ---------- 5. 선생님 화면 (관리자) ---------- */
  var adminPw = null, adminRows = [];
  function rowToResult(x) {
    var sc = x.domains || {};
    sc.level = C.levels.find(function (l) { return l.cls === x.class_name; }) || sc.level || C.levels[C.levels.length - 1];
    var g = C.grades.find(function (gg) { return gg.label === x.grade; });
    return {
      who: { kind: x.kind, name: x.name, phone: x.phone, consentBy: x.guardian, grade: g },
      grade: x.grade, form: x.form || (g && g.form) || 'STANDARD', date: x.created_at,
      durationSec: x.duration_sec || 0, score: sc, answers: x.answers || [], books: x.books, scoringVersion: x.scoring_version
    };
  }
  function fmtDate(t) { var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function rosterCell(x) {
    if (x.kind !== 'member') return '';
    if (x.roster_match === 'one') return '<span class="tag-ok">✓ ' + esc(x.roster_class || '') + '</span>';
    if (x.roster_match === 'many') return '<span class="tag-warn">같은 이름 여럿</span>';
    if (x.roster_match === 'none') return '<span class="tag-warn">명단에 없음</span>';
    return '';
  }
  function adminFiltered() {
    var q = $('adminSearch').value.trim(), k = $('adminKind').value;
    return adminRows.filter(function (x) { return (!q || x.name.indexOf(q) >= 0) && (!k || x.kind === k); });
  }
  function drawAdmin() {
    var rows = adminFiltered();
    $('adminCount').textContent = rows.length + '건' + (rows.length !== adminRows.length ? ' (전체 ' + adminRows.length + '건)' : '');
    $('adminTable').innerHTML = '<thead><tr><th>날짜</th><th>이름</th><th>구분</th><th>학년</th><th>추천 반</th><th>학년 레벨</th><th>AR</th><th>종합</th><th>어휘</th><th>듣기</th><th>문법</th><th>독해</th><th>학원 명단</th><th>연락처 · 보호자</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (x) {
        var dm = (x.domains && x.domains.domains) || {};
        function d(id) { return dm[id] ? Math.round(dm[id].score) : '-'; }
        return '<tr><td>' + esc(fmtDate(x.created_at)) + '</td><td class="nm">' + esc(x.name) + '</td><td>' + (x.kind === 'member' ? '원생' : '<span class="tag-trial">체험</span>') + '</td><td>' + esc(x.grade) + '</td>' +
          '<td>' + esc(x.class_name) + '</td><td>' + esc(x.grade_level || '-') + '</td><td>' + (x.ar != null ? Number(x.ar).toFixed(1) : '-') + '</td><td><b>' + (x.total != null ? Math.round(x.total) : '-') + '</b></td>' +
          '<td>' + d('VOC') + '</td><td>' + d('LSN') + '</td><td>' + d('GRM') + '</td><td>' + d('RDG') + '</td>' +
          '<td>' + rosterCell(x) + '</td>' +
          '<td>' + esc(x.phone || '') + (x.guardian ? ' · ' + esc(x.guardian) : '') + '</td>' +
          '<td class="acts"><button type="button" class="link-btn" data-sheet="' + x.id + '">결과지</button> <button type="button" class="link-btn del" data-del="' + x.id + '">삭제</button></td></tr>';
      }).join('') : '<tr><td colspan="15" class="muted">아직 모인 결과가 없어요.</td></tr>') + '</tbody>';
  }
  function loadAdmin() {
    $('adminCount').textContent = '불러오는 중…';
    return IVY.server.adminResults(adminPw).then(function (rows) {
      adminRows = rows || []; $('adminLogin').hidden = true; $('adminPanel').hidden = false; drawAdmin();
      IVY.server.adminRosterInfo(adminPw).then(function (info) {
        var d = info && info.synced_at ? new Date(info.synced_at) : null;
        $('rosterInfo').textContent = info && info.count ? '자람뜰 원생 명단 ' + info.count + '명 연결됨 (' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 기준)' : '자람뜰 원생 명단이 아직 연결되지 않았어요.';
      }, function () {});
    }, function (e) {
      adminPw = null; $('adminPanel').hidden = true; $('adminLogin').hidden = false;
      formError('adminError', e.code === 'bad_password' ? '관리자 비밀번호가 맞지 않아요.' : '학원 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
    });
  }
  $('adminLogin').addEventListener('submit', function (e) {
    e.preventDefault();
    var pw = $('adminPw').value.trim(); if (!pw) return formError('adminError', '관리자 비밀번호를 넣어 주세요.');
    formError('adminError', ''); adminPw = pw; $('adminPw').value = ''; loadAdmin();
  });
  $('adminSearch').addEventListener('input', drawAdmin);
  $('adminKind').addEventListener('change', drawAdmin);
  $('adminReload').addEventListener('click', loadAdmin);
  $('adminTable').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var id = +(b.getAttribute('data-sheet') || b.getAttribute('data-del'));
    var x = adminRows.find(function (r) { return r.id === id; }); if (!x) return;
    if (b.hasAttribute('data-sheet')) { window._ivyLast = rowToResult(x); openSheet(); return; }
    if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = '정말 삭제?'; setTimeout(function () { b.removeAttribute('data-sure'); b.textContent = '삭제'; }, 4000); return; }
    IVY.server.adminDelete(adminPw, id).then(function () { adminRows = adminRows.filter(function (r) { return r.id !== id; }); drawAdmin(); toast(x.name + ' 결과를 지웠어요.'); },
      function () { toast('지우지 못했어요. 다시 해 주세요.'); });
  });
  $('adminCopy').addEventListener('click', function () {
    var head = ['날짜', '이름', '구분', '학년', '추천 반', '학년 레벨', 'AR', '종합', '어휘', '듣기', '문법', '독해', '학원 명단', '연락처', '보호자'];
    var lines = [head.join('\t')].concat(adminFiltered().map(function (x) {
      var dm = (x.domains && x.domains.domains) || {};
      function d(id) { return dm[id] ? Math.round(dm[id].score) : ''; }
      return [new Date(x.created_at).toLocaleString('ko-KR'), x.name, x.kind === 'member' ? '원생' : '체험', x.grade, x.class_name, x.grade_level || '',
        x.ar != null ? Number(x.ar).toFixed(1) : '', x.total != null ? Math.round(x.total) : '', d('VOC'), d('LSN'), d('GRM'), d('RDG'), x.kind === 'member' ? ({ one: x.roster_class || '확인', many: '같은 이름 여럿', none: '명단에 없음' }[x.roster_match] || '') : '', x.phone || '', x.guardian || ''].join('\t');
    }));
    (navigator.clipboard ? navigator.clipboard.writeText(lines.join('\n')) : Promise.reject()).then(
      function () { toast('표를 복사했어요. 엑셀에 붙여 넣으세요.'); }, function () { toast('복사하지 못했어요.'); });
  });
  $('pwSave').addEventListener('click', function () {
    var which = $('pwWhich').value, np = $('pwNew').value.trim();
    if (np.length < 4) return toast('새 비밀번호는 4자 이상으로 해 주세요.');
    IVY.server.adminSetPassword(adminPw, which, np).then(function () {
      $('pwNew').value = '';
      if (which === 'admin') adminPw = np;
      toast((which === 'admin' ? '관리자' : '원생') + ' 비밀번호를 바꿨어요.');
    }, function () { toast('바꾸지 못했어요. 다시 해 주세요.'); });
  });

  show('intro');
  cleanOld();
  checkResume();
  checkPending();
})();
