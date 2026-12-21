/* Fora da moldura do site (aberta direto pelo endereço), volta ao Treinamento: a apresentação é aberta pelo Treinamento, só por admins. */
if (window.top === window.self) location.replace('/index.html#treinamento');
/* Um botão: AVANÇAR. Nada avança sozinho. Áudio só começa depois de um comando. */
(function () {
  var M = window.MISSAO, D = window.FALAS, PL = window.PLANETA, cv = document.getElementById('c'), g = cv.getContext('2d'), W = 1920, H = 1080, C = M.CENAS;
  var registroFalhas = [], geracao = 0, aguardando = false, passo = 0, tPasso = -1, ultimoCmd = -1e9, ultimoFn = null, atual = null, tK = null, semAnim = true, fimVoz = -1000, sons = {}, ouvidas = {}, i = 0, leg = null, audio = null, fila = [], tocando = false, falando = false, ini = 0, relogio = null, erroAudio = 0, comandos = 0;
  var est = []; var se = 11, rnd = function () { se = (se * 16807) % 2147483647; return se / 2147483647; }; for (var k = 0; k < 260; k++) est.push({ x: rnd() * W, y: rnd() * H, r: rnd() * 1.6 + 0.3, f: rnd() * 6 });
  var h = parseInt(location.hash.slice(1), 10); if (h >= 0 && h < C.length) i = h;
  var LUZES = []; (function () { var q = 77, rn = function () { q = (q * 16807) % 2147483647; return q / 2147483647; }; for (var n = 0; n < 90; n++) { var an = rn() * 6.283, d = Math.sqrt(rn()) * 0.9; LUZES.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, f: rn() * 6, t: 3 + rn() * 4.5, apaga: n % 8 === 0 ? 9999 : 13 + rn() * 13 }); } })();
  var tx = function (s, x, y, o) { PL.tx(g, s, x, y, o); };
  function quebra(s, l, f) { g.save(); g.font = f; var p = String(s).split(' '), o = [], a = ''; p.forEach(function (w) { var n = a ? a + ' ' + w : w; if (g.measureText(n).width > l && a) { o.push(a); a = w; } else a = n; }); if (a) o.push(a); g.restore(); return o; }
  function bloco(s, x, y, l, f, lh, op) { var q = quebra(s, l, f); q.forEach(function (ln, n) { tx(ln, x, y + n * lh, Object.assign({ font: f }, op || {})); }); return q.length; }
  function fundo(t, d) { g.fillStyle = '#03060f'; g.fillRect(0, 0, W, H); var n = g.createRadialGradient(W * 0.3, H * 0.3, 0, W * 0.3, H * 0.3, 1000); n.addColorStop(0, 'rgba(27,58,124,.35)'); n.addColorStop(1, 'rgba(3,6,15,0)'); g.fillStyle = n; g.fillRect(0, 0, W, H); est.forEach(function (e) { g.globalAlpha = (0.3 + 0.6 * Math.abs(Math.sin(t * 0.6 + e.f))) * (d || 1); g.fillStyle = '#eef3fb'; g.beginPath(); g.arc(e.x, e.y, e.r, 0, 6.283); g.fill(); }); g.globalAlpha = 1; }
  /* K-99: convencido, flutuando, com prancheta e carimbo. Só desenho, sem imagem externa. */
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function K99(x, y, u, t, falar, carimbo, espera) {
    /* u = altura aproximada em pixels */
    var e = u / 100, flut = Math.sin(t * 1.7) * 3.2, inc = Math.sin(t * 0.9) * 0.035 + (falar ? Math.sin(t * 9) * 0.012 : 0);
    g.save(); g.translate(x, y + flut * e); g.rotate(inc); g.scale(e, e); g.lineJoin = 'round';
    /* propulsor */
    var ch = 12 + Math.sin(t * 24) * 3 + Math.sin(t * 11) * 2; var fg = g.createLinearGradient(0, 40, 0, 44 + ch * 1.6); fg.addColorStop(0, 'rgba(159,243,255,.95)'); fg.addColorStop(1, 'rgba(79,224,245,0)'); g.fillStyle = fg; g.beginPath(); g.moveTo(-10, 40); g.quadraticCurveTo(0, 44 + ch * 2, 10, 40); g.closePath(); g.fill();
    g.save(); g.translate(0, 64); g.scale(1, 0.28); var chao = g.createRadialGradient(0, 0, 1, 0, 0, 28); chao.addColorStop(0, 'rgba(79,224,245,.3)'); chao.addColorStop(1, 'rgba(79,224,245,0)'); g.fillStyle = chao; g.beginPath(); g.arc(0, 0, 28, 0, 6.283); g.fill(); g.restore();
    /* braço de trás: prancheta */
    g.save(); g.translate(-24, 8); g.rotate(-0.25 + Math.sin(t * 1.3) * 0.06); g.strokeStyle = '#7f92b3'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-14, 11); g.stroke(); g.translate(-23, 4); g.rotate(-0.1); g.fillStyle = '#8a6a3f'; rr(-11, -13, 22, 30, 2); g.fill(); g.fillStyle = '#f4f7fc'; rr(-9, -9, 18, 24, 1); g.fill(); g.fillStyle = '#c1c9d8'; g.fillRect(-7, -5, 14, 1.6); g.fillRect(-7, -1, 14, 1.6); g.fillRect(-7, 3, 9, 1.6); if (!espera) { g.strokeStyle = '#2bb673'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(3, 8); g.lineTo(5, 11); g.lineTo(9, 5); g.stroke(); } g.fillStyle = '#5a6a8a'; g.fillRect(-4, -15, 8, 4); g.restore();
    /* corpo */
    var cg = g.createLinearGradient(-22, 0, 22, 0); cg.addColorStop(0, '#6f83a8'); cg.addColorStop(0.45, '#e6edf8'); cg.addColorStop(1, '#7c90b4'); g.fillStyle = cg; rr(-22, -4, 44, 44, 16); g.fill(); g.strokeStyle = '#27406f'; g.lineWidth = 1.6; g.stroke();
    /* peito: placar */
    g.fillStyle = '#0b1630'; rr(-14, 4, 28, 17, 3); g.fill(); g.strokeStyle = '#4fe0f5'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = espera ? '#5b6f93' : '#62e28a'; g.font = '700 10px "Space Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(espera ? '– – –' : '100%', 0, 13);
    g.fillStyle = '#142a5c'; rr(-13, 26, 26, 9, 2); g.fill(); g.fillStyle = '#f5c518'; g.font = '700 6.8px "Space Mono", monospace'; g.fillText('K-99', 0, 31);
    /* braço da frente: carimbo levantado */
    var ba = carimbo ? -1.2 + Math.abs(Math.sin(t * 3.4)) * 1.1 : -0.75 + Math.sin(t * 1.9) * 0.12; g.save(); g.translate(24, 8); g.rotate(ba); g.strokeStyle = '#7f92b3'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(15, 0); g.stroke(); g.translate(19, 0); g.fillStyle = '#c0392b'; rr(-3.5, -7, 7, 10, 1.5); g.fill(); g.fillStyle = '#7b1f15'; g.fillRect(-5, 3, 10, 3); g.restore();
    /* pescoço e cabeça */
    g.fillStyle = '#5b6f93'; g.fillRect(-7, -9, 14, 7);
    var hg = g.createLinearGradient(0, -48, 0, -6); hg.addColorStop(0, '#f4f7fc'); hg.addColorStop(1, '#94a7c8'); g.fillStyle = hg; rr(-30, -50, 60, 43, 15); g.fill(); g.strokeStyle = '#27406f'; g.lineWidth = 1.8; g.stroke();
    g.fillStyle = '#5b6f93'; rr(-35, -36, 6, 14, 2); g.fill(); rr(29, -36, 6, 14, 2); g.fill();
    /* antena */
    var pi = Math.sin(t * 5) > 0.2; g.strokeStyle = '#5b6f93'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(8, -50); g.quadraticCurveTo(10 + Math.sin(t * 2) * 2, -60, 14 + Math.sin(t * 2) * 3, -65); g.stroke(); var ax = 14 + Math.sin(t * 2) * 3; if (pi) { g.shadowColor = '#ff6b5e'; g.shadowBlur = 8; } g.fillStyle = pi ? '#ff6b5e' : '#a33'; g.beginPath(); g.arc(ax, -67, 3.4, 0, 6.283); g.fill(); g.shadowBlur = 0;
    /* visor */
    g.fillStyle = '#06101f'; rr(-25, -44, 50, 30, 10); g.fill(); g.strokeStyle = 'rgba(79,224,245,.5)'; g.lineWidth = 1; g.stroke();
    /* olhos, com piscada; o esquerdo meio fechado: convencido */
    var pisc = (t % 4.3) < 0.13 ? 0.08 : 1, olhar = Math.sin(t * 0.7) * 1.6; g.shadowColor = '#4fe0f5'; g.shadowBlur = 7; g.fillStyle = '#7af0e8';
    g.save(); g.translate(-11 + olhar, -32); g.scale(1, pisc * 0.72); g.beginPath(); g.arc(0, 0, 6.2, 0, 6.283); g.fill(); g.restore();
    g.save(); g.translate(11 + olhar, -32); g.scale(1, pisc); g.beginPath(); g.arc(0, 0, 6.2, 0, 6.283); g.fill(); g.restore(); g.shadowBlur = 0;
    /* pálpebra e sobrancelha erguida */
    g.strokeStyle = '#7af0e8'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, -38.5); g.lineTo(-5, -37); g.stroke(); g.beginPath(); g.moveTo(5, -42); g.quadraticCurveTo(11, -45.5 + Math.sin(t * 1.5), 18, -42); g.stroke();
    /* boca: sorriso de lado; quando fala, barras */
    g.strokeStyle = '#62e28a'; g.fillStyle = '#62e28a';
    if (falar) { for (var b = 0; b < 7; b++) { var alt = 1.2 + Math.abs(Math.sin(t * 16 + b * 1.5)) * 5; g.fillRect(-11 + b * 3.3, -19.5 - alt / 2, 2.2, alt); } }
    else { g.lineWidth = 2; g.beginPath(); g.moveTo(-9, -20); g.quadraticCurveTo(3, -16, 12, -22); g.stroke(); }
    g.restore();
  }
  function balao(x, y, w, txt) { var f = '600 38px Oswald, Arial', q = quebra(txt, w - 50, f), h = q.length * 48 + 36; g.fillStyle = 'rgba(244,247,252,.97)'; rr(x, y, w, h, 20); g.fill(); g.beginPath(); g.moveTo(x + 44, y + h - 2); g.lineTo(x + 18, y + h + 30); g.lineTo(x + 90, y + h - 2); g.closePath(); g.fill(); q.forEach(function (l, n) { tx(l, x + w / 2, y + 38 + n * 48, { font: f, cor: '#0b1630', sombra: false }); }); }
  var cl = function (x) { return Math.max(0, Math.min(1, x)); }, sai = function (x) { x = cl(x); return 1 - (1 - x) * (1 - x) * (1 - x); };
  /* voz terminou há quantos segundos; enquanto fala, negativo */
  var dVoz = function (t) { return fimVoz === null ? -1 : t - fimVoz; };
  function somUma(k, n) { if (sons[k] || semAnim) return; sons[k] = 1; sfx(n); }
  function entrada(t0, dv, fn) { var p = semAnim ? 1 : sai((dv - t0) / 0.45); if (p <= 0) return; g.save(); g.globalAlpha = p; g.translate(0, (1 - p) * 70); fn(); g.restore(); }
  /* paleta oficial do site (tokens globais) e exceções narrativas aprovadas */
  var K = { gold: '#f5c518', ciano: '#7af0e8', red: '#ff3b30', redS: '#ffa39b', at: '#f6be7b', ink: '#eaf1ff', ink2: '#b8c6e4', ink3: '#8fa0c4', linha: 'rgba(120,160,220,.16)', borda: '#8fa0c4', faixa: '#16306a', painel: 'rgba(12,21,40,.94)' };
  function cartao(x, y, w, h, fx) { g.fillStyle = K.painel; rr(x, y, w, h, 14); g.fill(); if (fx) { g.fillStyle = K.faixa; rr(x, y, w, fx, 14); g.fill(); g.fillRect(x, y + 14, w, fx - 14); } g.strokeStyle = K.borda; g.lineWidth = 3; rr(x, y, w, h, 14); g.stroke(); }
  function barra(txt, sub) { cartao(90, 890, 1740, 130); tx(txt, W / 2, sub ? 938 : 955, { font: '600 46px Oswald, Arial', cor: K.ink }); if (sub) tx(sub, W / 2, 992, { font: '600 32px Oswald, Arial', cor: K.ink2 }); }
  function titulo(txt, sub) { tx(txt, W / 2, 84, { font: '400 74px Anton, Impact', cor: K.gold }); if (sub) tx(sub, W / 2, 152, { font: '600 40px Oswald, Arial', cor: K.ciano }); }
  function frentes(dv, y, h, op) { M.FRENTES.forEach(function (f, n) { var t0 = 0.2 + n * 0.35; entrada(t0, dv, function () { if (op && op.som && dv >= t0) somUma('f' + n, 'confirma'); var x = 90 + n * 443, a = op && op.alfa != null ? op.alfa : 1; g.save(); g.globalAlpha *= a; cartao(x, y, 413, h, 0); tx(f, x + 206, y + h / 2 + 4, { font: '400 ' + (f.length > 11 ? 50 : 56) + 'px Anton, Impact', cor: K.ink }); g.restore(); }); }); }
  /* planeta sob a tempestade: o mesmo Nova Aurora, com faixas de tempestade girando */
  function tempestade(t, cx, cy, r) { var a = g.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.45); a.addColorStop(0, 'rgba(122,240,232,.16)'); a.addColorStop(1, 'rgba(122,240,232,0)'); g.fillStyle = a; g.fillRect(0, 0, W, H);
    PL.desenhar(g, cx, cy, r, { n: 0, estrategia: null }, {}, t, { semTitulo: 1 });
    LUZES.forEach(function (l) { var v = 0.45 + 0.4 * Math.sin(t * (2.2 + l.f) + l.f * 7); g.globalAlpha = Math.max(0.08, v); g.fillStyle = '#f5c518'; g.beginPath(); g.arc(cx + l.x * r, cy + l.y * r, l.t * r / 330, 0, 6.283); g.fill(); }); g.globalAlpha = 1;
    for (var k = 0; k < 5; k++) { var rad = r * (1.08 + k * 0.09), ang = t * (0.5 + k * 0.12) * (k % 2 ? 1 : -1); g.strokeStyle = 'rgba(184,198,228,' + (0.34 - k * 0.05) + ')'; g.lineWidth = 9 - k; g.beginPath(); g.arc(cx, cy, rad, ang, ang + 1.9); g.stroke(); g.beginPath(); g.arc(cx, cy, rad, ang + 3.2, ang + 4.4); g.stroke(); } }
  var T = {
    titulo: function (c, t) { fundo(t); tx(c.a, W / 2, 440, { font: '400 130px Anton, Impact', cor: K.gold }); tx(c.b, W / 2, 610, { font: '600 60px Oswald, Arial', cor: K.ciano }); },
    mindfulness: function (c, t) { fundo(t); tx(c.a, W / 2, 540, { font: '400 150px Anton, Impact', cor: K.gold }); },
    teaser: function (c, t) { fundo(t); tx(c.a, W / 2, 380, { font: '400 130px Anton, Impact', cor: K.gold });
      if (passo === 1) { tx(erroVideo ? 'Assista no treinamento “Teaser da Jornada”' : 'Episódio III', W / 2, 570, { font: '600 56px Oswald, Arial', cor: K.ciano }); return; }
      /* play redondo: anel dourado com brilho que respira, triângulo e o texto embaixo */
      var cx = W / 2, cy = 650, r = 96, pul = 0.5 + 0.5 * Math.sin(t * 2), hl = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2);
      hl.addColorStop(0, 'rgba(245,197,24,' + (0.14 + 0.14 * pul) + ')'); hl.addColorStop(1, 'rgba(245,197,24,0)'); g.fillStyle = hl; g.beginPath(); g.arc(cx, cy, r * 2, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(12,21,40,.9)'; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill(); g.strokeStyle = K.gold; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.stroke();
      g.fillStyle = K.gold; g.strokeStyle = K.gold; g.lineJoin = 'round'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 24, cy - 38); g.lineTo(cx - 24, cy + 38); g.lineTo(cx + 42, cy); g.closePath(); g.fill(); g.stroke(); g.lineJoin = 'miter';
      tx(c.b, cx, cy + 165, { font: '600 44px Oswald, Arial', cor: K.ink2 }); },
    capitulo: function (c, t) { fundo(t, 0.6); tx(c.rot, W / 2, 300, { font: '600 40px Oswald, Arial', cor: K.ink3 }); tx(c.a, W / 2, 440, { font: '400 110px Anton, Impact', cor: K.gold }); tx(c.a2, W / 2, 580, { font: '400 110px Anton, Impact', cor: K.gold }); tx(c.b, W / 2, 730, { font: '600 52px Oswald, Arial', cor: K.ink2 }); },
    /* as cartas começam viradas para baixo; clicar numa abre (de novo, fecha). Nada a ver com AVANÇAR: dá para seguir com qualquer número de cartas abertas */
    crencas: function (c, t) { fundo(t, 0.5); titulo(c.titulo);
      M.CRENCAS.forEach(function (q, n) { var p = posCarta(n), ab = abertaEm(n), k = ab === null ? 0 : ab < 0 ? 1 : cl((t - ab) / 0.5), frente = k >= 0.5, e = Math.max(0.02, Math.abs(Math.cos(Math.PI * k)));
        g.save(); g.translate(p.x + p.w / 2, 0); g.scale(e, 1); g.translate(-(p.x + p.w / 2), 0);
        if (frente) { cartao(p.x, p.y, p.w, p.h, 70); tx('CRENÇA 0' + (n + 1), p.x + 280, p.y + 37, { font: '600 32px Oswald, Arial', cor: K.ink2 }); bloco('“' + q + '”', p.x + 280, p.y + 165, 480, '600 52px Oswald, Arial', 64, { cor: K.ink }); }
        else { g.fillStyle = K.faixa; rr(p.x, p.y, p.w, p.h, 14); g.fill(); g.strokeStyle = K.gold; g.lineWidth = 4; rr(p.x, p.y, p.w, p.h, 14); g.stroke(); g.strokeStyle = 'rgba(245,197,24,.35)'; g.lineWidth = 2; rr(p.x + 16, p.y + 16, p.w - 32, p.h - 32, 10); g.stroke(); tx('?', p.x + 280, p.y + 140, { font: '400 150px Anton, Impact', cor: K.gold }); tx('CRENÇA 0' + (n + 1), p.x + 280, p.y + 258, { font: '600 34px Oswald, Arial', cor: K.ink2 }); }
        g.restore(); });
      barra(c.instr, c.sub); },
    provocacao: function (c, t) { fundo(t, 0.7); var ap = tPasso < 0 ? 1 : sai((t - tPasso) / 0.4);
      if (passo === 0) { bloco(c.q, W / 2, 470, 1500, '400 120px Anton, Impact', 140, { cor: K.ink }); return; }
      tx(c.q, W / 2, 300, { font: '400 72px Anton, Impact', cor: K.ink2 }); g.save(); g.globalAlpha = ap; tx(c.r1, W / 2, 520, { font: '400 110px Anton, Impact', cor: K.ink }); tx(c.r2, W / 2, 690, { font: '400 130px Anton, Impact', cor: K.gold }); g.restore(); },
    tempestade: function (c, t) { var dv = dVoz(t); fundo(t, 0.5);
      if (!semAnim && dv < 0) { tempestade(t, W / 2, 470, 330); tx('NOVA AURORA', W / 2, 74, { font: '400 74px Anton, Impact', cor: K.gold }); if (Math.sin(t * 3) > -0.5) tx('TEMPESTADE CÓSMICA', W / 2, 140, { font: '600 44px Oswald, Arial', cor: K.redS }); return; }
      tempestade(t, W / 2, 300, 105); titulo('SALVAR NOVA AURORA'); tx('QUATRO FRENTES CRÍTICAS', W / 2, 455, { font: '600 40px Oswald, Arial', cor: K.ink2 }); frentes(dv, 500, 240, { som: true }); if (semAnim || dv > 1.8) barra(c.instr); },
    regras: function (c, t) { var dv = dVoz(t); fundo(t, 0.5); titulo(c.titulo, c.sub); cartao(90, 210, 1740, 560, 0);
      c.regras.forEach(function (r, n) { var y = 300 + n * 115; g.fillStyle = K.ciano; g.beginPath(); g.arc(200, y - 12, 10, 0, 6.283); g.fill(); tx(r, 240, y, { al: 'left', font: '600 54px Oswald, Arial', cor: K.ink }); if (n < c.regras.length - 1) { g.strokeStyle = K.linha; g.lineWidth = 2; g.beginPath(); g.moveTo(170, y + 52); g.lineTo(1750, y + 52); g.stroke(); } });
      if (c.tempoTxt && (semAnim || dv >= 0 || !c.falas)) tx(c.tempoTxt, W / 2, 840, { font: '600 46px Oswald, Arial', cor: K.ink2 }); },
    frentes: function (c, t) { var dv = semAnim ? 99 : t - ini; fundo(t, 0.5); titulo(c.titulo); frentes(dv, 260, 420, { som: true }); barra(c.instr, c.sub); },
    virada: function (c, t) { var dv = dVoz(t);
      /* durante a fala do Conselho: o alerta em tela cheia, no molde do ATENÇÃO dos Guardiões (Mais 200 famílias) */
      if (!semAnim && dv < 0) { var dt = t - ini, tr = dt < 2.2 ? (2.2 - dt) * 7 : 0, pul = 0.5 + 0.5 * Math.sin(t * 6), es = sai(dt / 0.9);
        g.save(); g.translate((Math.random() - 0.5) * tr, (Math.random() - 0.5) * tr); fundo(t, 0.5); g.fillStyle = 'rgba(255,59,48,' + (0.1 + 0.16 * pul) + ')'; g.fillRect(-40, -40, W + 80, H + 80); g.strokeStyle = 'rgba(255,59,48,' + (0.5 + 0.5 * pul) + ')'; g.lineWidth = 18; g.strokeRect(24, 24, W - 48, H - 48);
        tx('ATENÇÃO', W / 2, 240, { font: '600 68px Oswald, Arial', cor: K.ink2 }); tx(c.alerta1, W / 2, 440, { font: '400 ' + Math.round(90 + 60 * es) + 'px Anton, Impact', cor: K.red }); tx(c.alerta2, W / 2, 620, { font: '400 ' + Math.round(60 + 30 * es) + 'px Anton, Impact', cor: K.ink }); g.restore(); return; }
      fundo(t, 0.6); var k = semAnim ? 1 : cl((dv - 0.3) / 3.2), e = sai(k);
      M.FRENTES.forEach(function (f, n) { var x0 = 90 + n * 443, x = x0 + (W / 2 - 206 - x0) * e; g.save(); g.globalAlpha = 1 - e; cartao(x, 300, 413, 300, 0); tx(f, x + 206, 454, { font: '400 ' + (f.length > 11 ? 50 : 56) + 'px Anton, Impact', cor: K.ink }); g.restore(); });
      if (e > 0.05) { g.save(); g.globalAlpha = e; tx('UMA MISSÃO', W / 2, 200, { font: '600 48px Oswald, Arial', cor: K.ciano }); cartao(360, 260, 1200, 380, 0); tx('SALVAR', W / 2, 395, { font: '400 120px Anton, Impact', cor: K.gold }); tx('NOVA AURORA', W / 2, 540, { font: '400 120px Anton, Impact', cor: K.gold }); g.restore(); }
      if (semAnim || dv >= 0) barra(c.instr, c.sub); },
    itens: function (c, t) { var dv = semAnim ? 99 : t - ini; fundo(t, 0.5); titulo(c.titulo);
      cartao(90, 130, 1740, 200, 0); tx('O CONSELHO INFORMA', W / 2, 166, { font: '600 30px Oswald, Arial', cor: K.ciano }); tx(M.CONSELHO[0], W / 2, 216, { font: '600 46px Oswald, Arial', cor: K.gold });
      tx(M.CONSELHO[1], W / 2, 266, { font: '600 30px Oswald, Arial', cor: K.ink2 }); tx(M.CONSELHO[2], W / 2, 306, { font: '600 30px Oswald, Arial', cor: K.ink2 });
      M.ITENS.forEach(function (col, n) { var x = 90 + n * 443; entrada(0.15 + n * 0.25, dv, function () { cartao(x, 350, 413, 520, 58); tx(M.FRENTES[n], x + 206, 380, { font: '600 34px Oswald, Arial', cor: K.ink });
        col.forEach(function (it, k) { var y = 424 + k * 110; g.fillStyle = K.faixa; rr(x + 16, y, 74, 54, 10); g.fill(); tx(it[0], x + 53, y + 29, { font: '600 34px Oswald, Arial', cor: K.ciano });
          var fi = '600 34px Oswald, Arial', lh = 40, q = quebra(M.CURTOS[n][k], 290, fi); if (q.length > 2) { fi = '600 29px Oswald, Arial'; lh = 31; q = quebra(M.CURTOS[n][k], 290, fi); }
          q.forEach(function (ln, j) { tx(ln, x + 105, y + 29 + (j - (q.length - 1) / 2) * lh, { al: 'left', font: fi, cor: K.ink }); });
          if (k < 3) { g.strokeStyle = K.linha; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 16, y + 92); g.lineTo(x + 397, y + 92); g.stroke(); } }); }); });
      barra(c.instr, c.sub2); },
    alerta: function (c, t) { var dv = dVoz(t), dt = t - ini, tr = !semAnim && dt < 2.2 ? (2.2 - dt) * 7 : 0, pul = 0.5 + 0.5 * Math.sin(t * 6);
      g.save(); g.translate((Math.random() - 0.5) * tr, (Math.random() - 0.5) * tr); fundo(t, 0.5); g.fillStyle = 'rgba(255,59,48,' + (0.08 + 0.12 * pul) + ')'; g.fillRect(-40, -40, W + 80, H + 80); g.strokeStyle = 'rgba(255,59,48,' + (0.5 + 0.5 * pul) + ')'; g.lineWidth = 18; g.strokeRect(24, 24, W - 48, H - 48);
      tx('TRANSMISSÃO URGENTE', W / 2, 230, { font: '600 64px Oswald, Arial', cor: K.ink2 }); tx('O ABRIGO PRINCIPAL', W / 2, 420, { font: '400 130px Anton, Impact', cor: K.red }); tx('TORNOU-SE INVIÁVEL', W / 2, 570, { font: '400 100px Anton, Impact', cor: K.ink }); g.restore();
      if (semAnim || dv >= 0) barra('REVISEM SUA DECISÃO', 'Como proteger as pessoas sem esse abrigo?'); },
    roda: function (c, t) { fundo(t, 0.6); tx('MESA REDONDA', W / 2, 560, { font: '400 150px Anton, Impact', cor: K.gold }); }
  };
  /* cartas: quais estão abertas, na ordem (em = quando abriu; -1 = já aberta, sem animação) */
  var cartas = [];
  function posCarta(n) { return { x: 90 + (n % 3) * 590, y: 170 + Math.floor(n / 3) * 345, w: 560, h: 315 }; }
  function abertaEm(n) { var q = cartas.filter(function (x) { return x.n === n; })[0]; return q ? q.em : null; }
  /* clicar abre; clicar de novo fecha (num clique duplo, vale só um) */
  var tCarta = -1e9; function abreCarta(n) { var a = performance.now(); if (a - tCarta < 450) return; tCarta = a; if (abertaEm(n) !== null) { cartas = cartas.filter(function (x) { return x.n !== n; }); return; } cartas.push({ n: n, em: a / 1000 }); sfx('confirma'); }
  function legenda() { if (!leg) return; var f = '600 42px Oswald, Arial', q = quebra(leg.txt, 1640, f), hh = q.length * 54 + 68, y0 = H - hh - 16; g.fillStyle = 'rgba(3,6,15,.93)'; g.fillRect(90, y0, W - 180, hh); g.strokeStyle = 'rgba(120,160,220,.34)'; g.lineWidth = 2; g.strokeRect(90, y0, W - 180, hh); tx(leg.quem, W / 2, y0 + 26, { font: '600 28px Oswald, Arial', cor: leg.quem === 'K-99' ? '#7af0e8' : '#f5c518' }); q.forEach(function (l, n) { tx(l, W / 2, y0 + 72 + n * 54, { font: f }); }); }
  function discreto() { g.fillStyle = tocando ? '#f6be7b' : '#3b5f3f'; g.beginPath(); g.arc(W - 22, H - 22, 7, 0, 6.283); g.fill(); }
  /* selo MISSÃO EM GRUPO: canto superior esquerdo, sempre igual, sem animação e sem som. --cyan-soft sobre o painel do site. */
  function seloGrupo() { var x = 40, y = 30, w = 410, h = 66; g.save(); g.fillStyle = 'rgba(12,21,40,.88)'; rr(x, y, w, h, 14); g.fill(); g.strokeStyle = 'rgba(122,240,232,.55)'; g.lineWidth = 2; rr(x, y, w, h, 14); g.stroke();
    g.fillStyle = '#7af0e8'; [[x + 34, 0.82], [x + 80, 0.82], [x + 57, 1]].forEach(function (p) { var e = p[1], cx = p[0], cy = y + 25; g.beginPath(); g.arc(cx, cy, 8.5 * e, 0, 6.283); g.fill(); g.beginPath(); g.arc(cx, cy + 27 * e, 15 * e, Math.PI, 0); g.fill(); });
    tx('MISSÃO EM GRUPO', x + 112, y + h / 2 + 1, { al: 'left', font: '600 36px Oswald, Arial', cor: '#7af0e8' }); g.restore(); }
  /* onde as mesas trabalham juntas: a conversa sobre a ordem, a escolha do plano, a decisão sobre a autonomia e a roda */
  function emGrupo(c, t) { var q = c.grupo; if (!q) return false; if (q === 'sempre') return true; if (q === 'depois-da-voz') return semAnim || dVoz(t) >= 0; if (typeof q === 'object' && 'passo' in q) return passo === q.passo; return false; }
  /* No site (20/12/2026) o teaser não vem junto: ele é o treinamento "Teaser da Jornada", aberto pelo endereço cadastrado no ADMIN — o vídeo tem fotos de pessoas e não vai para o repositório público. A cena mostra onde assistir. */
  var vd = document.getElementById('video'), vOn = false, erroVideo = true;
  vd.addEventListener('ended', function () { vd.classList.remove('on'); });
  vd.addEventListener('error', function () { erroVideo = true; vd.classList.remove('on'); });
  function pausaVideo() { if (vd.paused) vd.play().catch(function () {}); else vd.pause(); }
  /* clicar no vídeo não faz nada (clique duplo pausava na abertura e parecia travado): pausa só no espaço, com aviso na tela */
  vd.addEventListener('click', function (e) { e.stopPropagation(); });
  var aviso = document.getElementById('avisoPausa'); function mostraAviso() { aviso.style.display = vOn && vd.classList.contains('on') && vd.paused && vd.currentTime > 0 && !vd.ended ? 'block' : 'none'; } ['pause', 'play', 'playing', 'ended'].forEach(function (n) { vd.addEventListener(n, mostraAviso); });
  function sincVideo() { var q = !!C[i].video && passo === 1; if (q && !vOn) { vOn = true; if (!erroVideo) { vd.currentTime = 0; vd.classList.add('on'); vd.play().catch(function () {}); } } else if (!q && vOn) { vOn = false; vd.pause(); vd.classList.remove('on'); mostraAviso(); } }
  /* adiantar e voltar: barra (mexa o mouse), botões de 10 s e as setas do teclado. O passador (PageDown) e o Enter pulam o vídeo */
  var vTempo = document.getElementById('vTempo'), vPausa = document.getElementById('vPausa'), arrasta = false;
  function anda(seg) { if (vd.duration) vd.currentTime = Math.max(0, Math.min(vd.duration - 0.3, vd.currentTime + seg)); }
  function acao(id, fn) { document.getElementById(id).addEventListener('click', function (e) { e.stopPropagation(); fn(); e.currentTarget.blur(); }); }
  acao('vMenos', function () { anda(-10); }); acao('vMais', function () { anda(10); }); acao('vPausa', pausaVideo); acao('barraVideo', function () {});
  vTempo.addEventListener('input', function () { arrasta = true; if (vd.duration) vd.currentTime = vTempo.value / 1000 * (vd.duration - 0.3); }); vTempo.addEventListener('change', function () { arrasta = false; vTempo.blur(); });
  vd.addEventListener('timeupdate', function () { if (!arrasta && vd.duration) vTempo.value = vd.currentTime / vd.duration * 1000; });
  ['play', 'pause'].forEach(function (n) { vd.addEventListener(n, function () { vPausa.innerHTML = vd.paused ? '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'; }); });
  function quadro() { sincVideo(); document.body.classList.toggle('video', vd.classList.contains('on')); if (vd.classList.contains('on')) { requestAnimationFrame(quadro); return; } var t = performance.now() / 1000, c = C[i]; T[c.tela](c, t); if (emGrupo(c, t)) seloGrupo(); legenda(); discreto(); tx((i + 1) + '/' + C.length, 14, 1058, { al: 'left', font: '600 26px Oswald, Arial', cor: '#8fa0c4' }); if (!semAnim) { var fd = 1 - (t - ini) / 0.55; if (fd > 0) { g.fillStyle = 'rgba(0,0,0,' + fd + ')'; g.fillRect(0, 0, W, H); } } requestAnimationFrame(quadro); }
  function paraAudio() { geracao++; aguardando = false; if (audio) { audio.onended = null; audio.onerror = null; audio.pause(); audio = null; } clearTimeout(relogio); tocando = false; falando = false; leg = null; fila = []; }
  function sfx(n) { if (!n) return; try { var a = new Audio('audio/sfx/' + n + '.mp3'); a.volume = 0.7; a.play().catch(function () {}); } catch (e) {} }
  /* Uma fala por vez. A próxima só começa depois do fim real da anterior.
     - O relógio de segurança só começa quando o áudio REALMENTE começa a tocar ('playing').
     - Quando o relógio vence, confere se o áudio ainda avança: se avança, espera mais; se parou de avançar por 4 s, tenta tocar de novo uma vez; se continuar parado por mais 6 s, é travamento.
     - Áudio que não começa em 30 s (arquivo lento, como na primeira leitura de uma pasta do OneDrive), que dá erro ou que trava: a legenda fica pelo tempo de leitura e a sequência segue.
     - Cada troca de tela muda a "geração": chamadas atrasadas da tela anterior são ignoradas. */
  function proxima() {
    var ger = geracao;
    if (!fila.length) { tocando = false; falando = false; leg = null; fimVoz = performance.now() / 1000; return; }
    var id = fila.shift(), x = D.falas[id], feito = false, falhou = false, comecou = false, ultimo = -1, parado = 0, retentou = false; ouvidas[id] = 1; atual = id; leg = x; falando = x.quem === 'K-99'; tocando = true;
    /* rede de segurança: nunca duas vozes. No fluxo normal a anterior já terminou e isto não faz nada. */
    if (audio && !audio.paused && !audio.ended) { audio.onended = null; audio.onerror = null; audio.pause(); }
    var a = new Audio('audio/falas/' + id + '.mp3'); audio = a;
    var vale = function () { return ger === geracao && audio === a && !feito; };
    var fim = function () { if (!vale()) return; feito = true; clearTimeout(relogio); if (C[i].pausas && fila.length) relogio = setTimeout(function () { if (ger !== geracao || audio !== a) return; tocando = false; falando = false; aguardando = true; }, 300); else relogio = setTimeout(function () { if (ger === geracao) proxima(); }, 300); };
    /* sem áudio, a legenda continua na tela pelo tempo de leitura: a facilitadora lê em voz alta */
    var falha = function (motivo) { if (!vale() || falhou) return; falhou = true; erroAudio++; registroFalhas.push({ fala: id, motivo: String(motivo && motivo.name || motivo || "erro"), tempo: Math.round(a.currentTime || 0) }); clearTimeout(relogio); a.onended = null; try { a.pause(); } catch (e) {} relogio = setTimeout(function () { if (ger !== geracao) return; feito = false; fim(); }, x.txt.length * 70 + 1500); };
    var vigia = function () { if (!vale()) return; if (a.ended) return fim(); var t = a.currentTime || 0; if (t > ultimo + 0.05) { ultimo = t; parado = 0; } else parado++;
      if (parado >= 4 && !retentou) { retentou = true; parado = 0; var q = a.play(); if (q && q.catch) q.catch(function () {}); }
      else if (parado >= 6 && retentou) return falha(t < 0.05 ? "não avançou do início" : "travou no meio");
      relogio = setTimeout(vigia, 1000); };
    a.onended = fim; a.onerror = function () { falha("arquivo com erro"); };
    a.addEventListener('playing', function () { if (!vale() || comecou) return; comecou = true; clearTimeout(relogio); relogio = setTimeout(vigia, 1000); });
    var p = a.play(); if (p && p.catch) p.catch(function (e) { falha("play recusado: " + (e && e.name)); });
    relogio = setTimeout(function () { if (!comecou) falha("não começou em 30 s"); }, 30000);
  }
  function entra(tocar) { passo = 0; tPasso = -1; atual = null; tK = null; ouvidas = {}; sons = {}; paraAudio(); ini = performance.now() / 1000; var c = C[i]; fimVoz = tocar && c.falas && c.falas.length ? null : tocar ? ini : -1000; semAnim = !tocar; try { history.replaceState(null, '', '#' + i); } catch (e) {} if (tocar) { sfx(c.sfx); fila = (c.falas || []).slice(); if (fila.length) { tocando = true; relogio = setTimeout(proxima, c.sfx ? 700 : 150); } } }
  function voltar() { if (C[i].etapas && passo > 0) { passo--; tPasso = -1; return; } if (i > 0) { i--; entra(false); if (C[i].etapas && !C[i].video) passo = C[i].etapas - 1; } }
  function avancar() { if (tocando) return; if (aguardando) { aguardando = false; comandos++; proxima(); return; } if (C[i].etapas && passo < C[i].etapas - 1) { passo++; tPasso = performance.now() / 1000; comandos++; return; } if (i < C.length - 1) { i++; comandos++; entra(true); } }
  /* um acionamento = um comando: ignora tecla segurada e o repique do passador */
  function cmd(fn) { var a = performance.now(); if (fn === ultimoFn && a - ultimoCmd < 120) return; ultimoFn = fn; ultimoCmd = a; fn(); }
  addEventListener('keydown', function (e) {
    var k = e.key; var nav = k === 'PageDown' || k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'PageUp' || k === 'ArrowLeft'; if (nav && e.repeat) { e.preventDefault(); return; }
    if (k === ' ' && vd.classList.contains('on')) { e.preventDefault(); pausaVideo(); return; }
    if ((k === 'ArrowRight' || k === 'ArrowLeft') && vd.classList.contains('on')) { e.preventDefault(); anda(k === 'ArrowRight' ? 10 : -10); return; }
    if (k === 'PageDown' || k === 'ArrowRight' || k === ' ' || k === 'Enter') { e.preventDefault(); cmd(avancar); }
    else if (k === 'PageUp' || k === 'ArrowLeft') { e.preventDefault(); cmd(voltar); }
    else if (k === 'r' || k === 'R') { e.preventDefault(); cartas = []; entra(true); }
    else if (k === 'Escape' || k === 's' || k === 'S') { e.preventDefault(); paraAudio(); if (fimVoz === null) fimVoz = performance.now() / 1000; }
    else if (k === 'f' || k === 'F') { e.preventDefault(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); }
  });
  function cartaEm(e) { if (!C[i].cartas) return -1; var q = cv.getBoundingClientRect(), x = (e.clientX - q.left) / q.width * W, y = (e.clientY - q.top) / q.height * H; for (var n = 0; n < C[i].cartas; n++) { var p = posCarta(n); if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return n; } return -1; }
  /* na tela das cartas, clicar numa carta abre só aquela; clicar numa já aberta não faz nada */
  addEventListener('click', function (e) { if (e.target && (e.target.id === 'botao' || e.target.id === 'voltarB')) return; var n = cartaEm(e); if (n >= 0) abreCarta(n); if (C[i].cartas) return; cmd(avancar); });
  addEventListener('mousemove', function (e) { var n = cartaEm(e); cv.style.cursor = n >= 0 ? 'pointer' : ''; });
  var botao = document.getElementById('botao'), mouseT = null;
  botao.onclick = function () { cmd(avancar); botao.blur(); };
  var voltarB = document.getElementById('voltarB'); voltarB.onclick = function () { cmd(voltar); voltarB.blur(); };
  addEventListener('mousemove', function () { document.body.classList.add('mouse'); clearTimeout(mouseT); mouseT = setTimeout(function () { document.body.classList.remove('mouse'); }, 3000); });
  setInterval(function () { var fim = i === C.length - 1; document.getElementById('voltarB').style.display = i === 0 ? 'none' : ''; botao.disabled = tocando || fim; botao.style.display = fim ? 'none' : ''; botao.textContent = tocando ? 'FALA TOCANDO' : vd.classList.contains('on') ? 'PULAR VÍDEO' : 'AVANÇAR'; }, 150);
  function aj() { var e = Math.min(innerWidth / W, innerHeight / H); cv.style.width = W * e + 'px'; cv.style.height = H * e + 'px'; } addEventListener('resize', aj); aj();
  document.fonts.ready.then(function () { requestAnimationFrame(quadro); });
  window.GK = { abertas: function () { return cartas.map(function (x) { return x.n; }); }, falhas: function () { return registroFalhas.slice(); }, grupo: function () { return emGrupo(C[i], performance.now() / 1000); }, aguardando: function () { return aguardando; }, passo: function () { return passo; }, revelou: function () { return semAnim || fimVoz !== null; }, i: function () { return i; }, tocando: function () { return tocando; }, leg: function () { return leg; }, comandos: function () { return comandos; }, erros: function () { return erroAudio; }, total: C.length };
})();
