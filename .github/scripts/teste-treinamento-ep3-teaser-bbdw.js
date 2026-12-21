/* Treinamentos novos de 20/12/2026, com o Firebase falso, em desktop e celular (375 px):
 *   - "A Rebelião se Espalha" (apresentação do Episódio III, só admin);
 *   - "Teaser da Jornada": NÃO tem vídeo no site (o vídeo tem fotos de pessoas e não vai para o repositório público) —
 *     abre o endereço cadastrado no próprio treinamento (ADMIN › Treinamentos, "Endereço do vídeo", só https);
 *   - "BBDW 2026": os slides da palestra e o vídeo do slide 7 (gravação do site com dados de demonstração).
 * Exige:
 *   1. inscrita vê o teaser e a BBDW (eventos marcados) e NÃO vê a apresentação do Episódio III; admin vê as três;
 *   2. teaser SEM endereço: botão desligado ("Em breve") e o cartão diz por quê; COM endereço: "Assistir" abre o endereço
 *      numa aba nova (e nunca abre um endereço que não seja https);
 *   3. ADMIN › Treinamentos: o campo "Endereço do vídeo" só aparece para o conteúdo do teaser; recusa http://; grava o
 *      link https no treinamento;
 *   4. Episódio III: abre em tela cheia com a CSP publicada, avança, Esc não fecha, Voltar fecha; nenhum arquivo de vídeo
 *      no repositório; falas, efeitos e fontes existem;
 *   5. BBDW: abre na moldura com a CSP publicada, os 14 slides existem, avança com seta e clique, o slide 7 mostra o vídeo;
 *   6. abertos direto pelo endereço, voltam ao site; sem erro de JavaScript, de CSP nem arquivo faltando.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const RAIZ = path.join(__dirname, '../..');
const EP3 = path.join(RAIZ, 'forca-agil/apresentacao-rebeliao-iii');
const BBDW = path.join(RAIZ, 'forca-agil/apresentacao-bbdw');
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const CSP = JSON.parse(fs.readFileSync(path.join(RAIZ, 'firebase.json'), 'utf8')).hosting.headers
  .reduce((m, h) => { const c = h.headers.find((x) => x.key === 'Content-Security-Policy'); if (c) m[h.source] = c.value; return m; }, {});
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
const ADM = 'adm@previ.com.br', PART = 'participante@previ.com.br';
const LINK = 'https://exemplo.sharepoint.com/teaser-jornada';

function banco(comLink) {
  const users = {};
  [ADM, PART].forEach((e) => { users[chave(e)] = { name: e.split('@')[0].toUpperCase(), email: e, area: 'INFOR' }; });
  const teaser = { nome: 'Teaser da Jornada', conteudoKey: 'teaser-jornada', eventos: { ev3: true, evb: true }, order: 3 };
  if (comLink) teaser.link = LINK;
  return {
    'fa-users': users, 'fa-admins': { [chave(ADM)]: { email: ADM, name: 'ADM' } }, 'fa-diretores': {}, 'fa-facilitadores': {},
    'fa-progress': {}, 'fa-progress-historico': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    eventos: { ev3: { nome: 'EPISÓDIO III', order: 1, publicado: true }, evb: { nome: 'BBDW 2026', order: 2, publicado: true } },
    turmas: { t3: { label: 'TURMA 3', eventoKey: 'ev3', dias: ['2026-11-10'] }, tb: { label: 'PALESTRA BBDW', eventoKey: 'evb', dias: ['2026-10-28'] } },
    'turmas-interesse': {
      t3: { [chave(PART)]: { name: 'PARTICIPANTE', email: PART, status: 'inscrito', confirmedByAdmin: ADM } },
      tb: { [chave(PART)]: { name: 'PARTICIPANTE', email: PART, status: 'inscrito', confirmedByAdmin: ADM } },
    },
    treinamentos: {
      tjedi: { nome: 'Treinamento Jedi', conteudoKey: 'jedi', eventos: { ev3: true }, order: 1 },
      trebel: { nome: 'A Rebelião se Espalha', conteudoKey: 'rebeliao-iii', eventos: { ev3: true }, order: 2 },
      tteaser: teaser,
      tbbdw: { nome: 'BBDW 2026', conteudoKey: 'bbdw-2026', eventos: { evb: true }, order: 4 },
    },
    'treinamentos-conteudo': {},
    avaliacoes: {}, 'turmas-config': {}, 'turmas-checkin': {}, 'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, holocron: {}, pedidos: {},
  };
}

async function abrir(browser, opts, email, comLink, hash) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) erros.push(m.text()); });
  page.on('response', (r) => { if (/apresentacao-(rebeliao-iii|bbdw)/.test(r.url()) && r.status() >= 400) erros.push(r.status() + ' ' + r.url()); });
  await page.addInitScript('window.__CFG = ' + JSON.stringify({ db: banco(comLink), user: { email, emailVerified: true, uid: 'u1' }, delayDefault: 20 }) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await ctx.route('https://exemplo.sharepoint.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>vídeo</p>' }));
  for (const p of ['apresentacao-rebeliao-iii', 'apresentacao-bbdw']) {
    await page.route('**/' + p + '/index.html', async (r) => {
      const resp = await r.fetch();
      await r.fulfill({ response: resp, headers: Object.assign({}, resp.headers(), { 'content-security-policy': CSP['/forca-agil/' + p + '/index.html'] }) });
    });
  }
  await page.goto(BASE + '/index.html' + (hash || '#treinamento'), { waitUntil: 'domcontentloaded' });
  if (!hash) await page.waitForFunction(() => !document.getElementById('treinamento').hidden || !document.getElementById('treinamento-sem-acesso').hidden, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  return { ctx, page, erros };
}
const opcoes = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.treino-seletor [data-treino], .treino-seletor-select option'))
  .map((o) => o.getAttribute('data-treino') || o.value));
async function escolher(page, k) {
  if (await page.locator('.treino-seletor [data-treino="' + k + '"]').count()) await page.click('.treino-seletor [data-treino="' + k + '"]');
  else await page.selectOption('.treino-seletor-select', k);
}
const cartao = (page) => page.evaluate(() => {
  const b = document.getElementById('treinoCardToggle');
  return { tipo: (document.getElementById('treinoCardTipo') || {}).textContent || '', botao: b ? b.textContent : '', desligado: !!(b && b.disabled),
    status: (document.getElementById('treinoCardStatus') || {}).textContent || '' };
});

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  const anota = (l, ok, d) => { if (ok) console.log('  ok    ' + l); else { falhas++; console.error('  FALHA ' + l + (d ? ' → ' + d : '')); } };

  /* 4 e 5: arquivos */
  const falas = Object.keys((require(path.join(EP3, 'js/falas-dados.js')).falas) || {});
  anota('Episódio III: as ' + falas.length + ' falas têm o áudio', falas.length > 0 && falas.every((id) => fs.existsSync(path.join(EP3, 'audio/falas', id + '.mp3'))));
  const js3 = fs.readdirSync(path.join(EP3, 'js')).map((f) => fs.readFileSync(path.join(EP3, 'js', f), 'utf8')).join('\n');
  const sfx = [...new Set((js3.match(/sfx:\s*'([a-z0-9_]+)'/g) || []).map((s) => s.replace(/.*'(.*)'/, '$1')).concat(['confirma']))];
  anota('Episódio III: os efeitos sonoros citados existem', sfx.every((n) => fs.existsSync(path.join(EP3, 'audio/sfx', n + '.mp3'))), sfx.join(' '));
  const html3 = fs.readFileSync(path.join(EP3, 'index.html'), 'utf8');
  const fontes = (html3.match(/url\('([^']+)'\)/g) || []).map((s) => s.slice(5, -2));
  anota('Episódio III: fontes existem e nada vem de fora do site', fontes.length === 4 && fontes.every((f) => fs.existsSync(path.join(EP3, f))) && !/https?:\/\//.test(html3 + js3));
  anota('nenhum arquivo do teaser no repositório (o vídeo tem fotos de pessoas)', !/teaser-jornada\.mp4|video\/teaser\.mp4/.test(html3) && !fs.existsSync(path.join(EP3, 'video')) && !fs.existsSync(path.join(RAIZ, 'forca-agil/teaser-jornada')));
  const slides = Array.from({ length: 14 }, (_, i) => path.join(BBDW, 'slides/slide-' + String(i + 1).padStart(2, '0') + '.jpg'));
  anota('BBDW: os 14 slides e o vídeo do slide 7 existem', slides.every((f) => fs.existsSync(f)) && fs.existsSync(path.join(BBDW, 'slides/slide-07.mp4')));
  const tam = fs.readdirSync(path.join(BBDW, 'slides')).reduce((s, f) => s + fs.statSync(path.join(BBDW, 'slides', f)).size, 0) / 1048576;
  anota('BBDW: arquivos leves (menos de 15 MB no total)', tam < 15, tam.toFixed(1) + ' MB');
  const semScript = ['apresentacao-rebeliao-iii', 'apresentacao-bbdw'].every((p) => !/<script>/.test(fs.readFileSync(path.join(RAIZ, 'forca-agil', p, 'index.html'), 'utf8')) && /script-src 'self';/.test(CSP['/forca-agil/' + p + '/index.html'] || ''));
  anota('as duas páginas sem script embutido e com CSP própria', semScript);

  const FORMATOS = [['desktop', { viewport: { width: 1366, height: 768 } }], ['celular', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }]];
  for (const [nome, opts] of FORMATOS) {
    console.log('\n===== ' + nome.toUpperCase() + ' =====');

    /* 1 + 2: participante, teaser sem endereço */
    const p = await abrir(browser, opts, PART, false);
    const op = await opcoes(p.page);
    anota('inscrita vê o teaser e a BBDW, e não vê a apresentação do Episódio III', op.includes('tteaser') && op.includes('tbbdw') && !op.includes('trebel'), op.join(' | '));
    await escolher(p.page, 'tteaser');
    const c0 = await cartao(p.page);
    anota('teaser sem endereço: botão desligado ("Em breve") e o motivo no cartão', c0.tipo === 'Vídeo' && c0.desligado && /Em breve/.test(c0.botao) && /ainda não está disponível/.test(c0.status), JSON.stringify(c0));
    await escolher(p.page, 'tjedi');
    anota('voltar a outro treinamento religa o botão', !(await cartao(p.page)).desligado);

    /* 5: BBDW */
    await escolher(p.page, 'tbbdw');
    const cb = await cartao(p.page);
    anota('BBDW: cartão de apresentação', cb.tipo === 'Apresentação' && /Abrir apresentação/.test(cb.botao), JSON.stringify(cb));
    await p.page.click('#treinoCardToggle');
    const fb = p.page.frameLocator('.jogo-tela-moldura');
    await fb.locator('#slide').waitFor({ timeout: 15000 });
    const frb = p.page.frames().find((x) => /apresentacao-bbdw/.test(x.url()));
    await frb.waitForFunction(() => window.BBDW && document.getElementById('slide').complete && document.getElementById('slide').naturalWidth > 0, null, { timeout: 15000 });
    anota('BBDW: abre no slide 1, com a imagem carregada', await frb.evaluate(() => window.BBDW.slide() === 1));
    await fb.locator('#palco').click();
    await fb.locator('#palco').press('ArrowRight');
    anota('BBDW: clique e seta avançam', await frb.evaluate(() => window.BBDW.slide() === 3));
    for (let k = 0; k < 4; k++) await fb.locator('#palco').press('ArrowRight');
    anota('BBDW: o slide 7 mostra o vídeo', await frb.evaluate(() => window.BBDW.slide() === 7 && window.BBDW.video() && /slide-07\.mp4$/.test(document.getElementById('video').src)));
    await fb.locator('#palco').press('ArrowRight');
    anota('BBDW: depois do 7, o vídeo some', await frb.evaluate(() => window.BBDW.slide() === 8 && !window.BBDW.video()));
    await p.page.click('.jogo-tela .avp-voltar-link');
    anota('BBDW: "← Voltar" fecha', await p.page.locator('.jogo-tela').count() === 0);
    anota('sem erro de JavaScript, de CSP nem arquivo faltando (participante)', !p.erros.length, p.erros.slice(0, 3).join(' | '));
    await p.ctx.close();

    /* 2: teaser com endereço */
    const pl = await abrir(browser, opts, PART, true);
    await escolher(pl.page, 'tteaser');
    const c1 = await cartao(pl.page);
    anota('teaser com endereço: "Assistir" ligado', !c1.desligado && /Assistir/.test(c1.botao) && !c1.status, JSON.stringify(c1));
    const [aba] = await Promise.all([pl.ctx.waitForEvent('page', { timeout: 10000 }), pl.page.click('#treinoCardToggle')]);
    await aba.waitForLoadState('domcontentloaded');
    anota('"Assistir" abre o endereço cadastrado numa aba nova', aba.url() === LINK, aba.url());
    anota('o site continua no Treinamento (nada abre por cima)', await pl.page.locator('.jogo-tela').count() === 0);
    await pl.ctx.close();

    /* 1 + 4: admin, Episódio III */
    const { ctx, page, erros } = await abrir(browser, opts, ADM, false);
    const oa = await opcoes(page);
    anota('o admin vê os três', ['trebel', 'tteaser', 'tbbdw'].every((k) => oa.includes(k)), oa.join(' | '));
    await escolher(page, 'trebel');
    await page.click('#treinoCardToggle');
    const f = page.frameLocator('.jogo-tela-moldura');
    await f.locator('canvas#c').waitFor({ timeout: 15000 });
    const fr = page.frames().find((x) => /apresentacao-rebeliao-iii/.test(x.url()));
    await fr.waitForFunction(() => window.GK && window.GK.i() === 0, null, { timeout: 15000 });
    anota('Episódio III: abre em tela cheia, na primeira tela', await page.evaluate(() => { const r = document.querySelector('.jogo-tela').getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1; }));
    await f.locator('canvas#c').click();
    await fr.waitForFunction(() => window.GK.i() === 1 || window.GK.passo() > 0 || window.GK.comandos() > 0, null, { timeout: 5000 });
    anota('Episódio III: avançar funciona', (await fr.evaluate(() => window.GK.comandos())) >= 1);
    await f.locator('canvas#c').press('Escape');
    await page.waitForTimeout(300);
    anota('Episódio III: Esc (parar a fala) não fecha', await page.locator('.jogo-tela').count() === 1);
    await page.click('.jogo-tela .avp-voltar-link');
    anota('Episódio III: "← Voltar" fecha', await page.locator('.jogo-tela').count() === 0);
    anota('sem erro de JavaScript, de CSP nem arquivo faltando (admin)', !erros.length, erros.slice(0, 3).join(' | '));

    /* 6: abertos direto */
    for (const pg of ['apresentacao-rebeliao-iii', 'apresentacao-bbdw']) {
      const p2 = await ctx.newPage();
      await p2.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
      await p2.goto(BASE + '/forca-agil/' + pg + '/index.html');
      await p2.waitForURL(/index\.html#treinamento/, { timeout: 10000, waitUntil: 'commit' });
      anota(pg + ': aberto direto, volta ao site', /\/index\.html#treinamento/.test(p2.url()), p2.url());
      await p2.close();
    }
    await ctx.close();

    /* 3: ADMIN › Treinamentos, o campo do endereço */
    const adm = await abrir(browser, opts, ADM, false, '#admin');
    await adm.page.waitForTimeout(1200);
    await adm.page.evaluate(() => document.querySelector('[data-panel="adminPanelTreinamentos"]').click());
    await adm.page.locator('#adminTreinamentos button:has-text("Novo treinamento")').click();
    await adm.page.fill('#treinoFormNome', 'Teaser da Jornada');
    const vis = () => adm.page.evaluate(() => { const w = document.getElementById('treinoFormLinkWrap'); return !!(w && w.offsetParent !== null); });
    anota('ADMIN: o campo "Endereço do vídeo" não aparece para outros conteúdos', !(await vis()));
    await adm.page.selectOption('#treinoFormConteudo', 'teaser-jornada');
    anota('ADMIN: aparece ao escolher o conteúdo do teaser', await vis());
    await adm.page.check('.treino-ev[value="ev3"]');
    await adm.page.fill('#treinoFormLink', 'http://inseguro.exemplo/video');
    await adm.page.click('.admin-modal-save-btn');
    await adm.page.waitForTimeout(300);
    const erroTxt = await adm.page.evaluate(() => { const e = document.getElementById('treinoFormErr'); return e && e.style.display !== 'none' ? e.textContent : ''; });
    anota('ADMIN: recusa endereço que não é https, sem gravar', /https:\/\//.test(erroTxt) && await adm.page.locator('#treinoFormLink').count() === 1, erroTxt);
    await adm.page.fill('#treinoFormLink', LINK);
    await adm.page.click('.admin-modal-save-btn');
    await adm.page.waitForTimeout(800);
    const gravado = await adm.page.evaluate((l) => (window.__ESCRITAS || []).some((w) => /^treinamentos\//.test(w.path) && w.valor && w.valor.link === l && w.valor.conteudoKey === 'teaser-jornada'), LINK);
    anota('ADMIN: grava o endereço https no treinamento', gravado);
    anota('ADMIN: sem erro de JavaScript', !adm.erros.length, adm.erros.slice(0, 3).join(' | '));
    await adm.ctx.close();
  }
  await browser.close();
  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})();
