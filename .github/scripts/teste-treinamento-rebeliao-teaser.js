/* Treinamentos novos de 20/12/2026: a apresentação do Episódio III ("A Rebelião se Espalha", só admin) e o
 * Teaser da Jornada (vídeo, para quem está inscrita nos eventos marcados). Os dois usam UM arquivo de vídeo só no site
 * (forca-agil/teaser-jornada/teaser-jornada.mp4 — o teaser de 15/12, com a tripulação de 7 pessoas, comprimido).
 *
 * Roda com o Firebase falso, em desktop e celular (375 px). Exige:
 *   1. inscrita no evento vê o teaser e NÃO vê a apresentação (é de quem conduz a turma); o admin vê os dois;
 *   2. a apresentação: cartão "Apresentação", abre em tela cheia na moldura com a CSP publicada, avança, o Esc (para a
 *      fala) não fecha, o "← Voltar" fecha; o vídeo que ela usa é servido;
 *   3. o teaser: cartão "Vídeo" com "Assistir", abre na moldura com a CSP publicada, com o vídeo do arquivo único;
 *   4. todo áudio e toda fonte que a apresentação cita existem; o vídeo existe e tem menos de 50 MB (GitHub);
 *   5. abertos direto pelo endereço, voltam ao site; sem erro de JavaScript, de CSP nem arquivo faltando.
 * O navegador dos testes (Chromium) não toca H.264 — por isso se confere o arquivo servido, não a reprodução.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const RAIZ = path.join(__dirname, '../..');
const PASTA = path.join(RAIZ, 'forca-agil/apresentacao-rebeliao-iii');
const VIDEO = path.join(RAIZ, 'forca-agil/teaser-jornada/teaser-jornada.mp4');
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const CSP = JSON.parse(fs.readFileSync(path.join(RAIZ, 'firebase.json'), 'utf8')).hosting.headers
  .reduce((m, h) => { const c = h.headers.find((x) => x.key === 'Content-Security-Policy'); if (c) m[h.source] = c.value; return m; }, {});
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
const ADM = 'adm@previ.com.br', PART = 'participante@previ.com.br';

function banco() {
  const users = {};
  [ADM, PART].forEach((e) => { users[chave(e)] = { name: e.split('@')[0].toUpperCase(), email: e, area: 'INFOR' }; });
  return {
    'fa-users': users, 'fa-admins': { [chave(ADM)]: { email: ADM, name: 'ADM' } }, 'fa-diretores': {}, 'fa-facilitadores': {},
    'fa-progress': {}, 'fa-progress-historico': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    eventos: { ev3: { nome: 'EPISÓDIO III', order: 1, publicado: true }, ev4: { nome: 'EPISÓDIO IV', order: 2, publicado: true } },
    turmas: { t3: { label: 'TURMA 3', eventoKey: 'ev3', dias: ['2026-11-10'] } },
    'turmas-interesse': { t3: { [chave(PART)]: { name: 'PARTICIPANTE', email: PART, status: 'inscrito', confirmedByAdmin: ADM } } },
    treinamentos: {
      tjedi: { nome: 'Treinamento Jedi', conteudoKey: 'jedi', eventos: { ev3: true }, order: 1 },
      trebel: { nome: 'A Rebelião se Espalha', conteudoKey: 'rebeliao-iii', eventos: { ev3: true }, order: 2 },
      tteaser: { nome: 'Teaser da Jornada', conteudoKey: 'teaser-jornada', eventos: { ev3: true, ev4: true }, order: 3 },
    },
    'treinamentos-conteudo': {},
    avaliacoes: {}, 'turmas-config': {}, 'turmas-checkin': {}, 'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, holocron: {}, pedidos: {},
  };
}

async function abrir(browser, opts, email) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) erros.push(m.text()); });
  page.on('response', (r) => { if (/apresentacao-rebeliao-iii|teaser-jornada/.test(r.url()) && r.status() >= 400) erros.push(r.status() + ' ' + r.url()); });
  await page.addInitScript('window.__CFG = ' + JSON.stringify({ db: banco(), user: { email, emailVerified: true, uid: 'u1' }, delayDefault: 20 }) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  /* as duas páginas com a CSP publicada (o servidor local não manda nenhuma); o vídeo não é baixado inteiro a cada teste */
  for (const p of ['apresentacao-rebeliao-iii', 'teaser-jornada']) {
    await page.route('**/' + p + '/index.html', async (r) => {
      const resp = await r.fetch();
      await r.fulfill({ response: resp, headers: Object.assign({}, resp.headers(), { 'content-security-policy': CSP['/forca-agil/' + p + '/index.html'] }) });
    });
  }
  await page.route('**/teaser-jornada.mp4', (r) => r.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(16) }));
  await page.goto(BASE + '/index.html#treinamento', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !document.getElementById('treinamento').hidden || !document.getElementById('treinamento-sem-acesso').hidden, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  return { ctx, page, erros };
}
const opcoes = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.treino-seletor [data-treino], .treino-seletor-select option'))
  .map((o) => o.getAttribute('data-treino') || o.value));
async function escolher(page, k) {
  if (await page.locator('.treino-seletor [data-treino="' + k + '"]').count()) await page.click('.treino-seletor [data-treino="' + k + '"]');
  else await page.selectOption('.treino-seletor-select', k);
}
const cartao = (page) => page.evaluate(() => ['treinoCardTipo', 'treinoCardTitulo', 'treinoCardToggle'].map((i) => (document.getElementById(i) || {}).textContent || ''));

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  const anota = (l, ok, d) => { if (ok) console.log('  ok    ' + l); else { falhas++; console.error('  FALHA ' + l + (d ? ' → ' + d : '')); } };

  /* 4: arquivos */
  const falas = Object.keys((require(path.join(PASTA, 'js/falas-dados.js')).falas) || {});
  const faltam = falas.filter((id) => !fs.existsSync(path.join(PASTA, 'audio/falas', id + '.mp3')));
  anota('as ' + falas.length + ' falas da apresentação têm o áudio na pasta', falas.length > 0 && !faltam.length, faltam.join(' '));
  const js = fs.readdirSync(path.join(PASTA, 'js')).map((f) => fs.readFileSync(path.join(PASTA, 'js', f), 'utf8')).join('\n');
  const sfx = [...new Set((js.match(/sfx:\s*'([a-z0-9_]+)'/g) || []).map((s) => s.replace(/.*'(.*)'/, '$1')).concat(['confirma']))];
  anota('os efeitos sonoros citados existem', sfx.every((n) => fs.existsSync(path.join(PASTA, 'audio/sfx', n + '.mp3'))), sfx.join(' '));
  const html = fs.readFileSync(path.join(PASTA, 'index.html'), 'utf8');
  const fontes = (html.match(/url\('([^']+)'\)/g) || []).map((s) => s.slice(5, -2));
  anota('as fontes existem e nada vem de fora do site', fontes.length === 4 && fontes.every((f) => fs.existsSync(path.join(PASTA, f))) && !/https?:\/\//.test(html + js));
  anota('nenhuma das duas páginas tem script embutido (a CSP publicada não deixaria rodar)',
    !/<script>/.test(html) && !/<script>/.test(fs.readFileSync(path.join(RAIZ, 'forca-agil/teaser-jornada/index.html'), 'utf8')) &&
    /script-src 'self';/.test(CSP['/forca-agil/apresentacao-rebeliao-iii/index.html'] || '') && /script-src 'self';/.test(CSP['/forca-agil/teaser-jornada/index.html'] || ''));
  const mb = fs.existsSync(VIDEO) ? fs.statSync(VIDEO).size / 1048576 : 0;
  anota('o vídeo único existe e cabe no GitHub (menos de 50 MB)', mb > 1 && mb < 50, mb.toFixed(1) + ' MB');
  anota('a apresentação usa o vídeo único (não uma cópia)', /src="\.\.\/teaser-jornada\/teaser-jornada\.mp4"/.test(html) && !fs.existsSync(path.join(PASTA, 'video')));

  const FORMATOS = [['desktop', { viewport: { width: 1366, height: 768 } }], ['celular', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }]];
  for (const [nome, opts] of FORMATOS) {
    console.log('\n===== ' + nome.toUpperCase() + ' =====');
    /* 1 + 3: participante */
    const p = await abrir(browser, opts, PART);
    const op = await opcoes(p.page);
    anota('inscrita vê o teaser e não vê a apresentação', op.includes('tteaser') && !op.includes('trebel'), op.join(' | '));
    await escolher(p.page, 'tteaser');
    const c = await cartao(p.page);
    anota('o cartão do teaser é de vídeo, com "Assistir"', c[0] === 'Vídeo' && /Assistir/.test(c[2]), c.join(' | '));
    await p.page.click('#treinoCardToggle');
    const ft = p.page.frameLocator('.jogo-tela-moldura');
    await ft.locator('video#teaser').waitFor({ state: 'attached', timeout: 15000 });
    const src = await ft.locator('video#teaser').evaluate((v) => v.currentSrc || v.src);
    anota('o teaser abre na moldura com o vídeo único', /\/forca-agil\/teaser-jornada\/teaser-jornada\.mp4$/.test(src), src);
    anota('o vídeo cabe na tela (sem rolagem lateral na moldura)', await ft.locator('video#teaser').evaluate((v) => v.getBoundingClientRect().right <= innerWidth + 1));
    await p.page.click('.jogo-tela .avp-voltar-link');
    anota('"← Voltar" fecha o teaser', await p.page.locator('.jogo-tela').count() === 0);
    anota('sem erro de JavaScript, de CSP nem arquivo faltando (participante)', !p.erros.length, p.erros.slice(0, 3).join(' | '));
    await p.ctx.close();

    /* 1 + 2: admin */
    const { ctx, page, erros } = await abrir(browser, opts, ADM);
    const oa = await opcoes(page);
    anota('o admin vê a apresentação e o teaser', oa.includes('trebel') && oa.includes('tteaser'), oa.join(' | '));
    await escolher(page, 'trebel');
    const ca = await cartao(page);
    anota('o cartão é de apresentação', ca[0] === 'Apresentação' && /Abrir apresentação/.test(ca[2]), ca.join(' | '));
    await page.click('#treinoCardToggle');
    const f = page.frameLocator('.jogo-tela-moldura');
    await f.locator('canvas#c').waitFor({ timeout: 15000 });
    const fr = page.frames().find((x) => /apresentacao-rebeliao-iii/.test(x.url()));
    await fr.waitForFunction(() => window.GK && window.GK.i() === 0, null, { timeout: 15000 });
    anota('abre em tela cheia, na primeira tela', await page.evaluate(() => { const r = document.querySelector('.jogo-tela').getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1; }));
    const vsrc = await fr.evaluate(() => document.getElementById('video').src);
    const st = await fr.evaluate((u) => fetch(u, { method: 'HEAD' }).then((r) => r.status, () => 0), vsrc);
    anota('o vídeo da apresentação é o arquivo único e é servido', /\/forca-agil\/teaser-jornada\/teaser-jornada\.mp4$/.test(vsrc) && st === 200, vsrc + ' ' + st);
    await f.locator('canvas#c').click();
    await fr.waitForFunction(() => window.GK.i() === 1 || window.GK.passo() > 0 || window.GK.comandos() > 0, null, { timeout: 5000 });
    anota('avançar funciona dentro do site', (await fr.evaluate(() => window.GK.comandos())) >= 1);
    await f.locator('canvas#c').press('Escape');
    await page.waitForTimeout(300);
    anota('Esc (parar a fala) não fecha a apresentação', await page.locator('.jogo-tela').count() === 1);
    await page.click('.jogo-tela .avp-voltar-link');
    anota('"← Voltar" fecha e fica no Treinamento', await page.locator('.jogo-tela').count() === 0 && /#treinamento/.test(page.url()));
    anota('sem erro de JavaScript, de CSP nem arquivo faltando (admin)', !erros.length, erros.slice(0, 3).join(' | '));

    /* 5: abertos direto pelo endereço */
    for (const pg of ['apresentacao-rebeliao-iii', 'teaser-jornada']) {
      const p2 = await ctx.newPage();
      await p2.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
      await p2.route('**/teaser-jornada.mp4', (r) => r.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(16) }));
      await p2.goto(BASE + '/forca-agil/' + pg + '/index.html');
      await p2.waitForURL(/index\.html#treinamento/, { timeout: 10000, waitUntil: 'commit' });
      anota(pg + ': aberto direto, volta ao site', /\/index\.html#treinamento/.test(p2.url()), p2.url());
      await p2.close();
    }
    await ctx.close();
  }
  await browser.close();
  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})();
