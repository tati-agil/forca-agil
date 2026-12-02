/* Exportações por turma do painel (Estado atual, ↓ CSV da turma, Histórico, Sorteios) e o cabeçalho da turma.
 *
 * Toda exportação por turma traz, logo depois de "Turma", as colunas da turma: Data da turma, Horário, Sala e Público
 * (o "Quem participa" do evento; vazio no evento = Empregados). A frequência sai como "1 de 2 (50%)" — antes era "1/2",
 * que o Excel abria como DATA (1º de fevereiro). O cabeçalho da turma no painel mostra também o horário e o público.
 * Roda com o Firebase falso; baixa os arquivos de verdade e lê o CSV. Só desktop (fluxo de admin; o cabeçalho em 375 px
 * é conferido por imagem no PR).
 *
 * O QUE ELE EXIGE:
 *   1. "Estado atual": colunas da turma depois de "Turma", valores certos, público padrão "Empregados", e a frequência
 *      "1 de 2 (50%)" (nunca "1/2");
 *   2. "↓ CSV" da turma: as mesmas colunas e a frequência no mesmo formato;
 *   3. "Histórico": as colunas da turma em cada linha;
 *   4. "Sorteios": as colunas da turma sorteada;
 *   5. o cabeçalho da turma no painel mostra horário e público;
 *   6. nenhum erro de JavaScript não tratado;
 *   8. a frequência mínima é o parâmetro do EVENTO (aqui 50%): o CSV da turma diz "Atingiu critério (50%)" e "Sim" com 1 de 2;
 *   9. Excel "Turmas e parâmetros": evento sem o campo de lista de espera aparece "Aceita lista de espera = Sim" (como no site);
 *  11. "Estado atual": colunas "Frequência mínima" (a do evento) e "Resultado" — Aprovado/Reprovado só para inscrito em
 *      turma já realizada (aqui TURMA Z, dias passados, mínimo 50%: 1 de 2 = Aprovado, 0 de 2 = Reprovado); turma futura
 *      ou quem não é inscrito sai em branco;
 *  10. "Tirar da lista" → turma como Inscrita tira a inscrição da pessoa em outra turma (com aviso), como o Confirmar;
 *   7. "📊 Turmas e parâmetros": Excel com as abas Turmas (uma linha por turma, com os parâmetros dela e do evento) e
 *      Eventos (uma linha por evento) — sem pessoas: nenhum nome nem e-mail, só contagens. */
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { esperarSessaoAssentada, esperarCondicao } = require('./esperas');
const XLSX = require(path.join(__dirname, '..', '..', 'forca-agil', 'xlsx.mini.min.js'));

const BASE  = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);

const ADM = 'adm@previ.com.br', P1 = 'presente@previ.com.br', ESP = 'na.fila@previ.com.br', APR = 'aprovada@previ.com.br', REP = 'reprovada@previ.com.br';
const COLS = ['Turma', 'Data da turma', 'Horário', 'Sala', 'Público'];

function banco() {
  const users = { [chave(ADM)]: { name: 'ADMIN', email: ADM, area: 'INFOR' }, [chave(P1)]: { name: 'PRESENTE UM', email: P1, area: 'GECAT' }, [chave(ESP)]: { name: 'NA FILA', email: ESP, area: 'GECAT' },
    [chave(APR)]: { name: 'APROVADA', email: APR, area: 'GEBEN' }, [chave(REP)]: { name: 'REPROVADA', email: REP, area: 'GEBEN' } };
  return {
    'fa-users': users, 'fa-admins': { [chave(ADM)]: { email: ADM, name: 'ADMIN' } }, 'fa-diretores': {}, 'fa-facilitadores': {}, 'fa-gerentes': {},
    'fa-users-log': {}, 'fa-progress': {}, 'fa-reset-signal': {},
    'fa-espera': { [chave(ESP)]: { 'lista:evY': { name: 'NA FILA', email: ESP, area: 'GECAT', date: '2026-10-21T10:00:00.000Z', eventoKey: 'evY', removed: false } } },
    eventos: {
      evX: { nome: 'EPISÓDIO X', order: 1, publicado: true, cargaHoraria: '3', esperaAtiva: false, publicoDesc: 'Gerentes', percentualMinimo: 50 },
      evY: { nome: 'EPISÓDIO Y', order: 2, publicado: true, cargaHoraria: '3' }
    },
    turmas: {
      tX: { label: 'TURMA X', eventoKey: 'evX', order: 1, dias: ['2027-11-05', '2027-11-03'], horarioInicio: '09:30', horarioFim: '12:00', sala: 'Sala de Treinamento GETHO' },
      tY: { label: 'TURMA Y', eventoKey: 'evY', order: 2, dias: ['2027-12-01'] },
      tZ: { label: 'TURMA Z', eventoKey: 'evX', order: 3, dias: ['2026-11-04', '2026-11-02'] }   /* já realizada (dias passados) */
    },
    'turmas-interesse': {
      tX: { [chave(P1)]: { name: 'PRESENTE UM', email: P1, area: 'GECAT', status: 'inscrito', confirmedByAdmin: ADM, removed: false, date: '2026-10-20T10:00:00.000Z' },
        [chave(ESP)]: { name: 'NA FILA', email: ESP, area: 'GECAT', status: 'inscrito', confirmedByAdmin: ADM, removed: false, date: '2026-10-20T11:00:00.000Z' } },
      tY: { [chave(P1)]: { name: 'PRESENTE UM', email: P1, area: 'GECAT', status: 'interessado', removed: false, date: '2026-10-21T10:00:00.000Z' } },
      tZ: { [chave(APR)]: { name: 'APROVADA', email: APR, area: 'GEBEN', status: 'inscrito', confirmedByAdmin: ADM, removed: false, date: '2026-10-25T10:00:00.000Z' },
        [chave(REP)]: { name: 'REPROVADA', email: REP, area: 'GEBEN', status: 'inscrito', confirmedByAdmin: ADM, removed: false, date: '2026-10-25T11:00:00.000Z' } }
    },
    'turmas-interesse-log': { tX: { [chave(P1)]: { l1: { name: 'PRESENTE UM', email: P1, area: 'GECAT', action: 'registrado', date: '2026-10-20T10:00:00.000Z' } } } },
    'turmas-config': { tX: { finalizada: true }, tZ: { finalizada: true } },
    'turmas-checkin': { tX: { '2027-11-03': { [chave(P1)]: { name: 'PRESENTE UM', source: 'qr' } } }, tZ: { '2026-11-02': { [chave(APR)]: { name: 'APROVADA', source: 'qr' } } } },
    'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {},
    'turmas-sorteio': { tX: { s1: { ganhadores: [{ name: 'PRESENTE UM', email: P1 }], quando: '2026-10-22T10:00:00.000Z', sorteadoPorNome: 'ADMIN' } } },
    avaliacoes: {}, pedidos: {}, holocron: {}
  };
}

/* CSV do painel: separador ";", aspas duplas, BOM UTF-8 */
function lerCsv(texto) {
  const linhas = [], s = texto.replace(/^﻿/, '');
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (aspas) { if (c === '"' && s[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; continue; }
    if (c === '"') aspas = true;
    else if (c === ';') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); }
  const cab = linhas.shift() || [];
  return { cab, linhas: linhas.map((l) => Object.fromEntries(cab.map((h, i) => [h, l[i]]))) };
}

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  const anota = (linha, ok, detalhe) => { if (ok) console.log('  ok    ' + linha); else { falhas++; console.error('  FALHA ' + linha + (detalhe ? ' → ' + detalhe : '')); } };
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
    await page.addInitScript('window.__CFG = ' + JSON.stringify({ db: banco(), user: { email: ADM, emailVerified: true, uid: 'u-adm' }, delayDefault: 20 }) + ';');
    await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
    await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await page.route('**fonts.gstatic.com**', (r) => r.abort());
    await page.goto(BASE + '/index.html#admin', { waitUntil: 'domcontentloaded' });
    await esperarSessaoAssentada(page);
    const baixar = async (clicar) => {
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), clicar()]);
      const arq = path.join(os.tmpdir(), 'exp-' + process.pid + '-' + Date.now() + '.csv');
      await dl.saveAs(arq);
      const t = fs.readFileSync(arq, 'utf8'); fs.unlinkSync(arq);
      return lerCsv(t);
    };
    const comecaComColunas = (cab) => JSON.stringify(cab.slice(0, 5)) === JSON.stringify(COLS);
    const valoresX = (l) => l['Data da turma'] === '03/11/2027, 05/11/2027' && l['Horário'] === '09:30–12:00' && l['Sala'] === 'Sala de Treinamento GETHO' && l['Público'] === 'Gerentes';

    await page.waitForSelector('.admin-tab-btn', { timeout: 15000 });
    await page.evaluate(() => { const b = Array.from(document.querySelectorAll('.admin-tab-btn')).find((x) => /Eventos/i.test(x.textContent)); if (b) b.click(); });
    await page.waitForSelector('#turma-card-tX', { state: 'attached', timeout: 15000 });

    /* 5. cabeçalho */
    const hdr = await page.$eval('#turma-card-tX .turma-admin-title', (e) => e.textContent.replace(/\s+/g, ' '));
    anota('5. o cabeçalho da turma mostra horário e público', /9h30/.test(hdr) && /12h/.test(hdr) && /Gerentes/.test(hdr), hdr);
    const hdrY = await page.$eval('#turma-card-tY .turma-admin-title', (e) => e.textContent.replace(/\s+/g, ' '));
    anota('5. evento sem "Quem participa": o cabeçalho mostra "Empregados"', /Empregados/.test(hdrY), hdrY);

    /* 1. Estado atual */
    const estado = await baixar(() => page.evaluate(() => Array.from(document.querySelectorAll('button')).find((b) => /Estado atual/.test(b.textContent)).click()));
    const lx = estado.linhas.find((l) => l.Turma === 'TURMA X' && l.Nome === 'PRESENTE UM') || {}, ly = estado.linhas.find((l) => l.Turma === 'TURMA Y') || {};
    anota('1. Estado atual: Data da turma, Horário, Sala e Público logo depois de "Turma"', comecaComColunas(estado.cab) && estado.cab.includes('Frequência'), estado.cab.join(' | '));
    anota('1. Estado atual: os valores da turma', valoresX(lx), JSON.stringify(lx));
    anota('1. Estado atual: frequência "1 de 2 (50%)", nunca "1/2"', lx['Frequência'] === '1 de 2 (50%)', lx['Frequência']);
    anota('1. Estado atual: evento sem "Quem participa" sai como "Empregados"; turma sem sala, sala vazia', ly['Público'] === 'Empregados' && ly['Sala'] === '' && ly['Horário'] === '09:00–13:00', JSON.stringify(ly));
    const za = estado.linhas.find((l) => l.Turma === 'TURMA Z' && l.Nome === 'APROVADA') || {}, zr = estado.linhas.find((l) => l.Turma === 'TURMA Z' && l.Nome === 'REPROVADA') || {};
    anota('11. Estado atual: colunas "Frequência mínima" e "Resultado" no fim', JSON.stringify(estado.cab.slice(-3)) === JSON.stringify(['Frequência', 'Frequência mínima', 'Resultado']), estado.cab.join(' | '));
    anota('11. turma realizada, mínimo do evento 50%: 1 de 2 = Aprovado, 0 de 2 = Reprovado',
      za['Frequência'] === '1 de 2 (50%)' && za['Frequência mínima'] === '50%' && za.Resultado === 'Aprovado' && zr['Frequência'] === '0 de 2 (0%)' && zr.Resultado === 'Reprovado', JSON.stringify([za, zr]));
    anota('11. turma futura e quem não é inscrito: Resultado em branco; evento sem mínimo = 75%',
      lx.Resultado === '' && ly.Resultado === '' && ly['Frequência mínima'] === '75%', JSON.stringify([lx.Resultado, ly.Resultado, ly['Frequência mínima']]));

    /* 7. Turmas e parâmetros (Excel, sem pessoas) */
    {
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#exportTurmasParametrosBtn')]);
      const arq = path.join(os.tmpdir(), 'param-' + process.pid + '-' + Date.now() + '.xlsx');
      await dl.saveAs(arq);
      const wb = XLSX.read(fs.readFileSync(arq), { type: 'buffer' }); fs.unlinkSync(arq);
      const tur = XLSX.utils.sheet_to_json(wb.Sheets.Turmas || {}, { defval: '' }), evs = XLSX.utils.sheet_to_json(wb.Sheets.Eventos || {}, { defval: '' });
      const x = tur.find((l) => l.Turma === 'TURMA X') || {};
      anota('7. "Turmas e parâmetros": abas Turmas e Eventos, uma linha por turma e por evento', JSON.stringify(wb.SheetNames) === JSON.stringify(['Turmas', 'Eventos']) && tur.length === 3 && evs.length === 2, wb.SheetNames.join(',') + ' ' + tur.length + '/' + evs.length);
      anota('7. a linha da turma traz os parâmetros dela e do evento',
        x.Evento === 'EPISÓDIO X' && x['Data da turma'] === '03/11/2027, 05/11/2027' && x['Horário'] === '09:30–12:00' && x.Sala === 'Sala de Treinamento GETHO' &&
        x['Situação'] === 'Inscrições encerradas' && x.Vagas === 'Sem limite' && x['Ocupadas (interesse + inscrição)'] === 2 && x['Inscritas confirmadas'] === 2 &&
        x['Quem participa'] === 'Gerentes' && x['Exige CMFlex'] === 'Sim' && x['Público da turma'] === 'Só gerentes' /* vem do "Quem participa" do evento */, JSON.stringify(x));
      const evYlinha = evs.find((l) => l.Evento === 'EPISÓDIO Y') || {}, evXlinha = evs.find((l) => l.Evento === 'EPISÓDIO X') || {};
      anota('9. evento sem o campo de lista de espera: "Aceita lista de espera = Sim" (como no site); desligado: "Não"',
        evYlinha['Aceita lista de espera'] === 'Sim' && evXlinha['Aceita lista de espera'] === 'Não', JSON.stringify([evYlinha['Aceita lista de espera'], evXlinha['Aceita lista de espera']]));
      const todasCelulas = JSON.stringify(tur) + JSON.stringify(evs);
      anota('7. sem pessoas: nenhum e-mail nem nome no arquivo', !/@/.test(todasCelulas) && !/PRESENTE UM/.test(todasCelulas));
    }

    /* 2. ↓ CSV da turma */
    if (!(await page.isVisible('#turma-card-tX .taa-more-btn'))) await page.click('[data-ev-key="evX"] .ev-toggle-icon');
    await page.waitForSelector('#turma-card-tX .taa-more-btn', { timeout: 10000 });
    await page.click('#turma-card-tX .taa-more-btn');
    const turma = await baixar(() => page.evaluate(() => Array.from(document.querySelectorAll('#turma-card-tX .taa-dropdown button')).find((b) => /CSV/.test(b.textContent)).click()));
    const tl = turma.linhas.find((l) => l.Nome === 'PRESENTE UM') || {};
    anota('2. "↓ CSV" da turma: as colunas da turma e a frequência "1 de 2 (50%)"', comecaComColunas(turma.cab) && valoresX(tl) && tl['Frequência'] === '1 de 2 (50%)', turma.cab.join(' | ') + ' / ' + JSON.stringify(tl));
    anota('8. o critério é a frequência mínima do evento (50%): "Atingiu critério (50%)" = Sim com 1 de 2',
      turma.cab.includes('Atingiu critério (50%)') && tl['Atingiu critério (50%)'] === 'Sim', turma.cab.join(' | ') + ' / ' + JSON.stringify(tl));

    /* 3. Histórico */
    const hist = await baixar(() => page.evaluate(() => Array.from(document.querySelectorAll('button')).find((b) => /Histórico/.test(b.textContent)).click()));
    const hl = hist.linhas.find((l) => l.Turma === 'TURMA X') || {};
    anota('3. Histórico: as colunas da turma em cada linha', comecaComColunas(hist.cab) && valoresX(hl) && hl['Ação'] === 'Interesse registrado', hist.cab.join(' | ') + ' / ' + JSON.stringify(hl));

    /* 4. Sorteios */
    await page.evaluate(() => Array.from(document.querySelectorAll('.admin-tab-btn')).find((x) => x.textContent.trim() === 'Sorteios').click());
    await page.waitForSelector('.sorteios-export', { timeout: 15000 });
    const sort = await baixar(() => page.click('.sorteios-export'));
    const sl = sort.linhas[0] || {};
    anota('4. Sorteios: as colunas da turma sorteada', JSON.stringify(sort.cab.slice(0, 7)) === JSON.stringify(['Quando', 'Evento', 'Turma', 'Data da turma', 'Horário', 'Sala', 'Público']) && valoresX(sl) && sl['Nome sorteado'] === 'PRESENTE UM',
      sort.cab.join(' | ') + ' / ' + JSON.stringify(sl));

    /* 10. Tirar da fila para uma turma como Inscrita tira a outra inscrição (como o Confirmar) */
    await page.evaluate(() => Array.from(document.querySelectorAll('.admin-tab-btn')).find((x) => /Eventos/i.test(x.textContent)).click());
    await esperarCondicao(page, (e) => Array.from(document.querySelectorAll('tr')).some((tr) => tr.textContent.indexOf(e) !== -1 && /Tirar da lista/.test(tr.textContent)), ESP, { limite: 15000, descricao: 'a linha da fila' });
    await page.evaluate((e) => { const tr = Array.from(document.querySelectorAll('tr')).find((x) => x.textContent.indexOf(e) !== -1 && /Tirar da lista/.test(x.textContent));
      Array.from(tr.querySelectorAll('button')).find((b) => /Tirar da lista/.test(b.textContent)).click(); }, ESP);
    await esperarCondicao(page, () => !!document.querySelector('.modal-box .mov-destino'), null, { limite: 8000, descricao: 'a caixa "Tirar da lista"' });
    await page.evaluate((t) => { const box = document.querySelector('.modal-box .mov-destino').closest('.modal-box');
      const m = box.querySelector('select.admin-motivo-select:not(.mov-turma-select)'); m.value = 'movida_turma'; m.dispatchEvent(new Event('change'));
      const s = box.querySelector('.mov-turma-select'); s.value = t; s.dispatchEvent(new Event('change', { bubbles: true }));
      const r = box.querySelector('input[name="movSituacao"][value="inscrito"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
      box.querySelector('.admin-modal-confirm-btn').click(); }, 'tY');
    const confirmar = async (re) => {
      await page.waitForFunction((src) => Array.from(document.querySelectorAll('.modal-box')).some((b) => new RegExp(src).test(b.textContent) && b.querySelector('.admin-modal-confirm-btn')), re.source, { timeout: 10000 });
      const t = await page.evaluate((src) => { const b = Array.from(document.querySelectorAll('.modal-box')).filter((x) => new RegExp(src).test(x.textContent) && x.querySelector('.admin-modal-confirm-btn')).pop(); const txt = b.textContent; b.querySelector('.admin-modal-confirm-btn').click(); return txt; }, re.source);
      return t;
    };
    const aviso = await confirmar(/já é inscrita em outra turma/);
    await page.waitForFunction((k) => (window.__ESCRITAS || []).some((e) => e.path === 'turmas-interesse/tY/' + k), chave(ESP), { timeout: 10000 });
    const tirou = await page.evaluate((k) => (window.__ESCRITAS || []).some((e) => e.path === 'turmas-interesse/tX/' + k + '/removed' && e.valor === true), chave(ESP));
    anota('10. "Tirar da lista" → turma avisa e tira a inscrição na outra turma (TURMA X), como o Confirmar', /TURMA X/.test(aviso) && tirou, aviso);
    anota('6. sem erro de JavaScript', !erros.length, erros[0]);
    await ctx.close();
  } catch (e) {
    falhas++;
    console.error('  FALHA inesperada: ' + e.message);
  } finally {
    await browser.close();
  }
  console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})();
