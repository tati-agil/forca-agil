/* Palestra BBDW 2026 como treinamento: slides em imagem, avanço por seta/espaço/passador/clique, F = tela cheia.
   O slide 7 é o vídeo (gravação do site com dados de demonstração), que toca sozinho ao chegar nele. */
if (window.top === window.self) location.replace('/index.html#treinamento');
(function () {
  'use strict';
  var TOTAL = 14, VIDEO = { 7: 'slides/slide-07.mp4' };
  var i = 1;
  var img = document.getElementById('slide'), vd = document.getElementById('video'), cont = document.getElementById('contador');
  function nome(n) { return 'slides/slide-' + (n < 10 ? '0' : '') + n + '.jpg'; }
  function mostrar() {
    img.src = nome(i);
    img.alt = 'Slide ' + i + ' de ' + TOTAL;
    cont.textContent = i + ' / ' + TOTAL;
    if (VIDEO[i]) {
      vd.hidden = false;
      if (vd.getAttribute('src') !== VIDEO[i]) vd.src = VIDEO[i];
      vd.currentTime = 0;
      var p = vd.play(); if (p && p.catch) p.catch(function () { vd.controls = true; });
    } else { vd.pause(); vd.hidden = true; }
    if (i < TOTAL) { var pre = new Image(); pre.src = nome(i + 1); }
  }
  function ir(d) { var n = Math.max(1, Math.min(TOTAL, i + d)); if (n !== i) { i = n; mostrar(); } }
  function telaCheia() {
    if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter' || k === 'ArrowDown') { e.preventDefault(); ir(1); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'ArrowUp' || k === 'Backspace') { e.preventDefault(); ir(-1); }
    else if (k === 'Home') { e.preventDefault(); i = 1; mostrar(); }
    else if (k === 'End') { e.preventDefault(); i = TOTAL; mostrar(); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); telaCheia(); }
  });
  document.getElementById('palco').addEventListener('click', function () { ir(1); });
  document.getElementById('ant').addEventListener('click', function (e) { e.stopPropagation(); ir(-1); });
  document.getElementById('prox').addEventListener('click', function (e) { e.stopPropagation(); ir(1); });
  document.getElementById('tela').addEventListener('click', function (e) { e.stopPropagation(); telaCheia(); });
  var t = null;
  document.addEventListener('mousemove', function () { document.body.classList.add('mouse'); clearTimeout(t); t = setTimeout(function () { document.body.classList.remove('mouse'); }, 2500); });
  document.addEventListener('touchstart', function () { document.body.classList.add('mouse'); clearTimeout(t); t = setTimeout(function () { document.body.classList.remove('mouse'); }, 3500); }, { passive: true });
  mostrar();
  window.BBDW = { slide: function () { return i; }, total: TOTAL, video: function () { return !vd.hidden; } };
})();
