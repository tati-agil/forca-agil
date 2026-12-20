/* Roteiro: "Imprimir todos os dias" — o roteiro inteiro num documento só (20/12/2026).
 *
 * POR QUE ESTE TESTE EXISTE
 * A impressão do roteiro era só de um dia por vez (botões dentro de cada dia). A dona pediu o roteiro de todos os dias
 * junto. A linha "Todos os dias" ao lado das abas escolhe o formato (Agenda resumida, Agenda + Objetivos, Roteiro
 * completo, Passo a passo) e abre UMA janela com todos os dias, montados pelas mesmas funções da impressão de um dia.
 *
 * O QUE ELE EXIGE (Firebase falso, computador e celular):
 *   1. com 2 dias, a linha aparece ao lado das abas, com os 4 formatos;
 *   2. em cada formato, a janela tem os 2 dias (as atividades de cada um), e o 2º começa em página nova na impressão;
 *   3. o PDF A4 tem pelo menos 2 folhas (uma quebra por dia);
 *   4. com 1 dia só, a linha não aparece;
 *   5. sem rolagem lateral na tela do roteiro; nenhum erro de JavaScript.
 */

const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE  = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');

const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
const ADM = 'adm@previ.com.br';

function banco(doisDias) {
  const users = {}; users[chave(ADM)] = { name: 'ADMIN', email: ADM, area: 'INFOR' };
  const admins = {}; admins[chave(ADM)] = { email: ADM };
  const dias = { d1: { ordem: 10, titulo: 'Abertura' } };
  const atividades = {
    a1: { diaKey: 'd1', ordem: 10, titulo: 'Atividade do primeiro dia', tipo: 'Dinâmica', horaInicio: '09:00', horaFim: '09:30', duracaoMinutos: 30,
      objetivo: 'Objetivo do dia 1', passoAPasso: 'Passo do dia 1' },
  };
  if (doisDias) {
    dias.d2 = { ordem: 20, titulo: 'Encerramento' };
    atividades.a2 = { diaKey: 'd2', ordem: 10, titulo: 'Atividade do segundo dia', tipo: 'Reflexão', horaInicio: '09:00', horaFim: '10:00', duracaoMinutos: 60,
      objetivo: 'Objetivo do dia 2', passoAPasso: 'Passo do dia 2' };
  }
  return {
    'fa-users': users, 'fa-admins': admins, 'fa-diretores': {}, 'fa-facilitadores': {},
    'fa-users-log': {}, 'fa-progress': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    eventos: { ev1: { nome: 'EVENTO TESTE', order: 1, publicado: true, cargaHoraria: '8' } },
    turmas: {},
    'turmas-interesse': {}, 'turmas-interesse-log': {}, 'turmas-config': {}, 'turmas-checkin': {},
    'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, 'turmas-sorteio': {},
    avaliacoes: {}, pedidos: {}, holocron: {},
    'roteiros-evento': { ev1: { dias, atividades } },
  };
}

async function abrirRoteiroBase(browser, formato, doisDias) {
  const ctx = await browser.newContext(formato.opts);
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify({
    db: banco(doisDias), user: { email: ADM, emailVerified: true, uid: 'u1' }, delayDefault: 15,
  }) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html#admin', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.admin-tab-btn', { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.locator('[data-ev-key="ev1"] .ev-toggle-icon').click();
  await page.waitForTimeout(300);
  await page.locator('[data-ev-key="ev1"] button', { hasText: 'Roteiro' }).first().click();
  await page.locator('button', { hasText: 'DIA 1' }).first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  return { ctx, page, erros };
}

const FORMATOS = [
  { id: 'agenda', rotulo: 'Agenda resumida' },
  { id: 'objetivos', rotulo: 'Agenda + Objetivos' },
  { id: 'completo', rotulo: 'Roteiro completo' },
  { id: 'passo', rotulo: 'Passo a passo' },
];
const TELAS = [
  { nome: 'computador', opts: { viewport: { width: 1280, height: 800 } } },
  { nome: 'celular', opts: { ...devices['Pixel 5'] } },
];

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  const anota = (linha, ok, detalhe) => { if (ok) console.log('  ok    ' + linha); else { falhas++; console.error('  FALHA ' + linha + (detalhe ? ' → ' + detalhe : '')); } };
  try {
    for (const tela of TELAS) {
      console.log('\n===== ' + tela.nome.toUpperCase() + ' =====');
      const { ctx, page, erros } = await abrirRoteiroBase(browser, tela, true);
      const linha = page.locator('.rt-todos-dias');
      anota('com 2 dias, a linha "Todos os dias" aparece ao lado das abas', await linha.isVisible().catch(() => false));
      const opcoes = await linha.locator('select option').allTextContents();
      anota('ela oferece os 4 formatos', JSON.stringify(opcoes) === JSON.stringify(FORMATOS.map((f) => f.rotulo)), JSON.stringify(opcoes));
      const largura = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      anota('sem rolagem lateral na tela do roteiro', largura);
      for (const f of FORMATOS) {
        await linha.locator('select').selectOption(f.id);
        const [pop] = await Promise.all([page.waitForEvent('popup', { timeout: 15000 }), linha.locator('[data-rt-todos-dias]').click()]);
        await pop.waitForLoadState('load'); await pop.waitForSelector('.rp-dia'); await pop.waitForTimeout(300);
        await pop.emulateMedia({ media: 'print' });
        const info = await pop.evaluate(() => {
          const secs = Array.from(document.querySelectorAll('.rp-dia'));
          return { n: secs.length, t1: /primeiro dia/.test(secs[0] ? secs[0].innerText : ''), t2: /segundo dia/.test(secs[1] ? secs[1].innerText : ''),
            q1: secs[0] ? getComputedStyle(secs[0]).breakBefore : '', q2: secs[1] ? getComputedStyle(secs[1]).breakBefore : '',
            h1s: Array.from(document.querySelectorAll('h1')).map((h) => h.textContent) };
        });
        anota(f.rotulo + ': os 2 dias no mesmo documento, cada um com as suas atividades', info.n === 2 && info.t1 && info.t2, JSON.stringify(info));
        anota(f.rotulo + ': o 2º dia começa em página nova (o 1º não)', info.q2 === 'page' && info.q1 !== 'page', info.q1 + ' / ' + info.q2);
        anota(f.rotulo + ': o título de cada dia diz qual é', info.h1s.length === 2 && /Dia 1/.test(info.h1s[0]) && /Dia 2/.test(info.h1s[1]), JSON.stringify(info.h1s));
        if (tela.nome === 'computador') {
          const pdf = await pop.pdf({ format: 'A4', printBackground: true });
          const folhas = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
          anota(f.rotulo + ': o PDF A4 sai com uma folha por dia (pelo menos 2)', folhas >= 2, folhas + ' folha(s)');
        }
        await pop.close();
      }
      anota('nenhum erro de JavaScript (2 dias)', erros.length === 0, erros[0]);
      await ctx.close();

      const um = await abrirRoteiroBase(browser, tela, false);
      const visivel = await um.page.locator('.rt-todos-dias').isVisible().catch(() => false);
      anota('com 1 dia só, a linha "Todos os dias" não aparece', !visivel);
      anota('nenhum erro de JavaScript (1 dia)', um.erros.length === 0, um.erros[0]);
      await um.ctx.close();
    }
  } finally { await browser.close(); }
  if (falhas) { console.error('\n' + falhas + ' falha(s).'); process.exit(1); }
  console.log('\nTudo certo: o roteiro de todos os dias sai num documento só, um dia por página.');
})();
