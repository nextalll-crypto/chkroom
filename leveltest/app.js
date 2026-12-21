/* =========================================================
   아이비어학원 영어 레벨테스트 - 화면 동작
   ========================================================= */
(function () {
  var IVY = window.IVY, C = IVY.config;
  var $ = function (id) { return document.getElementById(id); };
  var TYPE = { V: '단어', G: '문법', R: '읽기' };
  var TYPE_EN = { V: 'Vocabulary', G: 'Grammar', R: 'Reading' };
  var TYPE_COLOR = { V: '#0ea5e9', G: '#8b5cf6', R: '#f59e0b' };

  var engine = IVY.createEngine(C);
  var state = null;

  /* ---------- 홈페이지 안(iframe)에 넣었을 때 ---------- */
  var embedded = window.self !== window.top || /[?&]embed=1/.test(location.search);
  if (embedded) document.body.classList.add('embedded');
  function tellParent(msg) {
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage(msg, '*'); } catch (e) {}
    }
  }
  function sendHeight() { tellParent({ type: 'ivy-leveltest-height', height: document.documentElement.scrollHeight }); }
  if ('ResizeObserver' in window) new ResizeObserver(sendHeight).observe(document.body);

  /* ---------- 화면 바꾸기 ---------- */
  function show(id) {
    ['intro', 'member', 'trial', 'guide', 'test', 'loading', 'result'].forEach(function (s) { $(s).hidden = s !== id; });
    $('topProgress').hidden = id !== 'test';
    $('topAdmin').hidden = id === 'test';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    sendHeight();
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fmtL(x) { return x <= 0 ? 'BR' : Math.round(x / 10) * 10 + 'L'; }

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

  $('memberNo').addEventListener('input', function () { this.value = this.value.replace(/\D/g, ''); });
  $('memberForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var no = $('memberNo').value.trim();
    if (no.length < 3) return formError('memberError', '학생 번호를 넣어 주세요.');
    if (!picked.member) return formError('memberError', '학년을 골라 주세요.');
    formError('memberError', '');
    who = { kind: 'member', no: no, name: '', grade: picked.member };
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
    if (!$('trialConsent').checked) return formError('trialError', '개인정보 수집·이용에 동의해야 시험을 볼 수 있어요.');
    formError('trialError', '');
    who = { kind: 'trial', name: name, phone: $('trialPhone').value, grade: picked.trial };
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
      (g.form === 'short' ? '<small>저학년은 짧게 봐요</small>' : '');
    show('guide');
  }

  $('soundGoBtn').addEventListener('click', function () {
    toast('다음 차례: 소리 확인 화면과 새 시험 화면을 만들 예정이에요.');
  });

  /* ---------- 2. 시험 ---------- */
  function startTest(name, g) {
    engine.reset(g.start);
    state = { name: name, grade: g, idx: 0, usedIds: {}, usedPassages: {}, log: [], startedAt: Date.now(), cur: null, choice: null };
    show('test');
    nextQuestion();
  }

  function nextQuestion() {
    var type = C.sequence[state.idx];
    var pool = IVY.items.filter(function (it) { return it.type === type; });
    var item = engine.pick(pool, state.usedIds, state.usedPassages);
    state.usedIds[item.id] = true;
    if (item.p) state.usedPassages[item.p] = true;
    state.cur = { item: item, opts: shuffle(item.opts), shownAt: Date.now() };
    state.choice = null;
    renderQuestion();
  }

  function renderQuestion() {
    var it = state.cur.item, n = state.idx + 1, total = C.sequence.length;
    $('topCount').textContent = n + ' / ' + total;
    $('progressBar').style.width = (state.idx / total * 100) + '%';
    var chip = $('qChip'); chip.textContent = TYPE[it.type]; chip.className = 'chip ' + it.type;
    $('qNum').textContent = 'QUESTION ' + n;
    $('qAsk').textContent = it.ask || '글을 읽고 물음에 알맞은 답을 고르세요.';
    $('qText').textContent = it.q;
    var hasP = !!it.p;
    $('passage').hidden = !hasP;
    $('qWrap').classList.toggle('has-passage', hasP);
    if (hasP) $('passageText').textContent = IVY.passages[it.p];

    var box = $('options'); box.innerHTML = '';
    state.cur.opts.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.setAttribute('role', 'radio');
      b.innerHTML = '<span class="key">' + 'ABCD'[i] + '</span><span>' + esc(o) + '</span>';
      b.addEventListener('click', function () { choose(i); });
      box.appendChild(b);
    });
    $('nextBtn').disabled = true;
    $('nextBtn').innerHTML = n === total ? '결과 보기 <span aria-hidden="true">✓</span>' : '다음 문제 <span aria-hidden="true">→</span>';
    // 애니메이션 다시 시작
    var qc = $('questionCard'); qc.style.animation = 'none'; void qc.offsetWidth; qc.style.animation = '';
  }

  function choose(i) {
    state.choice = i;
    document.querySelectorAll('.opt').forEach(function (b, k) {
      b.classList.toggle('on', k === i); b.setAttribute('aria-checked', k === i);
    });
    $('nextBtn').disabled = false;
  }

  function submitAnswer() {
    if (state.choice === null) return;
    var it = state.cur.item, picked = state.cur.opts[state.choice];
    var correct = picked === it.opts[0];
    engine.update(it.L, correct);
    var est = engine.estimate();
    state.log.push({ id: it.id, type: it.type, L: it.L, q: it.q, picked: picked, answer: it.opts[0], correct: correct, est: est.mean, sec: Math.round((Date.now() - state.cur.shownAt) / 1000) });
    state.idx++;
    if (state.idx >= C.sequence.length) finish();
    else nextQuestion();
  }
  $('nextBtn').addEventListener('click', submitAnswer);

  document.addEventListener('keydown', function (e) {
    if ($('test').hidden || !state) return;
    if (e.key >= '1' && e.key <= '4') choose(+e.key - 1);
    else if (e.key === 'Enter' && state.choice !== null) { e.preventDefault(); submitAnswer(); }
  });

  /* ---------- 3. 결과 ---------- */
  function classFor(L) {
    for (var i = 0; i < C.classes.length; i++) if (L >= C.classes[i].min) return C.classes[i];
    return C.classes[C.classes.length - 1];
  }

  function finish() {
    $('progressBar').style.width = '100%';
    show('loading');
    var est = engine.estimate();
    var L = Math.round(est.mean / 10) * 10;
    var sd = Math.round(est.sd / 10) * 10;
    var cls = classFor(est.mean);
    var areas = {};
    state.log.forEach(function (r) {
      var a = areas[r.type] || (areas[r.type] = { right: 0, total: 0 });
      a.total++; if (r.correct) a.right++;
    });
    var result = {
      name: state.name, grade: state.grade.label, date: new Date().toISOString(),
      minutes: Math.max(1, Math.round((Date.now() - state.startedAt) / 60000)),
      lexile: L, low: L - sd, high: L + sd, className: cls.name,
      correct: state.log.filter(function (r) { return r.correct; }).length, total: state.log.length,
      areas: areas, log: state.log
    };
    saveHistory(result);
    tellParent({ type: 'ivy-leveltest-result', result: result });
    setTimeout(function () { renderResult(result, cls); }, 1300);
  }

  function renderResult(r, cls) {
    show('result');
    var d = new Date(r.date);
    $('rName').textContent = r.name + ' 학생';
    $('rMeta').textContent = r.grade + ' · ' + d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' · 소요 ' + r.minutes + '분 · 맞힌 문제 ' + r.correct + '/' + r.total;
    $('rRange').textContent = r.high <= 0 ? '영어 읽기를 시작하는 단계 (BR = Beginning Reader)' : '범위 약 ' + fmtL(r.low) + ' ~ ' + fmtL(r.high);
    drawGauge(r.lexile);
    if (r.lexile <= 0) $('rLexile').textContent = 'BR'; else countUp($('rLexile'), r.lexile);
    $('rLexile').nextElementSibling.hidden = r.lexile <= 0;

    var card = $('classCard'); card.style.setProperty('--cls', cls.color);
    $('rClass').textContent = cls.name;
    $('rClassEn').textContent = cls.en;
    $('rClassDesc').textContent = cls.desc;
    var ladder = $('ladder'); ladder.innerHTML = '';
    C.classes.slice().reverse().forEach(function (c, i, arr) {
      var next = arr[i + 1];
      var range = (c.min < 0 ? '' : c.min + 'L') + (next ? '~' + (next.min - 10) + 'L' : '+');
      if (c.min < 0) range = '~' + (next.min - 10) + 'L';
      if (c.min < 0 && next.min <= 0) range = 'BR';
      var div = document.createElement('div');
      div.className = 'rung' + (c === cls ? ' on' : '');
      div.style.setProperty('--c', c.color);
      div.innerHTML = esc(c.name) + '<small>' + range + '</small>';
      ladder.appendChild(div);
    });

    var areas = $('areas'); areas.innerHTML = '';
    ['V', 'G', 'R'].forEach(function (t) {
      var a = r.areas[t] || { right: 0, total: 0 };
      var pct = a.total ? Math.round(a.right / a.total * 100) : 0;
      var el = document.createElement('div');
      el.innerHTML = '<div class="area-top"><span>' + TYPE[t] + ' <small style="color:#94a3b8;font-weight:500">' + TYPE_EN[t] + '</small></span><span>' + a.right + ' / ' + a.total + '</span></div><div class="bar"><i style="background:' + TYPE_COLOR[t] + '"></i></div>';
      areas.appendChild(el);
      setTimeout(function () { el.querySelector('i').style.width = Math.max(pct, 3) + '%'; }, 120);
    });

    var lo = r.lexile - 100, hi = r.lexile + 50;
    $('books').innerHTML =
      '<div class="range">' + (hi <= 0 ? 'BR · 그림책' : fmtL(lo) + ' ~ ' + fmtL(hi)) + '</div>' +
      '<p>이 범위의 책이 “조금 도전되지만 혼자 읽을 수 있는” 수준이에요.</p>' +
      '<ul><li>모르는 단어가 한 쪽에 2~3개 이하면 딱 좋아요.</li><li>쉬운 책으로 많이, 꾸준히 읽는 것이 가장 효과가 좋아요.</li></ul>';

    drawChart(r.log, r.lexile);

    var rows = '<tr><th>#</th><th>영역</th><th>난이도</th><th>문제</th><th>학생 답</th><th>정답</th><th></th></tr>';
    r.log.forEach(function (x, i) {
      rows += '<tr><td>' + (i + 1) + '</td><td>' + TYPE[x.type] + '</td><td>' + x.L + 'L</td><td>' + esc(x.q) + '</td><td>' + esc(x.picked) + '</td><td>' + esc(x.answer) + '</td><td class="' + (x.correct ? 'ok">○' : 'no">✕') + '</td></tr>';
    });
    $('detailTable').innerHTML = rows;
    window._ivyLast = r;
  }

  function countUp(el, to) {
    var t0 = performance.now(), dur = 1200;
    (function step(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e / 10) * 10;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  function drawGauge(L) {
    var max = 1200, cx = 110, cy = 110, r = 90;
    function pt(v) { var a = Math.PI * (1 - Math.min(Math.max(v, 0), max) / max); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; }
    var s = pt(0), e = pt(max), v = pt(L);
    var len = Math.PI * r, frac = Math.min(Math.max(L, 0), max) / max;
    var ticks = '';
    [0, 300, 600, 900, 1200].forEach(function (t) {
      var a = Math.PI * (1 - t / max);
      ticks += '<text x="' + (cx + (r + 17) * Math.cos(a)).toFixed(1) + '" y="' + (cy - (r + 17) * Math.sin(a) + 4).toFixed(1) + '" font-size="9" fill="#94a3b8" text-anchor="middle">' + t + '</text>';
    });
    $('gauge').innerHTML =
      '<defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#f59e0b"/><stop offset=".35" stop-color="#10b981"/><stop offset=".7" stop-color="#2563eb"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>' +
      '<path d="M' + s + ' A' + r + ' ' + r + ' 0 0 1 ' + e + '" fill="none" stroke="#eef2f7" stroke-width="16" stroke-linecap="round"/>' +
      '<path id="gArc" d="M' + s + ' A' + r + ' ' + r + ' 0 0 1 ' + e + '" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + len + '" stroke-dashoffset="' + len + '" style="transition:stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)"/>' +
      ticks;
    setTimeout(function () { var a = document.getElementById('gArc'); if (a) a.style.strokeDashoffset = len * (1 - frac); }, 60);
  }

  function drawChart(log, finalL) {
    var W = Math.round(Math.min(720, Math.max(320, $('chart').clientWidth || 720))), H = W < 500 ? 220 : 240, pl = 46, pr = 16, pt = 16, pb = 34;
    var maxL = 1100, minL = -150;
    var x = function (i) { return pl + (W - pl - pr) * (log.length === 1 ? 0 : i / (log.length - 1)); };
    var y = function (v) { return pt + (H - pt - pb) * (1 - (Math.min(Math.max(v, minL), maxL) - minL) / (maxL - minL)); };
    var g = '';
    for (var v = 0; v <= 1000; v += 200) {
      g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#eef2f7"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4) + '" font-size="11" fill="#94a3b8" text-anchor="end">' + v + 'L</text>';
    }
    g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(finalL) + '" y2="' + y(finalL) + '" stroke="#0f766e" stroke-dasharray="5 5" stroke-width="1.5"/><text x="' + (W - pr) + '" y="' + (y(finalL) - 6) + '" font-size="11" fill="#0f766e" text-anchor="end" font-weight="700">최종 ' + fmtL(finalL) + '</text>';
    var path = log.map(function (r, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(r.L).toFixed(1); }).join(' ');
    g += '<path d="' + path + '" fill="none" stroke="#cbd5e1" stroke-width="2.5" stroke-linejoin="round"/>';
    log.forEach(function (r, i) {
      g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(r.L).toFixed(1) + '" r="6.5" fill="' + (r.correct ? '#10b981' : '#ef4444') + '" stroke="#fff" stroke-width="2"><title>' + (i + 1) + '번 ' + TYPE[r.type] + ' ' + fmtL(r.L) + ' ' + (r.correct ? '정답' : '오답') + '</title></circle>';
      if (i % (W < 500 ? 3 : 2) === 0 || i === log.length - 1) g += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 12) + '" font-size="11" fill="#94a3b8" text-anchor="middle">' + (i + 1) + '</text>';
    });
    $('chart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="문제 난이도 변화 그래프">' + g + '</svg>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13px;color:#64748b;margin-top:6px"><span><b style="color:#10b981">●</b> 맞힘</span><span><b style="color:#ef4444">●</b> 틀림</span><span>가로: 문제 번호 · 세로: 문제 난이도</span></div>';
  }

  /* ---------- 결과 저장/복사/인쇄 ---------- */
  function saveHistory(r) {
    try {
      var h = JSON.parse(localStorage.getItem('ivyLevelTestHistory') || '[]');
      h.unshift({ name: r.name, grade: r.grade, date: r.date, lexile: r.lexile, className: r.className, correct: r.correct, total: r.total, areas: r.areas });
      localStorage.setItem('ivyLevelTestHistory', JSON.stringify(h.slice(0, 200)));
    } catch (e) {}
  }
  $('copyBtn').addEventListener('click', function () {
    var r = window._ivyLast; if (!r) return;
    var a = r.areas, f = function (t) { var x = a[t] || { right: 0, total: 0 }; return x.right + '/' + x.total; };
    var text = '[' + C.academyName + ' ' + C.testName + ']\n' +
      '이름: ' + r.name + ' (' + r.grade + ')\n' +
      '예상 읽기 수준: 약 ' + fmtL(r.lexile) + ' (범위 ' + fmtL(r.low) + '~' + fmtL(r.high) + ', 참고용)\n' +
      '추천 반: ' + r.className + '\n' +
      '영역: 단어 ' + f('V') + ' · 문법 ' + f('G') + ' · 읽기 ' + f('R') + ' (총 ' + r.correct + '/' + r.total + ')';
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
      function () { toast('결과를 복사했어요. 문자나 카톡에 붙여 넣으세요.'); },
      function () { window.prompt('아래 글을 복사하세요', text); });
  });
  $('printBtn').addEventListener('click', function () {
    document.querySelector('details.detail').open = true;
    window.print();
  });
  $('againBtn').addEventListener('click', function () {
    state = null; who = null; show('intro');
  });

  show('intro');
})();
