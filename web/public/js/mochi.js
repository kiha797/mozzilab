// 움직이는 모찌: 눈이 마우스를 따라오고, 가끔 혼자 통통 튀거나 두리번거린다
(function () {
  var all = [].slice.call(document.querySelectorAll("svg.mochi"));
  if (!all.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var px = 0, py = 0, waiting = false;
  function look() {
    waiting = false;
    all.forEach(function (m) {
      var r = m.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
      var d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120);
      m.style.setProperty("--ex", (dx / d * 4 * k).toFixed(2) + "px");
      m.style.setProperty("--ey", (dy / d * 3 * k).toFixed(2) + "px");
    });
  }
  addEventListener("pointermove", function (e) {
    px = e.clientX; py = e.clientY;
    if (!waiting) { waiting = true; requestAnimationFrame(look); }
  }, { passive: true });

  function act(m, name) {
    m.classList.remove("hop", "jelly", "peek");
    void m.getBoundingClientRect();      // 같은 동작도 처음부터 다시
    m.classList.add(name);
  }
  all.forEach(function (m) {
    m.addEventListener("animationend", function (e) {
      if (e.target.classList.contains("m-act")) m.classList.remove("hop", "jelly", "peek");
    });
    var box = m.closest("a") || m;
    box.addEventListener("pointerenter", function () { act(m, "hop"); });
    box.addEventListener("pointerdown", function () { act(m, "jelly"); });
  });
  (function play() {
    setTimeout(function () {
      if (!document.hidden) act(all[Math.floor(Math.random() * all.length)], ["hop", "jelly", "peek"][Math.floor(Math.random() * 3)]);
      play();
    }, 3500 + Math.random() * 3500);
  })();
})();
