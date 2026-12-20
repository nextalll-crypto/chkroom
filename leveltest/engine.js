/* =========================================================
   적응형 시험 계산기 (다른 시험, 책 퀴즈에도 다시 쓸 수 있게 따로 둠)
   - 맞히면 수준 추정이 올라가고, 틀리면 내려갑니다.
   - 다음 문제는 지금 추정한 수준과 가장 가까운 난이도에서 고릅니다.
   ========================================================= */
var IVY = window.IVY = window.IVY || {};

IVY.createEngine = function (opts) {
  var e = opts.engine;
  var grid = [], post = [];
  for (var x = e.minL; x <= e.maxL; x += e.step) grid.push(x);

  function reset(startL) {
    post = grid.map(function (x) {
      var z = (x - startL) / e.priorSD;
      return Math.exp(-0.5 * z * z);
    });
    normalize();
  }
  function normalize() {
    var s = post.reduce(function (a, b) { return a + b; }, 0);
    post = post.map(function (p) { return p / s; });
  }
  /* 수준 x 인 학생이 난이도 b 문제를 맞힐 확률 */
  function pCorrect(x, b) {
    return e.guess + (1 - e.guess) / (1 + Math.exp(-(x - b) / e.scale));
  }
  function update(b, correct) {
    post = post.map(function (p, i) {
      var pc = pCorrect(grid[i], b);
      return p * (correct ? pc : 1 - pc);
    });
    normalize();
  }
  function estimate() {
    var m = 0, v = 0;
    grid.forEach(function (x, i) { m += x * post[i]; });
    grid.forEach(function (x, i) { v += (x - m) * (x - m) * post[i]; });
    return { mean: m, sd: Math.sqrt(v) };
  }
  /* 아직 안 낸 문제 중에서 지금 수준에 가장 가까운 문제 (비슷한 것끼리는 무작위) */
  function pick(pool, usedIds, usedPassages) {
    var m = estimate().mean;
    var cands = pool.filter(function (it) {
      return !usedIds[it.id] && !(it.p && usedPassages[it.p]);
    });
    if (!cands.length) return null;
    cands.forEach(function (it) { it._d = Math.abs(it.L - m); });
    var best = Math.min.apply(null, cands.map(function (it) { return it._d; }));
    var near = cands.filter(function (it) { return it._d <= best + 60; });
    return near[Math.floor(Math.random() * near.length)];
  }
  return { reset: reset, update: update, estimate: estimate, pick: pick };
};
