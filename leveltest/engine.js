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
      order: C.domains.map(function (d) { return d.id; }),
      counts: form.counts, exclude: opts.exclude || [],
      used: {}, usedPassages: {}, di: 0,
      cur: null, // 지금 영역 상태
      answers: [], done: false, startedAt: Date.now()
    };
  }

  function startDomain(s, C, level) {
    s.cur = { d: s.order[s.di], level: level, n: 0, firstWrong: false, sc: 0, sw: 0, l1w: 0, early: false };
  }

  function total(s) { return s.order.reduce(function (a, d) { return a + s.counts[d]; }, 0); }

  /* 다음 문제 고르기: 지금 난이도에서, 없으면 가장 가까운 난이도에서 */
  function next(s, C, bank) {
    if (s.done) return null;
    if (!s.cur) startDomain(s, C, s.startLevel);
    var d = s.cur.d, lv = s.cur.level;
    var ex = {}; s.exclude.forEach(function (id) { ex[id] = 1; });
    function pool(strict) {
      return bank.filter(function (it) {
        return it.d === d && !s.used[it.id] && !(it.p && s.usedPassages[it.p]) && (!strict || !ex[it.id]);
      });
    }
    var cands = pool(true); if (!cands.length) cands = pool(false);
    if (!cands.length) return null;
    var best = Math.min.apply(null, cands.map(function (it) { return Math.abs(it.lv - lv) + (it.lv > lv ? 0.1 : 0); }));
    var near = cands.filter(function (it) { return Math.abs(it.lv - lv) + (it.lv > lv ? 0.1 : 0) === best; });
    var it = near[Math.floor(Math.random() * near.length)];
    s.used[it.id] = 1; if (it.p) s.usedPassages[it.p] = 1;
    s.pending = { id: it.id, levelAtTime: lv };
    return it;
  }

  /* 답 내기: 채점하고 다음 난이도를 정함 */
  function answer(s, C, item, picked, extra) {
    var R = C.rules, cur = s.cur;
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
      if (R.fastStart && !cur.firstWrong) cur.level = clamp(cur.level + 1, 1, 5);
      else if (++cur.sc >= R.upAfter) { cur.level = clamp(cur.level + 1, 1, 5); cur.sc = 0; }
    } else {
      cur.firstWrong = true; cur.sc = 0;
      cur.l1w = item.lv === 1 ? cur.l1w + 1 : 0;
      if (++cur.sw >= R.downAfter) { cur.level = clamp(cur.level - 1, 1, 5); cur.sw = 0; }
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
        var lo = Math.max(1, s.startLevel - R.maxGapFromGrade), hi = Math.min(5, s.startLevel + R.maxGapFromGrade);
        startDomain(s, C, clamp(cur.level, lo, hi));
      }
    }
    return { correct: correct, done: s.done };
  }

  /* 점수 계산 (기획서 3.2 ~ 3.4) */
  function score(s, C) {
    var R = C.rules, out = { domains: {}, total: 0 };
    C.domains.forEach(function (dm) {
      var all = s.answers.filter(function (a) { return a.d === dm.id; });
      var real = all.filter(function (a) { return !a.skipped; });
      var early = all.some(function (a) { return a.skipped; });
      var last = real.slice(-R.lastN);
      var reached = last.length ? last.reduce(function (t, a) { return t + a.lv + (a.correct ? 0.5 : -0.5); }, 0) / last.length : 1;
      reached = clamp(reached, 1, 5);
      var sc = early ? 0 : (reached - 1) / 4 * 100;
      var right = real.filter(function (a) { return a.correct; });
      var refScore = all.length ? right.reduce(function (t, a) { return t + a.lv; }, 0) / (all.length * 5) * 100 : 0;
      out.domains[dm.id] = { score: Math.round(sc * 10) / 10, reached: Math.round(reached * 100) / 100, early: early,
        right: right.length, total: all.length, refScore: Math.round(refScore) };
      out.total += sc * dm.weight;
    });
    out.total = Math.round(out.total * 10) / 10;
    var lvls = C.levels;
    for (var i = 0; i < lvls.length; i++) {
      if (out.total >= lvls[i].min) {
        var top = i === 0 ? 100 : lvls[i - 1].min, row = lvls[i];
        var t = clamp((out.total - row.min) / (top - row.min), 0, 1);
        out.level = row;
        out.L = Math.round((row.L[0] + t * (row.L[1] - row.L[0])) / 10) * 10;
        break;
      }
    }
    return out;
  }

  return { create: create, next: next, answer: answer, score: score, total: total };
})();
