/* Roteiro impresso: atividades só com título não podem pular de página em bloco (17/12/2026).
 *
 * POR QUE ESTE TESTE EXISTE
 * O roteiro-base do Episódio III (1 atividade com passo a passo + 6 só com título
 * e duração) saía com um vão preto grande na página 1 e as 6 atividades empurradas
 * juntas para a página 2. Causa: o "break-after: avoid" do horário — o último
 * elemento de um cartão sem conteúdo — vazava para o espaço ENTRE os cartões, e as
 * atividades vazias seguidas viravam um bloco só, inquebrável. Tudo cabia numa folha.
 *
 * O QUE ELE EXIGE (Firebase falso), no "Roteiro completo" e no "Passo a passo":
 *   1. na mídia de impressão, o último elemento de TODO cartão de atividade tem
 *      break-after: auto (não segura a quebra entre um cartão e o próximo), e o
 *      título continua preso ao horário (h3 com break-after: avoid);
 *   2. o roteiro desse tamanho, em PDF A4, sai numa folha só;
 *   3. nenhum erro de JavaScript.
 * (O PDF não deixa medir ONDE a página quebra — por isso a regra é conferida
 *  direto no estilo calculado; foi o que vazava.)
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
        atividades: (() => {
          const o = { a1: { diaKey: 'd1', ordem: 10, titulo: 'Mindfulness', tipo: 'Dinâmica', horaInicio: '09:00', horaFim: '09:05', duracaoMinutos: 5,
            passoAPasso: 'Respire fundo três vezes.<br>Observe a respiração por um minuto.<br>Compartilhe uma palavra sobre como chegou.' } };
          ['Adjetivo do nome', 'Imersão Força Ágil', 'O Império do "Sempre Foi Assim"', 'Missão da Galáxia - Rodada 1', 'Missão da Galáxia - Rodada 2', 'Mesa Redonda']
            .forEach((t, i) => { o['a' + (i + 2)] = { diaKey: 'd1', ordem: 20 + i * 10, titulo: t, duracaoMinutos: 15 }; });
          return o;
        })(),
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

async function pdfDe(page, rotulo) {
  const [pop] = await Promise.all([page.waitForEvent('popup', { timeout: 15000 }), page.locator('.modal-box button', { hasText: rotulo }).first().click()]);
  await pop.waitForLoadState('load'); await pop.waitForSelector('.rp-atv'); await pop.waitForTimeout(300);
  await pop.emulateMedia({ media: 'print' });
  const regra = await pop.evaluate(() => Array.from(document.querySelectorAll('.rp-atv')).map((c) => {
    const ult = c.lastElementChild, h3 = c.querySelector('h3');
    return { ult: getComputedStyle(ult).breakAfter, h3: h3 && h3 !== ult ? getComputedStyle(h3).breakAfter : 'avoid-page' };
  }));
  const pdf = await pop.pdf({ format: 'A4', printBackground: true });
  const n = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  await pop.close();
  return { n, regra };
}

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  try {
    const { ctx, page, erros } = await abrirRoteiroBase(browser, { opts: { viewport: { width: 1280, height: 800 } } });
    for (const rot of ['Roteiro completo', 'Passo a passo']) {
      const temBotao = await page.locator('.modal-box button', { hasText: rot }).count();
      if (!temBotao) { falhas++; console.error('  FALHA botão "' + rot + '" não encontrado'); continue; }
      const { n, regra } = await pdfDe(page, rot);
      const prende = regra.filter((x) => x.ult !== 'auto'), solto = regra.filter((x) => !/avoid/.test(x.h3));
      if (regra.length === 7 && !prende.length && !solto.length) console.log('  ok    ' + rot + ': nenhum cartão segura a quebra para o próximo; título preso ao horário');
      else { falhas++; console.error('  FALHA ' + rot + ': ' + JSON.stringify({ cartoes: regra.length, prende: prende.length, tituloSolto: solto.length })); }
      if (n === 1) console.log('  ok    ' + rot + ': 1 atividade com texto + 6 só com título numa folha');
      else { falhas++; console.error('  FALHA ' + rot + ': saiu em ' + n + ' folhas'); }
    }
    if (erros.length) { falhas++; console.error('  FALHA erro de JS: ' + erros[0]); }
    await ctx.close();
  } finally { await browser.close(); }
  if (falhas) { console.error('\n' + falhas + ' falha(s).'); process.exit(1); }
  console.log('\nTudo certo.');
})();
