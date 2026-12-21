/* =========================================================
   아이비어학원 영어 레벨테스트 - 화면 동작 (기획서 v2.3)
   시작 → 응시자 확인 → 시험 안내 → 소리 확인 → 적응형 시험 → 결과 리포트
   ========================================================= */
(function () {
  var IVY = window.IVY, C = IVY.config, E = IVY.Engine;
  var $ = function (id) { return document.getElementById(id); };
  var DOM = {}; C.domains.forEach(function (d) { DOM[d.id] = d; });
  var SAVE_KEY = 'ivyLT_progress', PREF_KEY = 'ivyLT_timerVisible';

  /* ---------- 홈페이지 안(iframe)에 넣었을 때 ---------- */
  var embedded = window.self !== window.top || /[?&]embed=1/.test(location.search);
  if (embedded) document.body.classList.add('embedded');
  function tellParent(msg) {
    if (window.parent && window.parent !== window) { try { window.parent.postMessage(msg, '*'); } catch (e) {} }
  }
  function sendHeight() { tellParent({ type: 'ivy-leveltest-height', height: document.documentElement.scrollHeight }); }
  if ('ResizeObserver' in window) new ResizeObserver(sendHeight).observe(document.body);

  /* ---------- 공통 ---------- */
  var SCREENS = ['intro', 'member', 'trial', 'guide', 'sound', 'test', 'loading', 'result'];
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
    C.grades.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'grade-btn'; b.textContent = g.label;
      b.addEventListener('click', function () {
        picked[key] = g;
        grid.querySelectorAll('.grade-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
      grid.appendChild(b);
    });
  });

  $('roleMember').addEventListener('click', function () { show('member'); setTimeout(function () { $('memberNo').focus(); }, 300); });
  $('roleTrial').addEventListener('click', function () { show('trial'); setTimeout(function () { $('trialName').focus(); }, 300); });
  $('topAdmin').addEventListener('click', function () { toast('선생님 관리 화면은 다음 단계에서 만들어요.'); });
  $('heroStart').addEventListener('click', function () { $('roleBlock').scrollIntoView({ behavior: 'smooth' }); });
  $('heroHow').addEventListener('click', function () { $('howBlock').scrollIntoView({ behavior: 'smooth' }); });
  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-back')); });
  });

  function formError(id, msg) { var el = $(id); el.textContent = msg; el.hidden = !msg; }

  ['memberNo', 'memberPin'].forEach(function (id) { $(id).addEventListener('input', function () { this.value = this.value.replace(/\D/g, ''); }); });
  $('memberForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var no = $('memberNo').value.trim(), pin = $('memberPin').value.trim();
    if (no.length < 3) return formError('memberError', '학생 번호를 넣어 주세요.');
    if (!/^\d{4}$/.test(pin)) return formError('memberError', '비밀번호 숫자 4자리를 넣어 주세요.');
    if (!picked.member) return formError('memberError', '학년을 골라 주세요.');
    formError('memberError', '');
    who = { kind: 'member', no: no, name: '', grade: picked.member };  // PIN 확인은 Supabase 연결 때 서버에서 함
    openGuide('member');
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
      ? '학생 번호 ' + who.no + ' · ' + g.label
      : who.name + ' 학생 · ' + g.label + ' · 체험 응시';
    var html = '';
    C.domains.forEach(function (d, i) {
      var n = form.counts[d.id]; total += n;
      html += '<div class="ga" style="--c:' + d.color + '"><span class="ga-step">' + (i + 1) + '</span><span class="ga-icon">' + IVY.icon(d.icon) + '</span><b>' + d.name + '</b><small>' + n + '문항</small></div>';
      if (i < C.domains.length - 1) html += '<span class="ga-arrow" aria-hidden="true">›</span>';
    });
    $('guideAreas').innerHTML = html;
    $('guideForm').innerHTML = '<b>' + form.name + '</b> · ' + total + '문항 · ' + form.minutes +
      (g.form === 'SHORT' ? '<small>저학년은 짧게 봐요</small>' : '');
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
    var started = false, a = new Audio(src);
    if (curAudio) { try { curAudio.pause(); } catch (e) {} }
    curAudio = a;
    a.onplaying = function () { started = true; };
    a.onended = function () { done && done(); };
    a.onerror = function () { if (!started) fallback(); else done && done(); };
    a.play().catch(function () { if (!started) fallback(); });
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

  function studentKey(w) { return w.kind === 'member' ? 'm:' + w.no : 't:' + w.name + ':' + String(w.phone).replace(/\D/g, ''); }
  function itemById(id) { return IVY.items.find(function (x) { return x.id === id; }); }

  function startTest() {
    var seen = load('ivyLT_seen_' + studentKey(who)) || [];   // 재응시: 지난 시험 문항 빼기
    S = E.create({ config: C, grade: who.grade, exclude: seen });
    document.body.classList.toggle('young', who.grade.form === 'SHORT');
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

  function saveProgress() {
    store(SAVE_KEY, { who: who, S: S, view: view && { id: view.item.id, opts: view.opts, plays: view.plays }, savedAt: Date.now() });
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
    var chip = $('qChip'); chip.textContent = d.name + ' · ' + d.en; chip.style.background = d.color;
    $('qNum').textContent = 'QUESTION ' + n;
    var ask = it.ask || (it.d === 'LSN' ? '잘 듣고 물음에 알맞은 답을 고르세요.' : it.p ? '글을 읽고 물음에 알맞은 답을 고르세요.' : '알맞은 답을 고르세요.');
    $('qAsk').textContent = ask;
    var qt = $('qText'); qt.textContent = it.q; qt.classList.toggle('pic', isPic(it.q));
    var hasP = !!it.p;
    $('passage').hidden = !hasP; $('qWrap').classList.toggle('has-passage', hasP);
    if (hasP) $('passageText').textContent = IVY.passages[it.p];

    var isL = it.d === 'LSN';
    $('listenBox').hidden = !isL;
    if (isL) updatePlays();

    var pics = view.opts.every(isPic);
    var box = $('options'); box.innerHTML = ''; box.classList.toggle('pics', pics);
    view.opts.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt' + (pics ? ' pic' : ''); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
      b.innerHTML = '<span class="key">' + 'ABCD'[i] + '</span><span class="otext">' + esc(o) + '</span>';
      b.addEventListener('click', function () { choose(i); });
      box.appendChild(b);
    });
    choice = null;
    $('nextBtn').disabled = true;
    $('nextBtn').innerHTML = n === total ? '결과 보기 ' + IVY.icon('check') : '다음 문제 ' + IVY.icon('arrow');
    $('timerHint').textContent = '권장 ' + d.sec + '초';
    tick();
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
    playAudio(view.item, function () { $('listenBox').classList.remove('playing'); updatePlays(); });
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
    var mins = (Date.now() - p.savedAt) / 60000;
    if (mins > C.resumeMinutes) { store(SAVE_KEY); return; }
    var w = p.who, name = w.kind === 'member' ? '학생 번호 ' + w.no : w.name + ' 학생';
    $('resumeTitle').textContent = name + '이(가) 풀던 시험이 있어요';
    $('resumeSub').textContent = p.S.answers.length + '문항까지 풀었어요 · ' + Math.round(mins) + '분 전';
    $('resumeBox').hidden = false;
    $('resumeBtn').onclick = function () {
      who = p.who; S = p.S;
      document.body.classList.toggle('young', who.grade.form === 'SHORT');
      enterTest();
      var it = p.view && itemById(p.view.id);
      if (it && S.pending) { view = { item: it, opts: p.view.opts, plays: p.view.plays, shownAt: Date.now() }; renderQuestion(); }
      else nextQuestion();
    };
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
    store('ivyLT_seen_' + studentKey(who), S.answers.filter(function (a) { return a.id; }).map(function (a) { return a.id; }));
    var hist = load('ivyLT_history') || [];
    hist.unshift({ who: who.kind === 'member' ? { kind: 'member', no: who.no } : { kind: 'trial', name: who.name }, grade: r.grade, date: r.date, total: sc.total, cls: sc.level.cls, gl: sc.glName, AR: sc.AR, L: sc.L });
    store('ivyLT_history', hist.slice(0, 200));
    tellParent({ type: 'ivy-leveltest-result', result: { grade: r.grade, form: r.form, total: sc.total, className: sc.level.cls, gradeLevel: sc.glName, arEstimate: sc.AR, L: sc.L, ar: sc.level.ar, domains: sc.domains } });
    setTimeout(function () { renderResult(r); }, 1300);
  }

  function renderResult(r) {
    show('result');
    var an = analysis(r.score);
    var sc = r.score, lv = sc.level, d = new Date(r.date), w = r.who;
    window._ivyLast = r;
    $('rName').textContent = w.kind === 'member' ? '학생 번호 ' + w.no : w.name + ' 학생';
    $('rMeta').textContent = r.grade + ' · ' + C.forms[r.form].name + ' ' + r.answers.length + '문항 · ' +
      d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' · 소요 ' + Math.max(1, Math.round(r.durationSec / 60)) + '분' + (w.kind === 'trial' ? ' · 체험 응시' : '');

    drawRing(sc.total, lv.color);
    countUp($('rTotal'), sc.total);
    $('rClass').innerHTML = esc(lv.cls) + ' <span class="sub-step">' + sc.glName + ' 레벨</span>'; $('rClass').style.color = lv.color;
    $('rClassEn').textContent = lv.en;
    $('rL').textContent = '약 ' + fmtL(sc.L);
    $('rLBand').textContent = '(' + lv.lLabel + ' 구간)';
    $('rAR').textContent = '약 ' + sc.AR.toFixed(1); $('rARnote').textContent = sc.gradeEq + ' · 반 범위 ' + lv.ar; $('rAR2').textContent = lv.ar;
    $('rFocus').textContent = lv.focus;
    var ladder = '';
    C.levels.slice().reverse().forEach(function (x) {
      ladder += '<div class="rung' + (x === lv ? ' on' : '') + '" style="--c:' + x.color + '">' + x.cls + '<small>AR ' + x.ar + '</small></div>';
    });
    $('ladder').innerHTML = ladder;
    $('glStrip').innerHTML = glStrip(sc.gl);

    var dg = '';
    C.domains.forEach(function (dm) {
      var x = sc.domains[dm.id];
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
    }).join('') : '<p class="muted">네 영역이 고르게 높아요. 지금처럼 꾸준히 읽기를 이어 가세요.</p>';

    drawChart(r.answers, S ? S.order : C.domains.map(function (x) { return x.id; }));

    var bk = bookPicks(r);
    $('books').className = bk.list.length ? 'books-list' : 'books-empty';
    $('books').innerHTML = bk.list.length ? bookListHTML(bk, false) :
      '<span class="bk-ic">' + IVY.icon('book') + '</span><div><b>이 범위에 맞는 학원 책을 찾지 못했어요.</b><p>선생님이 직접 골라 드려요.</p></div>';

    var rows = '<tr><th>#</th><th>영역</th><th>난이도</th><th>문제</th><th>학생 답</th><th>정답</th><th></th><th>시간</th><th>듣기</th></tr>';
    r.answers.forEach(function (a) {
      if (a.skipped) { rows += '<tr class="skip"><td>' + a.order + '</td><td>' + DOM[a.d].name + '</td><td colspan="7">조기 종료로 풀지 않음 (틀린 것으로 계산)</td></tr>'; return; }
      var it = itemById(a.id) || {};
      var qt = it.d === 'LSN' ? '[듣기] ' + (typeof it.say === 'string' ? it.say : (it.say || []).map(function (l) { return l.who + ': ' + l.t; }).join(' / ')) + ' → ' + it.q : it.q;
      rows += '<tr><td>' + a.order + '</td><td>' + DOM[a.d].name + '</td><td>L' + a.lv + '</td><td class="qcell">' + esc(qt) + '</td><td>' + esc(a.picked) + '</td><td>' + esc(a.answer) + '</td><td class="' + (a.correct ? 'ok">○' : 'no">✕') + '</td><td>' + a.sec + '초</td><td>' + (a.d === 'LSN' ? a.plays + '번' : '-') + '</td></tr>';
    });
    rows += '<tr class="ref"><td colspan="9">참고용 정답 점수(v2.2 방식, 반 배정에는 안 씀): ' + C.domains.map(function (dm) { return dm.name + ' ' + sc.domains[dm.id].refScore; }).join(' · ') + ' · 점수 기준 ' + C.scoringVersion + '</td></tr>';
    $('detailTable').innerHTML = rows;
    $('disclaimer').textContent = '※ ' + C.disclaimer + ' 점수 구간과 AR 범위는 시범 운영에서 NELT 결과와 비교해 고쳐 나갈 예정입니다.';
  }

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

  function chartSVG(answers, order, W) {
    var real = answers.filter(function (a) { return !a.skipped; });
    var H = W < 500 ? 230 : 260, pl = 40, pr = 12, pt = 30, pb = 30, n = real.length;
    var x = function (i) { return pl + (W - pl - pr) * (n <= 1 ? 0.5 : i / (n - 1)); };
    var y = function (v) { return pt + (H - pt - pb) * (1 - (v - 1) / 4); };
    var g = '', start = 0;
    order.forEach(function (id) {
      var cnt = real.filter(function (a) { return a.d === id; }).length; if (!cnt) return;
      var x0 = start === 0 ? pl : (x(start - 1) + x(start)) / 2, x1 = start + cnt >= n ? W - pr : (x(start + cnt - 1) + x(start + cnt)) / 2;
      g += '<rect x="' + x0 + '" y="' + (pt - 22) + '" width="' + (x1 - x0) + '" height="' + (H - pb - pt + 22) + '" fill="' + DOM[id].color + '" opacity=".07"/>' +
        '<text x="' + ((x0 + x1) / 2) + '" y="' + (pt - 8) + '" font-size="12" font-weight="700" fill="' + DOM[id].color + '" text-anchor="middle">' + DOM[id].name + '</text>';
      start += cnt;
    });
    for (var v = 1; v <= 5; v++) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#eceaf6"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4) + '" font-size="11" fill="#9a9db6" text-anchor="end">L' + v + '</text>';
    g += '<path d="' + real.map(function (a, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(a.lv).toFixed(1); }).join(' ') + '" fill="none" stroke="#c9c7e6" stroke-width="2.5" stroke-linejoin="round"/>';
    real.forEach(function (a, i) {
      g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(a.lv).toFixed(1) + '" r="' + (W < 500 ? 4.5 : 6) + '" fill="' + (a.correct ? '#10b981' : '#ef4444') + '" stroke="#fff" stroke-width="2"/>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="문제 난이도 변화">' + g + '</svg>' +
      '<div class="legend"><span><b style="color:#10b981">●</b> 맞힘</span><span><b style="color:#ef4444">●</b> 틀림</span><span>가로: 문제 순서 · 세로: 난이도 L1~L5</span></div>';
  }
  function drawChart(answers, order) {
    $('chart').innerHTML = chartSVG(answers, order, Math.round(Math.min(860, Math.max(320, $('chart').clientWidth || 860))));
  }

  /* ---------- 학부모용 A4 결과지 ---------- */
  function analysis(sc) {
    var list = C.domains.map(function (dm) { return { dm: dm, x: sc.domains[dm.id] }; });
    var sorted = list.slice().sort(function (a, b) { return b.x.score - a.x.score; });
    var avg = list.reduce(function (t, o) { return t + o.x.score; }, 0) / list.length;
    var strong = sorted.filter(function (o) { return !o.x.early && o.x.score >= Math.max(50, avg); }).slice(0, 2);
    if (!strong.length) strong = [sorted[0]];
    var weak = sorted.slice().reverse().filter(function (o) { return strong.indexOf(o) < 0 && (o.x.early || o.x.score < Math.max(70, avg)); }).slice(0, 2);
    if (!weak.length) weak = [sorted[sorted.length - 1]].filter(function (o) { return strong.indexOf(o) < 0; });
    return { list: list, strong: strong, weak: weak };
  }
  /* 학년 레벨 줄: 유치 · 초1~6 · 중1~3 · 고1~3, 지금 레벨 칠하기. 시험이 잴 수 있는 곳은 초6까지 */
  function glStrip(gl) {
    return IVY.GRADE_LEVELS.map(function (n, i) {
      var grp = i === 0 ? 'k' : i <= 6 ? 'e' : i <= 9 ? 'm' : 'h';
      return '<span class="gl ' + grp + (i === gl ? ' on' : i < gl ? ' past' : '') + (i > 6 ? ' out' : '') + '">' + n + '</span>';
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
  function status(x) {
    if (x.early) return ['기초 다지기', '#c2410c'];
    if (x.score >= 75) return ['우수', '#059669'];
    if (x.score >= 50) return ['보통', '#2563eb'];
    return ['보완 필요', '#c2410c'];
  }
  function ringSVG(v, color, size) {
    var r = 64, len = 2 * Math.PI * r;
    return '<svg viewBox="0 0 160 160" width="' + size + '" height="' + size + '"><circle cx="80" cy="80" r="' + r + '" stroke="#eeedfb" stroke-width="14" fill="none"/>' +
      '<circle cx="80" cy="80" r="' + r + '" stroke="' + color + '" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="' + len + '" stroke-dashoffset="' + (len * (1 - v / 100)) + '" transform="rotate(-90 80 80)"/>' +
      '<text x="80" y="88" text-anchor="middle" font-size="44" font-weight="900" fill="#1d2140">' + Math.round(v) + '</text><text x="80" y="110" text-anchor="middle" font-size="11" fill="#7a7f9a">종합 지수 / 100</text></svg>';
  }

  function buildSheet(r, withDetail) {
    var sc = r.score, lv = sc.level, w = r.who, d = new Date(r.date), A = C.academy, an = analysis(sc);
    var dateStr = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    var next = new Date(d); next.setMonth(next.getMonth() + C.retestMonths);
    var name = w.kind === 'member' ? (w.name || '학생 번호 ' + w.no) : w.name;
    var head = '<header class="s-head"><div class="s-brand"><span class="mark">IVY</span><div><b>' + A.name + '</b><small>' + A.en + '</small></div></div>' +
      '<div class="s-title"><small>IVY ENGLISH DIAGNOSTIC REPORT</small><b>영어 진단 평가 결과지</b></div></header>';
    var p1 = '<div class="a4">' + head +
      '<table class="s-info"><tr><th>이름</th><td>' + esc(name) + '</td><th>학년</th><td>' + esc(r.grade) + '</td><th>구분</th><td>' + (w.kind === 'member' ? '재원생' : '외부 학생 (체험 응시)') + '</td></tr>' +
      '<tr><th>응시일</th><td>' + dateStr + '</td><th>시험</th><td>' + C.forms[r.form].name + ' ' + r.answers.length + '문항</td><th>소요 시간</th><td>' + Math.max(1, Math.round(r.durationSec / 60)) + '분</td></tr></table>' +

      '<section class="s-sum"><div class="s-ring">' + ringSVG(sc.total, lv.color, 120) + '</div>' +
      '<div class="s-cls"><small>추천 반</small><b style="color:' + lv.color + '">' + lv.cls + ' <span class="sub-step">' + sc.glName + ' 레벨</span></b><em>' + lv.en + '</em><p>수업 중심: ' + lv.focus + '</p></div>' +
      '<div class="s-facts"><div><small>예상 읽기 수준</small><b>약 ' + fmtL(sc.L) + '</b><em>' + lv.lLabel + ' 구간</em></div><div><small>AR 수준 (추정)</small><b>약 ' + sc.AR.toFixed(1) + '</b><em>' + sc.gradeEq + ' · 반 범위 ' + lv.ar + '</em></div></div></section>' +
      '<div class="gl-strip s-gl">' + glStrip(sc.gl) + '</div><div class="s-ladder">' + C.levels.slice().reverse().map(function (x) { return '<span class="' + (x === lv ? 'on' : '') + '" style="--c:' + x.color + '">' + x.cls + '<small>AR ' + x.ar + '</small></span>'; }).join('<i>›</i>') + '</div>' +

      '<h3><span>1</span>영역별 진단 결과</h3><table class="s-dom"><tr><th>영역</th><th>점수</th><th class="w">점수 막대</th><th>도달 난이도</th><th>맞힌 문항</th><th>평가</th></tr>' +
      an.list.map(function (o) {
        var st = status(o.x);
        return '<tr><td><b style="color:' + o.dm.color + '">' + o.dm.name + '</b><small>' + o.dm.what + '</small></td><td class="num">' + Math.round(o.x.score) + '</td>' +
          '<td class="w"><div class="s-bar"><i style="width:' + Math.max(2, o.x.score) + '%;background:' + o.dm.color + '"></i></div></td>' +
          '<td>L' + o.x.reached.toFixed(1) + '</td><td>' + o.x.right + ' / ' + o.x.total + '</td><td><span class="s-st" style="--c:' + st[1] + '">' + st[0] + '</span></td></tr>' +
          (o.x.early ? '<tr class="s-early"><td colspan="6">※ ' + C.earlyExitNote + '</td></tr>' : '');
      }).join('') + '</table>' +

      '<div class="s-two"><div><h3><span>2</span>잘하는 점</h3>' + an.strong.map(function (o) {
        return '<p class="s-pt good"><b>' + o.dm.name + '</b> ' + (o.x.score >= 50 ? o.dm.good : '여러 영역 가운데 가장 힘을 낸 영역이에요.') + '</p>';
      }).join('') + '</div><div><h3><span>3</span>보완할 점</h3>' + (an.weak.length ? an.weak.map(function (o) {
        return '<p class="s-pt"><b>' + o.dm.name + '</b> ' + o.dm.tip + '</p>';
      }).join('') : '<p class="s-pt good">네 영역이 고르게 높아요.</p>') + '</div></div>' +

      '<h3><span>4</span>가정 학습 안내</h3><div class="s-home"><p>' + lv.home + '</p></div>' +

      '<h3><span>5</span>추천 도서 <small>AR ' + lv.ar + ' · 숫자 = 책 수준(ATOS) · Q = 학원 AR 퀴즈 번호 · 읽은 책은 ☐에 표시</small></h3>' + (bookPicks(r).list.length ? bookListHTML(bookPicks(r), true) : '<div class="s-books">이 범위에 맞는 학원 책은 선생님이 직접 골라 드립니다.</div>') + '' +

      '<h3><span>6</span>선생님 의견</h3><div class="s-memo"><i></i></div>' +

      '<footer class="s-foot"><p>※ ' + C.disclaimer + '</p><p>다음 진단은 ' + next.getFullYear() + '년 ' + (next.getMonth() + 1) + '월쯤(' + C.retestMonths + '개월 뒤) 다시 보시면 성장 정도를 비교할 수 있어요.</p>' +
      '<p class="s-addr"><b>' + A.name + '</b> · ' + A.tagline + ' · ' + A.address + '</p></footer></div>';

    if (!withDetail) return p1;
    var th = '<tr><th>#</th><th>영역</th><th>난이도</th><th>문제</th><th>학생 답</th><th>정답</th><th></th></tr>';
    var rows = r.answers.map(function (x) {
      if (x.skipped) return '<tr><td>' + x.order + '</td><td>' + DOM[x.d].name + '</td><td colspan="5">조기 종료로 풀지 않음</td></tr>';
      var it = itemById(x.id) || {};
      return '<tr><td>' + x.order + '</td><td>' + DOM[x.d].name + '</td><td>L' + x.lv + '</td><td class="q">' + esc(it.q) + '</td><td>' + esc(x.picked) + '</td><td>' + esc(x.answer) + '</td><td class="' + (x.correct ? 'ok">○' : 'no">✕') + '</td></tr>';
    });
    var pages = '', first = true;
    while (rows.length) {
      var chunk = rows.splice(0, first ? 15 : 28);
      pages += '<div class="a4">' + head +
        (first ? '<h3><span>7</span>문제 난이도 변화</h3><div class="s-chart">' + chartSVG(r.answers, C.domains.map(function (x) { return x.id; }), 700) + '</div><h3><span>8</span>문제별 결과</h3>' : '<h3><span>8</span>문제별 결과 (이어서)</h3>') +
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
    var sc = r.score, w = r.who;
    var text = '[' + C.academyName + ' ' + C.testName + ']\n' +
      (w.kind === 'member' ? '학생 번호: ' + w.no : '이름: ' + w.name) + ' (' + r.grade + ', ' + C.forms[r.form].name + ')\n' +
      '종합 지수: ' + Math.round(sc.total) + '점 → 추천 반: ' + sc.level.cls + ', 학년 레벨 ' + sc.glName + ' (AR 약 ' + sc.AR.toFixed(1) + ', ' + sc.gradeEq + ')\n' +
      '예상 읽기 수준: 약 ' + fmtL(sc.L) + ' · AR 범위: ' + sc.level.ar + ' (내부 참고용 추정치)\n' +
      '영역: ' + C.domains.map(function (dm) { return dm.name + ' ' + Math.round(sc.domains[dm.id].score); }).join(' · ');
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
      function () { toast('결과를 복사했어요. 문자나 카톡에 붙여 넣으세요.'); },
      function () { window.prompt('아래 글을 복사하세요', text); });
  });

  $('againBtn').addEventListener('click', function () { location.href = location.pathname + location.search; });

  show('intro');
  checkResume();
})();
