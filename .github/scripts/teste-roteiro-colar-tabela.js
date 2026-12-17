/* Roteiro: tabela colada vira TABELA (17/12/2026).
 *
 * POR QUE ESTE TESTE EXISTE
 * O roteiro do Episódio III tinha no Passo a passo uma agenda colada de uma
 * tabela: como o editor só colava texto, as células viravam blocos de espaço
 * e as linhas grudavam ("#    Etapa    Tempo / 01    Mindfulness    5 min"),
 * um texto estranho e com cara de cortado. Agora o texto de uma tabela (uma
 * linha por linha, TAB entre as células — é o que Excel, Sheets, Word e
 * e-mail põem no clipboard) vira uma <table> de verdade, e o sanitizador
 * aceita TABLE/TR/TH/TD sem nenhum atributo.
 *
 * O QUE ELE EXIGE, em desktop e iPhone (Firebase falso):
 *   1. colar 3 linhas com TAB no Passo a passo vira uma tabela 3×3, a 1ª linha
 *      como cabeçalho, nenhuma célula perdida;
 *   2. uma linha só com TAB continua texto (não vira tabela);
 *   3. Salvar grava a tabela, sem atributo nenhum (nem onclick, nem style com url);
 *   4. reabrir mostra a tabela; uma tabela larga não faz a PÁGINA rolar para o
 *      lado no celular (ela rola dentro dela);
 *   5. reabrir e salvar sem mexer não muda o valor gravado;
 *   6. nenhum erro de JavaScript não tratado.
 */

const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE  = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');

const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
const ADM = 'adm@previ.com.br';

function banco() {
  const users = {}; users[chave(ADM)] = { name: 'ADMIN', email: ADM, area: 'INFOR' };
  const admins = {}; admins[chave(ADM)] = { email: ADM };
  return {
    'fa-users': users, 'fa-admins': admins, 'fa-diretores': {}, 'fa-facilitadores': {},
    'fa-users-log': {}, 'fa-progress': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    eventos: { ev1: { nome: 'EVENTO TESTE', order: 1, publicado: true, cargaHoraria: '8' } },
    turmas: {},
    'turmas-interesse': {}, 'turmas-interesse-log': {}, 'turmas-config': {}, 'turmas-checkin': {},
    'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, 'turmas-sorteio': {},
    avaliacoes: {}, pedidos: {}, holocron: {},
    'roteiros-evento': {
      ev1: {
        dias: { d1: { ordem: 10, titulo: '' } },
        atividades: {
          a1: {
            diaKey: 'd1', ordem: 10, titulo: 'Atividade com tabela',
            tipo: 'Dinâmica', horaInicio: '09:00', horaFim: '09:20', duracaoMinutos: 20,
            passoAPasso: 'Peça que cada participante escreva individualmente.',
          },
        },
      },
    },
  };
}

async function abrirRoteiroBase(browser, formato) {
  const ctx = await browser.newContext(formato.opts);
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify({
    db: banco(), user: { email: ADM, emailVerified: true, uid: 'u1' }, delayDefault: 15,
  }) + ';');
  await page.route('**/firebasejs/**', (r) =>
    r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) =>
    r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html#admin', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.admin-tab-btn', { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.locator('[data-ev-key="ev1"] .ev-toggle-icon').click();
  await page.waitForTimeout(300);
  await page.locator('[data-ev-key="ev1"] button', { hasText: 'Roteiro' }).first().click();
  await page.waitForTimeout(400);
  return { ctx, page, erros };
}

/* Dispara um "paste" de verdade (ClipboardEvent com DataTransfer) no campo,
   com o cursor no fim do texto. comImagem gera um PNG com ruído (não
   comprime bem — força a redução de tamanho); texto opcional junto. */
function colar(page, seletor, { comImagem, texto, largura, altura }) {
  return page.evaluate(async ({ seletor, comImagem, texto, largura, altura }) => {
    const area = document.querySelector(seletor);
    area.focus();
    const sel = window.getSelection(); const r = document.createRange();
    r.selectNodeContents(area); r.collapse(false); sel.removeAllRanges(); sel.addRange(r);
    const dt = new DataTransfer();
    if (texto) dt.setData('text/plain', texto);
    if (comImagem) {
      const cv = document.createElement('canvas'); cv.width = largura; cv.height = altura;
      const cx = cv.getContext('2d'); const id = cx.createImageData(largura, altura);
      let s = 7; for (let i = 0; i < id.data.length; i++) { s = (s * 16807) % 2147483647; id.data[i] = i % 4 === 3 ? 255 : s & 255; }
      cx.putImageData(id, 0, 0);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
      dt.items.add(new File([blob], 'print.png', { type: 'image/png' }));
    }
    area.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, { seletor, comImagem, texto, largura: largura || 300, altura: altura || 200 });
}

const lerAtividade = (page) => page.evaluate(() => window.__CFG.db['roteiros-evento'].ev1.atividades.a1);

async function testar(browser, formato) {
  const { ctx, page, erros } = await abrirRoteiroBase(browser, formato);
  try {
    await page.locator('.modal-box button', { hasText: 'Editar' }).first().click();
    await page.waitForSelector('#rfPasso');

    /* 1. três linhas com TAB → tabela 3×3 com cabeçalho */
    await colar(page, '#rfPasso', { texto: 'Etapa\tTempo\tQuem\r\nMindfulness\t5 min\tFacilitador\r\nAdjetivo do nome\t20 min\tTodos\r\n' });
    await page.waitForSelector('#rfPasso table');
    const t1 = await page.evaluate(() => Array.from(document.querySelectorAll('#rfPasso table tr')).map((tr) => Array.from(tr.children).map((c) => c.tagName + ':' + c.textContent.trim())));
    const esperado = [['TH:Etapa', 'TH:Tempo', 'TH:Quem'], ['TD:Mindfulness', 'TD:5 min', 'TD:Facilitador'], ['TD:Adjetivo do nome', 'TD:20 min', 'TD:Todos']];
    if (JSON.stringify(t1) !== JSON.stringify(esperado)) throw new Error('a tabela colada não ficou 3×3 com cabeçalho: ' + JSON.stringify(t1));
    console.log('  ok    colar 3 linhas com TAB vira tabela 3×3, 1ª linha como cabeçalho');

    /* 2. uma linha só com TAB continua texto */
    await colar(page, '#rfPasso', { texto: 'CELULA A\tCELULA B' });
    await page.waitForTimeout(200);
    if ((await page.locator('#rfPasso table').count()) !== 1) throw new Error('uma linha só com TAB virou tabela');
    if (!/CELULA A/.test(await page.locator('#rfPasso').innerText())) throw new Error('a linha com TAB não foi colada');
    console.log('  ok    uma linha só com TAB continua texto');

    /* 3. tabela com atributos perigosos enfiada no campo: grava sem atributo nenhum */
    await page.evaluate(() => { document.querySelector('#rfDicas').insertAdjacentHTML('beforeend', '<table border="1" onclick="alert(1)"><tr><td style="background:url(http://x/y.png)" onmouseover="alert(2)">dica</td></tr></table>'); });
    /* tabela larga, para o celular */
    await colar(page, '#rfObs', { texto: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((x) => 'COLUNA ' + x + ' COM TEXTO LONGO').join('\t') + '\n' + ['1', '2', '3', '4', '5', '6', '7', '8'].join('\t') });
    await page.waitForSelector('#rfObs table');
    await page.locator('.roteiro-form-salvar').click();
    await page.waitForTimeout(400);
    const a = await lerAtividade(page);
    if (!/<table><tbody><tr><th>Etapa<\/th><th>Tempo<\/th><th>Quem<\/th><\/tr>/.test(a.passoAPasso || '')) throw new Error('a tabela não foi gravada: ' + String(a.passoAPasso).slice(0, 300));
    if (!/Adjetivo do nome/.test(a.passoAPasso) || !/Peça que cada participante/.test(a.passoAPasso)) throw new Error('perdeu linha da tabela ou o texto que já existia');
    if (!/<table>/.test(a.dicasFacilitador || '') || /onclick|onmouseover|border=|url\(/.test(a.dicasFacilitador || '')) throw new Error('tabela gravada com atributo: ' + a.dicasFacilitador);
    console.log('  ok    Salvar grava a tabela (sem nenhum atributo) e o texto que já existia');

    /* 4. reabrir: tabela de volta; a larga não faz a página rolar */
    await page.locator('.modal-box button', { hasText: 'Editar' }).first().click();
    await page.waitForSelector('#rfPasso table');
    const rola = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (rola) throw new Error('a tabela larga fez a página rolar para o lado');
    /* 5. salvar sem mexer não muda nada */
    await page.locator('.roteiro-form-salvar').click();
    await page.waitForTimeout(400);
    const b = await lerAtividade(page);
    if (b.passoAPasso !== a.passoAPasso || b.observacoes !== a.observacoes) throw new Error('reabrir e salvar sem editar mudou o valor gravado');
    console.log('  ok    reabrir mostra a tabela, sem rolagem lateral da página; salvar de novo não muda nada');

    if (erros.length) throw new Error('erro de JS não tratado: ' + erros[0]);
  } finally {
    await ctx.close();
  }
}
(async () => {
  const FORMATOS = [
    { nome: 'desktop', opts: { viewport: { width: 1280, height: 800 } } },
    { nome: 'iPhone', opts: devices['iPhone 12'] },
  ];
  let falhas = 0;
  for (const formato of FORMATOS) {
    const browser = await chromium.launch();
    try {
      console.log(`\n== ${formato.nome} ==`);
      await testar(browser, formato);
    } catch (e) {
      falhas++;
      console.error(`  FALHA [${formato.nome}]: ${e.message}`);
    } finally {
      await browser.close();
    }
  }
  if (falhas) { console.error(`\n${falhas} falha(s).`); process.exit(1); }
  console.log('\nTudo certo nos dois formatos.');
})();
