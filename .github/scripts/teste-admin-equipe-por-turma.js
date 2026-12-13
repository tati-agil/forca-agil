/* ADMIN › Facilitadores › "Equipe de facilitação por turma" (pedido da dona, 03/12/2026).
 *
 * POR QUE ESTE TESTE EXISTE
 * A dona precisa achar as turmas sem equipe de facilitação registrada (ou sem responsável) e exportar a equipe × turmas
 * com filtro. A tabela é só leitura (a equipe continua sendo mudada pelo botão Equipe da turma).
 *
 * Firebase falso, dados 100% sintéticos. O QUE ELE EXIGE:
 *   1. padrão "todas, menos as canceladas": as turmas não canceladas, em ordem de data, com responsável e facilitadores;
 *   2. filtro de equipe: "sem ninguém na equipe" e "sem responsável" acham as turmas certas; a contagem acompanha;
 *   3. filtros de situação (Cancelada, Concluída) e de evento;
 *   4. o Excel leva só o que está filtrado, com nomes e e-mails da equipe;
 *   5. abrir a aba não grava nada; desktop e 375 px sem rolagem lateral, sem erro de JS.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { esperarCondicao } = require('./esperas');

const BASE = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
function dia(o) { const d = new Date(); d.setDate(d.getDate() + o); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

const ADM = 'admin.eq@previ.com.br', RESP = 'resp.eq@previ.com.br', APOIO = 'apoio.eq@previ.com.br';
const pessoa = (e, papel) => ({ email: e, name: e.split('@')[0].toUpperCase().replace(/\./g, ' '), papel, addedAt: '2026-10-01T10:00:00.000Z', addedBy: ADM });
const tu = (label, eventoKey, order, dias) => ({ label, eventoKey, order, dias, horarioInicio: '09:00', horarioFim: '12:00' });

function banco() {
  return {
    'fa-users': { [chave(ADM)]: { name: 'ADMIN EQ', email: ADM, area: 'TI', emailConfirmado: true } },
    'fa-admins': { [chave(ADM)]: { email: ADM, name: 'ADMIN EQ' } },
    'fa-facilitadores': { [chave(RESP)]: { email: RESP, name: 'RESP EQ', ativo: true }, [chave(APOIO)]: { email: APOIO, name: 'APOIO EQ', ativo: true } },
    'fa-diretores': {}, 'fa-gerentes': {}, 'fa-users-log': {}, 'fa-progress': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    eventos: { evX: { nome: 'EVENTO X SINTETICO', order: 1, publicado: true }, evY: { nome: 'EVENTO Y SINTETICO', order: 2, publicado: true } },
    turmas: {
      tSem: tu('X SEM EQUIPE', 'evX', 1, [dia(10)]),
      tOk: tu('X COMPLETA', 'evX', 2, [dia(12)]),
      tApoio: tu('X SO APOIO', 'evX', 3, [dia(14)]),
      tCanc: tu('X CANCELADA', 'evX', 4, [dia(16)]),
      tConc: tu('Y CONCLUIDA', 'evY', 1, [dia(-20)]),
    },
    // a lista de tipos de atividade já existe (vazia, o ADMIN grava a lista padrão uma vez ao abrir — comportamento antigo, fora deste teste)
    'roteiro-tipos-atividade': { t1: { nome: 'Abertura', createdAt: '2026-10-01T10:00:00.000Z' } },
    'turmas-config': { tCanc: { cancelamento: { motivo: 'outro', justificativa: 'teste sintetico', em: '2026-10-01T10:00:00.000Z', por: ADM } }, tConc: { encerrada: true } },
    'turmas-equipe': {
      tOk: { [chave(RESP)]: pessoa(RESP, 'responsavel'), [chave(APOIO)]: pessoa(APOIO, 'facilitador') },
      tApoio: { [chave(APOIO)]: pessoa(APOIO, 'facilitador') },
      tConc: { [chave(RESP)]: pessoa(RESP, 'responsavel') },
    },
    'turmas-interesse': {}, 'turmas-checkin': {},
  };
}

let falhas = 0;
const ok = (n, c, x) => { if (c) console.log('  ok    ' + n); else { falhas++; console.log('  FALHA ' + n + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };

async function rodar(browser, rotulo, viewport, mobile) {
  console.log('\n== ' + rotulo + ' ==');
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: !!mobile, hasTouch: !!mobile, acceptDownloads: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify({ db: banco(), user: { email: ADM, emailVerified: true, uid: 'adm' }, delayDefault: 20 }) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html#admin', { waitUntil: 'domcontentloaded' });
  await esperarCondicao(page, () => Array.from(document.querySelectorAll('.admin-tab-btn')).some((x) => /Facilitadores/i.test(x.textContent)), null, { limite: 15000, descricao: 'aba Facilitadores do ADMIN' });
  await page.evaluate(() => { window.__ESCRITAS = []; Array.from(document.querySelectorAll('.admin-tab-btn')).find((x) => /Facilitadores/i.test(x.textContent)).click(); });
  await esperarCondicao(page, () => !!document.querySelector('[data-eqt="lista"] tbody'), null, { limite: 15000, descricao: 'tabela de equipe por turma' });

  const linhas = () => page.$$eval('[data-eqt="lista"] tbody tr', (l) => l.map((tr) => tr.getAttribute('data-eqt-turma')));
  const celulas = (k) => page.$$eval('[data-eqt-turma="' + k + '"] td', (l) => l.map((td) => td.textContent.trim()));
  const filtrar = async (n, v) => { await page.selectOption('[data-eqt-filtro="' + n + '"]', v); };
  const contagem = () => page.textContent('[data-eqt="contagem"]');

  ok('1 padrão: turmas não canceladas, em ordem de data', JSON.stringify(await linhas()) === JSON.stringify(['tConc', 'tSem', 'tOk', 'tApoio']), await linhas());
  const cOk = await celulas('tOk'), cSem = await celulas('tSem'), cApoio = await celulas('tApoio');
  ok('1b responsável e facilitadores por nome; situação; sem equipe / sem responsável destacados', cOk[4] === 'RESP EQ' && cOk[5] === 'APOIO EQ' && cOk[3] === 'Programada' && cSem[4] === 'sem equipe' && cApoio[4] === 'sem responsável' && cApoio[5] === 'APOIO EQ' && (await celulas('tConc'))[3] === 'Concluída', [cOk, cSem, cApoio]);
  ok('1c contagem', /^4 turmas · 1 sem ninguém na equipe · 2 sem responsável$/.test(await contagem()), await contagem());
  await filtrar('equipe', 'sem-equipe');
  ok('2 "Sem ninguém na equipe"', JSON.stringify(await linhas()) === '["tSem"]', await linhas());
  await filtrar('equipe', 'sem-responsavel');
  ok('2b "Sem responsável" (inclui a sem equipe)', JSON.stringify(await linhas()) === '["tSem","tApoio"]', await linhas());
  await filtrar('equipe', ''); await filtrar('situacao', 'cancelada');
  ok('3 situação Cancelada', JSON.stringify(await linhas()) === '["tCanc"]' && (await celulas('tCanc'))[3] === 'Cancelada', await linhas());
  await filtrar('situacao', ''); await filtrar('evento', 'evY');
  ok('3b evento Y, todas as situações', JSON.stringify(await linhas()) === '["tConc"]', await linhas());
  await filtrar('evento', 'evX'); await filtrar('situacao', 'ativas');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-eqt="exportar"]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, '').split(/\r?\n/);
  ok('4 Excel: só o filtrado (evento X, sem canceladas), com nomes e e-mails', csv.length === 4 && /^Evento;Turma;Data;Situação;Responsável;E-mail do responsável;Facilitadores;E-mails dos facilitadores;Pessoas na equipe$/.test(csv[0]) &&
    csv[2] === 'EVENTO X SINTETICO;X COMPLETA;' + dia(12).split('-').reverse().join('/') + ';Programada;RESP EQ;' + RESP + ';APOIO EQ;' + APOIO + ';2' && /^EVENTO X SINTETICO;X SEM EQUIPE;.*;Programada;;;;;0$/.test(csv[1]) && /X SO APOIO/.test(csv[3]) && /^equipe-por-turma-\d{4}-\d{2}-\d{2}\.csv$/.test(dl.suggestedFilename()), csv);
  /* treinamentos/<id>: a criação do treinamento padrão que o ADMIN faz ao abrir (seedTreinamentoPadrao), não desta tabela */
  const escritas = await page.evaluate(() => (window.__ESCRITAS || []).map((x) => x.path).filter((p) => !/^treinamentos\//.test(p)));
  ok('5 abrir e filtrar não grava nada', !escritas.length, escritas);
  const lateral = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok('5b sem rolagem lateral da página e sem erro de JS', !lateral && !erros.length, erros);
  if (process.env.FA_FOTOS) await page.locator('[data-eqt="secao"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'equipe-por-turma-' + viewport.width + '.png') });
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await rodar(browser, 'desktop 1280', { width: 1280, height: 900 }, false);
  await rodar(browser, 'celular 375', { width: 375, height: 812 }, true);
  await browser.close();
  if (falhas) { console.error('\n' + falhas + ' falha(s).'); process.exit(1); }
  console.log('\nTUDO OK.');
})();
