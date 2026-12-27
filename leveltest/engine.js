/* =========================================================
   적응형 시험 엔진 (기획서 v2.3 규칙)
   - 화면과 따로 떨어진 계산 부분이라, 나중에 Supabase 서버 함수로
     그대로 옮길 수 있게 만들었습니다.
   - 세션(시험 상태)은 보통 자료(JSON)라서 저장해 두었다가 이어 풀 수 있습니다.
   ========================================================= */
var IVY = window.IVY = window.IVY || {};

IVY.Engine = (function () {
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  function create(opts) {
    var C = opts.config, g = opts.grade, formKey = opts.form || g.form;
    var form = C.forms[formKey];
    return {
      v: C.scoringVersion, grade: g.id, form: formKey, startLevel: g.startLevel,
      order: C.domains.map(function (d) { return d.id; }).filter(function (id) { return form.counts[id] > 0; }),
      kidOnly: !!form.kidOnly, maxLevel: form.maxLevel || 5,
      counts: form.counts, exclude: opts.exclude || [],
      used: {}, usedPassages: {}, di: 0,
      cur: null, // 지금 영역 상태
      answers: [], done: false, startedAt: Date.now()
    };
  }

  function startDomain(s, C, level) {
    s.cur = { d: s.order[s.di], level: level, start: level, n: 0, firstWrong: false, sc: 0, sw: 0, l1w: 0, early: false };
  }

  function total(s) { return s.order.reduce(function (a, d) { return a + s.counts[d]; }, 0); }

  /* 다음 문제 고르기: 지금 난이도에서, 없으면 가장 가까운 난이도에서.
     지난 시험에 나온 문항(exclude)은 같은 난이도에 새 문항이 있을 때만 뺀다.
     (난이도를 맞추는 것이 먼저. 새 문항만 고집하면 수준에 안 맞는 문제가 나와 재응시 점수가 틀어짐) */
  function next(s, C, bank) {
    if (s.done) return null;
    if (!s.cur) startDomain(s, C, s.startLevel);
    var d = s.cur.d, lv = s.cur.level;
    var ex = {}; s.exclude.forEach(function (id) { ex[id] = 1; });
    var cands = bank.filter(function (it) {
      return it.d === d && it.lv <= (s.maxLevel || 5) && !!it.kid === !!s.kidOnly && !s.used[it.id] && !(it.p && s.usedPassages[it.p]);
    });
    if (!cands.length) return null;
    var best = Math.min.apply(null, cands.map(function (it) { return Math.abs(it.lv - lv) + (it.lv > lv ? 0.1 : 0); }));
    var near = cands.filter(function (it) { return Math.abs(it.lv - lv) + (it.lv > lv ? 0.1 : 0) === best; });
    var fresh = near.filter(function (it) { return !ex[it.id]; });
    if (fresh.length) near = fresh;
    var it = near[Math.floor(Math.random() * near.length)];
    s.used[it.id] = 1; if (it.p) s.usedPassages[it.p] = 1;
    s.pending = { id: it.id, levelAtTime: lv };
    return it;
  }

  /* 답 내기: 채점하고 다음 난이도를 정함 */
  function answer(s, C, item, picked, extra) {
    var R = C.rules, cur = s.cur, top = s.maxLevel || 5;
    var correct = picked === item.opts[0];
    s.answers.push({
      order: s.answers.length + 1, d: cur.d, id: item.id, lv: item.lv, levelAtTime: s.pending ? s.pending.levelAtTime : cur.level,
      picked: picked, answer: item.opts[0], correct: correct, skipped: false,
      sec: extra && extra.sec || 0, plays: extra && extra.plays || 0
    });
    s.pending = null;
    cur.n++;

    if (correct) {
      cur.sw = 0; cur.l1w = 0;
      if (R.fastStart && !cur.firstWrong && cur.level - (cur.start || cur.level) < (R.fastStartMax == null ? 9 : R.fastStartMax)) cur.level = clamp(cur.level + 1, 1, top);
      else if (++cur.sc >= R.upAfter) { cur.level = clamp(cur.level + 1, 1, top); cur.sc = 0; }
    } else {
      cur.firstWrong = true; cur.sc = 0;
      cur.l1w = item.lv === 1 ? cur.l1w + 1 : 0;
      if (++cur.sw >= R.downAfter) { cur.level = clamp(cur.level - 1, 1, top); cur.sw = 0; }
      if (cur.l1w >= R.earlyExitWrongAtL1) cur.early = true;
    }

    var limit = s.counts[cur.d];
    if (cur.early && cur.n < limit) {
      for (var k = cur.n; k < limit; k++) {
        s.answers.push({ order: s.answers.length + 1, d: cur.d, id: null, lv: 1, levelAtTime: 1, picked: null, answer: null, correct: false, skipped: true, sec: 0, plays: 0 });
      }
      cur.n = limit;
    }
    if (cur.n >= limit) {
      s.di++;
      if (s.di >= s.order.length) { s.done = true; s.cur = null; s.finishedAt = Date.now(); }
      else {
        var lo = Math.max(1, s.startLevel - R.maxGapFromGrade), hi = Math.min(top, s.startLevel + R.maxGapFromGrade);
        var nl = R.nextDomainStart === 'grade' ? s.startLevel : R.nextDomainStart === 'mid' ? Math.floor((cur.level + s.startLevel) / 2) : cur.level;
        startDomain(s, C, clamp(nl, lo, hi));
      }
    }
    return { correct: correct, done: s.done };
  }

  /* 점수 계산 (기획서 3.2 ~ 3.4) */
  function score(s, C) {
    var R = C.rules, out = { domains: {}, total: 0 }, wsum = 0, base = 0;
    var top = Math.max(5, s.maxLevel || 5);                  // 100점이 되는 난이도: 초등 5, 중등형 7
    C.domains.forEach(function (dm) {
      if (s.counts[dm.id] === 0) { out.domains[dm.id] = { na: true, score: 0, reached: 0, early: false, right: 0, total: 0, refScore: 0 }; return; }
      wsum += dm.weight;
      var all = s.answers.filter(function (a) { return a.d === dm.id; });
      var real = all.filter(function (a) { return !a.skipped; });
      var early = all.some(function (a) { return a.skipped; });
      // 그 난이도 문항이 떨어져 다른 난이도에서 빌려 온 문항은 점수에서 뺌 (만점인데 레벨이 깎이는 것을 막음)
      var onLevel = real.filter(function (a) { return a.lv === a.levelAtTime; });
      var last = (onLevel.length >= R.lastN ? onLevel : real).slice(-R.lastN);
      var reached = last.length ? last.reduce(function (t, a) { return t + a.lv + (a.correct ? 0.5 : -0.5); }, 0) / last.length : 1;
      reached = clamp(reached, 1, top);
      var sc = early ? 0 : (reached - 1) / (top - 1) * 100;
      if (!early) base += (reached - 1) / 4 * 100 * dm.weight;   // 학년 레벨은 시험 형태와 상관없이 같은 자(난이도 5 = 100)로 잼
      var right = real.filter(function (a) { return a.correct; });
      var refScore = all.length ? right.reduce(function (t, a) { return t + a.lv; }, 0) / (all.length * 5) * 100 : 0;
      out.domains[dm.id] = { score: Math.round(sc * 10) / 10, reached: Math.round(reached * 100) / 100, early: early,
        right: right.length, total: all.length, refScore: Math.round(refScore) };
      out.total += sc * dm.weight;
    });
    out.total = Math.round(out.total / (wsum || 1) * 10) / 10;   // 안 본 영역은 빼고 다시 나눔 (유아형)
    base = Math.round(base / (wsum || 1) * 10) / 10;
    out.base = base;
    out.maxGl = C.forms[s.form].maxGl || (top > 5 ? 9 : 6);                             // 이 시험이 잴 수 있는 가장 높은 학년 레벨 (시험 형태마다 다름, config.js)
    var lvls = C.levels, U = C.upper;
    for (var i = 0; i < lvls.length; i++) {
      if (base >= lvls[i].min) {
        var ceil = i === 0 ? 100 : lvls[i - 1].min, row = lvls[i];
        var t = clamp((base - row.min) / (ceil - row.min), 0, 1);
        out.level = row;
        out.L = Math.round((row.L[0] + t * (row.L[1] - row.L[0])) / 10) * 10;
        if (row.arR) out.AR = Math.round((row.arR[0] + t * (row.arR[1] - row.arR[0])) * 10) / 10;
        if (U && base > U.min) {                              // 중학교 구간
          var u = clamp((base - U.min) / (U.max - U.min), 0, 1);
          out.L = Math.round((U.L[0] + u * (U.L[1] - U.L[0])) / 10) * 10;
          out.AR = Math.round((U.arR[0] + u * (U.arR[1] - U.arR[0])) * 10) / 10;
          out.guide = U.guide;
        }
        out.gradeEq = IVY.arGradeText(out.AR);
        out.gl = IVY.arGradeLevel(out.AR);                     // 학년 레벨: 0=유치, 1~6=초1~6, 7~9=중1~3, 10~12=고1~3
        out.glName = IVY.GRADE_LEVELS[out.gl];
        break;
      }
    }
    return out;
  }

  return { create: create, next: next, answer: answer, score: score, total: total };
})();

/* AR(ATOS) 수치를 미국 학년으로 읽기: 2.4 = 미국 2학년 4개월째 수준 */
IVY.arGradeText = function (ar) {
  if (ar == null) return '';
  if (ar < 1) return '미국 유치원~1학년 초 수준';
  var g = Math.floor(ar), m = Math.round((ar - g) * 10);
  return '미국 ' + g + '학년 ' + (m ? m + '개월' : '초') + ' 수준';
};

/* 학년 레벨 (AR 정수 부분 = 미국 학년): AR 1.x=초1, 2.x=초2 … 7.x=중1 … 12.x=고3 */
IVY.GRADE_LEVELS = ['유치', '초1', '초2', '초3', '초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];
IVY.arGradeLevel = function (ar) { return ar == null ? 0 : Math.max(0, Math.min(12, Math.floor(ar))); };

/* 추천 도서 고르기 (기획서 v2.3 §6)
   - 학생 AR 범위 안의 학원 책에서, 학생 예상 AR에 가까운 책부터 최대 8권
   - QUIZ가 있는 AR 책을 조금 더 앞에 (학원에서 퀴즈로 확인 가능)
   - 같은 시리즈는 2권까지
   - 범위 안 책이 5권보다 적으면 한 단계 아래 범위에서 채움
   - ATOS가 없는 책은 처음부터 목록에 없음 (지어내지 않음) */
IVY.pickBooks = function (sc, C, books, seed, max) {
  max = max || 8;
  var lv = sc.level, idx = C.levels.indexOf(lv);
  if (!lv || !lv.arR || !books || !books.length) return { list: [], lo: 0, hi: 0 };
  var lo = lv.arR[0], hi = idx === 0 ? 99 : lv.arR[1];
  var target = sc.AR != null ? sc.AR : (lv.arR[0] + lv.arR[1]) / 2;
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  function series(t) {
    var s = t.toLowerCase().replace(/^(the|a|an)\s+/, '').split(/[:(#]| - /)[0].replace(/[^a-z0-9\s]/g, ' ').trim().split(/\s+/);
    return s.slice(0, 2).join(' ');
  }
  function rank(list, center) {
    return list.map(function (b) {
      var k = Math.abs(b[1] - center) + hash(seed + '|' + b[0]) * 0.35 - (b[2] === 'A' && b[3] ? 0.15 : 0);
      return { b: b, k: k };
    }).sort(function (x, y) { return x.k - y.k; }).map(function (x) { return x.b; });
  }
  var out = [], count = {};
  function take(list, limit, below) {
    for (var i = 0; i < list.length && out.length < limit; i++) {
      var b = list[i], s = series(b[0]);
      if ((count[s] || 0) >= 2) continue;
      count[s] = (count[s] || 0) + 1;
      out.push({ title: b[0], atos: b[1], ar: b[2] === 'A', quiz: b[3], copies: b[4], below: below });
    }
  }
  take(rank(books.filter(function (b) { return b[1] >= lo && b[1] <= hi; }), target), max, false);
  var below = C.levels[idx + 1];
  if (out.length < 5 && below && below.arR) {
    take(rank(books.filter(function (b) { return b[1] >= below.arR[0] && b[1] < lo; }), lo), 5, true);
  }
  out.sort(function (a, b) { return a.atos - b.atos; });
  return { list: out, lo: lo, hi: hi };
};
