/* VÁRIOS PROGRAMAS (20/12/2026) — Painel, ADMIN › Painel do Programa, página Turmas e ADMIN › Eventos, com o Firebase falso.
 *
 * POR QUE ESTE TESTE EXISTE
 * O site passou a ter mais de um programa, cada um com a própria configuração (eventos, prazo, capacidade), base oficial,
 * convidados, "não vão fazer" e auditoria. O programa principal continua nos nós de sempre (programa-config…); os outros
 * ficam em programas-dados/<id>/… (forca-agil/programas.js). Um evento pode estar em dois programas — ou em nenhum. O
 * calendário (dias sem expediente) é um só. Desktop e celular (375 px). Exige:
 *   P. Painel: o admin geral escolhe o programa (seletor só com mais de um) e os números mudam para a base do escolhido;
 *      a escolha é lembrada; o convidado de um programa só vê esse programa (sem seletor), e o convidado só do principal
 *      não vê o outro;
 *   A. ADMIN › Programas: a aba abre na lista (um cartão por programa, eventos fora de todos, dias sem expediente);
 *      "Abrir" leva à página do programa, só com o que é dele; criar e renomear; a configuração salva vai para
 *      programas-dados/<id> com a auditoria dele — o programa principal não é tocado;
 *   T. Turmas: "não vai fazer" barra só nas turmas de evento de um programa em que a pessoa está marcada; evento em nenhum
 *      programa não barra ninguém;
 *   E. ADMIN › Eventos: a etiqueta aparece só na turma de evento do programa da marca; inscrever retira a marca DAQUELE
 *      programa (com auditoria nele) e não mexe no outro;
 *   L. sem rolagem lateral e sem erro de JavaScript.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { esperarSessaoAssentada, esperarCondicao } = require('./esperas');

const BASE = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
const ADM = 'adm@previ.com.br', CONV_B = 'conv.lid@previ.com.br', CONV_P = 'conv.princ@previ.com.br';
/* marcadas como "não vai fazer": MARC_LID só no programa Liderança; MARC_PRI só no principal */
const MARC_LID = 'marc.lid@previ.com.br', MARC_PRI = 'marc.pri@previ.com.br';

function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function util(desloc) { const d = new Date(); d.setDate(d.getDate() + desloc); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return iso(d); }
const indicada = { motivo: 'licenca', em: 1764000000000, por: ADM };
const cfg = (eventos) => ({ prazo: util(60), eventos, antecedenciaDiasUteis: 3, limiteParalelo: { tecnicos: 2, gestores: 1 } });
const base = (n, pref) => { const pessoas = {}; for (let i = 0; i < n; i++) { const e = pref + i + '@previ.com.br'; pessoas[chave(e)] = { email: e, nome: (pref + ' ' + i).toUpperCase(), diretoria: 'DIRX', gerencia: 'GERX' }; } return { vigente: 1, versoes: { 1: { importadaEm: 1, importadaPor: ADM, total: n, origem: 'teste', pessoas } } }; };
const inter = (e) => ({ name: e.split('@')[0].toUpperCase(), email: e, area: 'GECAT', status: 'interessado', date: '2026-09-01T10:00:00.000Z', removed: false });

function banco() {
  const users = {};
  [ADM, CONV_B, CONV_P, MARC_LID, MARC_PRI].forEach((e) => { users[chave(e)] = { email: e, name: e.split('@')[0].toUpperCase(), area: 'GECAT' }; });
  const F = util(20);
  return {
    'fa-users': users, 'fa-admins': { [chave(ADM)]: { email: ADM, name: 'ADM' } }, 'fa-diretores': {}, 'fa-facilitadores': {}, 'fa-gerentes': {},
    'fa-users-log': {}, 'fa-progress': {}, 'fa-progress-historico': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    'fa-painel-convidados': { [chave(CONV_P)]: { email: CONV_P, name: 'CONV PRINC', addedAt: '2026-11-01T00:00:00.000Z', addedBy: ADM } },
    eventos: { evA: { nome: 'EPISÓDIO A', order: 1, publicado: true, vagasPorTurma: 20 }, evB: { nome: 'LIDERANÇA B', order: 2, publicado: true, vagasPorTurma: 20 }, evC: { nome: 'AVULSO C', order: 3, publicado: true, vagasPorTurma: 20 } },
    turmas: {
      tA: { label: 'Turma A', eventoKey: 'evA', order: 1, dias: [F], horarioInicio: '09:00', horarioFim: '12:00' },
      tB: { label: 'Turma B', eventoKey: 'evB', order: 2, dias: [F], horarioInicio: '14:00', horarioFim: '17:00' },
      tC: { label: 'Turma C', eventoKey: 'evC', order: 3, dias: [util(25)], horarioInicio: '09:00', horarioFim: '12:00' } },
    'turmas-config': {}, 'turmas-checkin': {}, 'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, 'turmas-sorteio': {}, 'turmas-interesse-log': {},
    'turmas-interesse': { tA: { [chave(MARC_LID)]: inter(MARC_LID) }, tB: { [chave(MARC_LID)]: inter(MARC_LID), [chave(MARC_PRI)]: inter(MARC_PRI) } },
    avaliacoes: {}, pedidos: {}, holocron: {}, 'publicos-config': { ativo: true },
    /* principal: evento A, base de 10; Liderança: evento B, base de 3; evento C em nenhum programa */
    'programa-config': cfg({ evA: true }), 'programa-config-auditoria': {}, 'programa-calendario': {},
    'programa-publico-alvo': base(10, 'pa'),
    'programa-nao-participa': { [chave(MARC_PRI)]: true }, 'programa-nao-participa-detalhe': { [chave(MARC_PRI)]: indicada },
    programas: { lideranca: { nome: 'Liderança', ordem: 1, em: 1, por: ADM } },
    'programas-dados': { lideranca: {
      config: cfg({ evB: true }), auditoria: {}, 'publico-alvo': base(3, 'lb'),
      convidados: { [chave(CONV_B)]: { email: CONV_B, name: 'CONV LID', addedAt: '2026-11-01T00:00:00.000Z', addedBy: ADM } },
      'nao-participa': { [chave(MARC_LID)]: true }, 'nao-participa-detalhe': { [chave(MARC_LID)]: indicada } } }
  };
}

let oks = 0, falhas = 0;
const ok = (n, c, d) => { if (c) { oks++; console.log('  ok    ' + n); } else { falhas++; console.error('  FALHA ' + n + (d !== undefined ? ' — ' + JSON.stringify(d) : '')); } };
const foto = async (page, nome) => { if (process.env.FA_FOTOS) await page.screenshot({ path: path.join(process.env.FA_FOTOS, nome + '.png'), fullPage: true }); };
const semRolagem = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const lerNo = (page, no) => page.evaluate((n) => firebase.database().ref(n).once('value').then((s) => s.val()), no);
const escritas = (page, prefixo) => page.evaluate((p) => (window.__ESCRITAS || []).filter((e) => e.path.indexOf(p) === 0).map((e) => e.path), prefixo);
const user = (e) => ({ email: e, emailVerified: true, uid: 'u' + chave(e) });

async function abrir(browser, ctxOpts, email, hash, extra) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify(Object.assign({ db: banco(), user: user(email), delayDefault: 15 }, extra || {})) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html' + hash, { waitUntil: 'domcontentloaded' });
  return { ctx, page, erros };
}
const publico = (page) => page.$eval('[data-pnl="publico"]', (e) => e.textContent.trim());
const esperarPublico = (page, n, desc) => esperarCondicao(page, (v) => { const e = document.querySelector('[data-pnl="publico"]'); return !!e && e.textContent.trim() === v; }, String(n), { limite: 15000, descricao: desc });

async function rodada(browser, rotulo, ctxOpts) {
  console.log('\n== ' + rotulo + ' ==');
  const pref = rotulo.slice(0, 3);

  /* P: Painel do admin geral */
  let x = await abrir(browser, ctxOpts, ADM, '#painel');
  await x.page.waitForSelector('[data-pnl="bloco-cobertura"]', { timeout: 15000 });
  const opcoes = await x.page.$$eval('select[data-pnl="programa"] option', (l) => l.map((o) => [o.value, o.textContent]));
  ok('P1 admin: seletor com os dois programas, o principal primeiro', JSON.stringify(opcoes) === JSON.stringify([['principal', 'Programa principal'], ['lideranca', 'Liderança']]), opcoes);
  ok('P2 abre no programa principal (base de 10), com o título de sempre', (await publico(x.page)) === '10' && (await x.page.$eval('#page-painel h1', (h) => h.textContent)) === 'Programa Força Ágil');
  await x.page.selectOption('select[data-pnl="programa"]', 'lideranca');
  await esperarPublico(x.page, 3, 'a base da Liderança').catch(() => {});
  ok('P3 trocar para Liderança: os números passam a ser da base dela (3) e o título é o nome dela', (await publico(x.page)) === '3' && (await x.page.$eval('#page-painel h1', (h) => h.textContent)) === 'Liderança');
  await foto(x.page, pref + '-painel-lideranca');
  ok('P4 a escolha fica lembrada neste navegador', (await x.page.evaluate(() => localStorage.getItem('fa-programa-escolhido'))) === 'lideranca');
  await x.page.reload({ waitUntil: 'domcontentloaded' });
  await esperarPublico(x.page, 3, 'a Liderança depois de recarregar').catch(() => {});
  ok('P5 recarregar a página: continua na Liderança', (await publico(x.page)) === '3' && (await x.page.$eval('select[data-pnl="programa"]', (s) => s.value)) === 'lideranca');
  ok('L1 Painel sem rolagem lateral', await semRolagem(x.page));
  ok('L2 Painel sem erro de JavaScript', !x.erros.length, x.erros);
  await x.ctx.close();

  /* P: convidados */
  x = await abrir(browser, ctxOpts, CONV_B, '#painel');
  await x.page.waitForSelector('[data-pnl="bloco-cobertura"]', { timeout: 15000 });
  const eyebrow = await x.page.$eval('#page-painel .eyebrow', (e) => e.textContent);
  ok('P6 convidado só da Liderança: vê a Liderança, sem seletor, com o nome do programa no alto', (await publico(x.page)) === '3' && !(await x.page.$('select[data-pnl="programa"]')) && /Liderança/.test(eyebrow), eyebrow);
  ok('P7 sem erro de JavaScript (convidado da Liderança)', !x.erros.length, x.erros);
  await x.ctx.close();
  x = await abrir(browser, ctxOpts, CONV_P, '#painel', { });
  await x.page.addInitScript(() => localStorage.setItem('fa-programa-escolhido', 'lideranca'));
  await x.page.waitForSelector('[data-pnl="bloco-cobertura"]', { timeout: 15000 });
  ok('P8 convidado só do principal: vê o principal e nunca a Liderança, sem seletor', (await publico(x.page)) === '10' && !(await x.page.$('select[data-pnl="programa"]')));
  await x.ctx.close();

  /* A: ADMIN › Programas — lista de programas (cartões) e página de cada programa (21/12/2026) */
  x = await abrir(browser, ctxOpts, ADM, '#admin');
  await x.page.waitForSelector('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]', { timeout: 15000 });
  ok('A0 a aba se chama "Programas"', /^\s*Programas\s*$/.test(await x.page.$eval('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]', (b) => b.textContent)));
  await x.page.click('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]');
  await x.page.waitForSelector('[data-programa="lideranca"]', { timeout: 10000 });
  const lista = () => x.page.evaluate(() => ({
    cartoes: Object.fromEntries([...document.querySelectorAll('.pnla-cartao[data-programa]')].map((c) => [c.getAttribute('data-programa'), c.textContent.replace(/\s+/g, ' ').trim()])),
    ordem: [...document.querySelectorAll('.pnla-cartao[data-programa]')].map((c) => c.getAttribute('data-programa')),
    fora: ((document.querySelector('[data-pnla="fora-de-todos"]') || {}).textContent || ''),
    calendario: !!document.getElementById('pnlaCalendario'), editaAqui: !!document.querySelector('#pnlaConvAdd, #pnlaSalvarCfg, #pnlaProgSel')
  }));
  let l = await lista();
  ok('A1 a aba abre na LISTA: um cartão por programa (principal primeiro), sem formulários de edição',
    JSON.stringify(l.ordem) === '["principal","lideranca"]' && !l.editaAqui, l);
  ok('A2 cada cartão resume o programa: eventos (com os nomes), pessoas na base, data-limite, convidados e "não vão fazer"',
    /1 evento: EPISÓDIO A/.test(l.cartoes.principal) && /10 pessoas na base/.test(l.cartoes.principal) && /data-limite/.test(l.cartoes.principal) && /1 convidado/.test(l.cartoes.principal) && /1 pessoa não vai fazer/.test(l.cartoes.principal) &&
    /1 evento: LIDERANÇA B/.test(l.cartoes.lideranca) && /3 pessoas na base/.test(l.cartoes.lideranca), l.cartoes);
  ok('A3 a lista avisa os eventos que não estão em nenhum programa, pelo nome', /1 evento não está em nenhum programa/.test(l.fora) && /AVULSO C/.test(l.fora) && !/EPISÓDIO A/.test(l.fora), l.fora);
  ok('A4 os dias sem expediente (comuns a todos) ficam na lista', l.calendario);
  await foto(x.page, pref + '-admin-lista');
  /* abrir um programa: tudo daquele programa, numa página só */
  await x.page.click('[data-abrir-programa="lideranca"]');
  await x.page.waitForSelector('#pnlaSalvarCfg', { timeout: 10000 });
  await esperarCondicao(x.page, () => ['pnlaConfig', 'pnlaBase', 'pnlaConvidados', 'pnlaNaoVao'].every((id) => { const e = document.getElementById(id); return e && !e.querySelector(':scope > .loading-msg'); }), null, { limite: 10000, descricao: 'página da Liderança' }).catch(() => {});
  const pag = await x.page.evaluate(() => ({
    titulo: document.getElementById('pnlaProgTitulo').textContent, voltar: !!document.getElementById('pnlaVoltarLista'),
    secoes: [...document.querySelectorAll('#adminPainelPrograma section h4')].map((h) => h.textContent.replace(/\s*\d+$/, '').trim()),
    eventos: [...document.querySelectorAll('#pnlaConfig [data-pnla-evento]')].filter((c) => c.checked).map((c) => c.getAttribute('data-pnla-evento')),
    conv: document.getElementById('pnlaConvidados').textContent, nao: document.getElementById('pnlaNaoVao').textContent, lista: !!document.getElementById('pnlaCartoes')
  }));
  ok('A5 "Abrir" leva à página do programa: Voltar, nome e as 4 seções dele, em ordem', /^Liderança/.test(pag.titulo) && pag.voltar && !pag.lista &&
    JSON.stringify(pag.secoes.slice(1)) === JSON.stringify(['1 · Eventos, meta e capacidade', '2 · Base oficial do público-alvo', '3 · Convidados do Painel', '4 · Não vão fazer']), pag);
  ok('A6 na página da Liderança, tudo é da Liderança: evento B, o convidado e a marcação dela (nada do principal)',
    JSON.stringify(pag.eventos) === '["evB"]' && /conv\.lid@/.test(pag.conv) && !/conv\.princ@/.test(pag.conv) && /marc_lid/.test(pag.nao) && !/marc_pri/.test(pag.nao), pag);
  await foto(x.page, pref + '-admin-programa');
  ok('A7 "Ver o Painel deste programa" leva ao Painel já com este programa escolhido', await x.page.evaluate(() => /#painel$/.test(document.getElementById('pnlaVerPainel').getAttribute('href'))) &&
    (await x.page.evaluate(() => localStorage.getItem('fa-programa-escolhido'))) === 'lideranca');
  await x.page.click('#pnlaVoltarLista');
  await x.page.waitForSelector('[data-programa="principal"]', { timeout: 10000 });
  ok('A8 "← Voltar aos programas" volta à lista', !(await x.page.$('#pnlaSalvarCfg')));
  /* criar programa: na lista; abre direto a página do novo */
  await x.page.fill('#pnlaProgNovo', 'Programa Novo 2027');
  await x.page.click('#pnlaProgCriar');
  await esperarCondicao(x.page, () => /Programa Novo 2027/.test((document.getElementById('pnlaProgTitulo') || {}).textContent || '') && !!document.getElementById('pnlaSalvarCfg'), null, { limite: 10000, descricao: 'página do programa novo' }).catch(() => {});
  const cad = await lerNo(x.page, 'programas/programa-novo-2027');
  ok('A9 criar programa grava o cadastro (nome, ordem, autoria) e abre a página dele', !!cad && cad.nome === 'Programa Novo 2027' && cad.por === ADM && cad.ordem === 2 &&
    /Programa Novo 2027/.test(await x.page.$eval('#pnlaProgTitulo', (h) => h.textContent)), cad);
  ok('A10 programa novo começa sem eventos marcados', !(await x.page.$$eval('#pnlaConfig [data-pnla-evento]', (l2) => l2.some((c) => c.checked))));
  /* programa em construção: salva só o que tem (sem data-limite, limites nem eventos) e diz o que ainda falta */
  await x.page.fill('#pnlaMargem', '5'); await x.page.click('#pnlaSalvarCfg');
  await esperarCondicao(x.page, () => /Configuração salva|Confira/.test((document.getElementById('pnlaCfgMsg') || {}).textContent || ''), null, { limite: 10000, descricao: 'configuração parcial salva' }).catch(() => {});
  const cParcial = await lerNo(x.page, 'programas-dados/programa-novo-2027/config'), msgParcial = await x.page.$eval('#pnlaCfgMsg', (p) => p.textContent);
  ok('A10b programa em construção: salva sem data-limite, limites e eventos, e avisa o que ainda falta', !!cParcial && cParcial.margem === 5 && !cParcial.prazo && !cParcial.eventos && !cParcial.limiteParalelo &&
    /Ainda falta preencher.*data-limite.*limites de turmas.*eventos/.test(msgParcial), { cParcial, msgParcial });
  await x.page.fill('#pnlaLimT', '11'); await x.page.click('#pnlaSalvarCfg');
  ok('A10c valor preenchido e inválido continua bloqueando (limite 11)', /Confira: os limites de turmas simultâneas/.test(await x.page.$eval('#pnlaCfgMsg', (p) => p.textContent)));
  await x.page.$eval('#pnlaCfgMsg', (p) => { p.textContent = ''; });
  await x.page.fill('#pnlaPrazo', util(90)); await x.page.fill('#pnlaLimT', '2'); await x.page.fill('#pnlaLimG', '1'); await x.page.fill('#pnlaAntecedencia', '3');
  await x.page.check('#pnlaConfig [data-pnla-evento="evA"]'); await x.page.check('#pnlaConfig [data-pnla-evento="evB"]');
  await x.page.click('#pnlaSalvarCfg');
  await esperarCondicao(x.page, () => /Configuração salva/.test((document.getElementById('pnlaCfgMsg') || {}).textContent || ''), null, { limite: 10000, descricao: 'configuração salva' }).catch(() => {});
  const cNovo = await lerNo(x.page, 'programas-dados/programa-novo-2027/config'), audNovo = await lerNo(x.page, 'programas-dados/programa-novo-2027/auditoria');
  ok('A11 a configuração vai para programas-dados/<id>/config (um evento pode estar em dois programas)', !!cNovo && cNovo.eventos.evA === true && cNovo.eventos.evB === true && cNovo.prazo === util(90), cNovo);
  ok('A12 a auditoria vai para a do programa novo', Object.values(audNovo || {}).some((a) => a.campo === 'eventos'), audNovo);
  ok('A13 o programa principal não foi tocado', !(await escritas(x.page, 'programa-config')).length && !(await escritas(x.page, 'programa-nao-participa')).length);
  /* renomear: na página do programa */
  await x.page.fill('#pnlaProgNome', 'Programa Novo 2028');
  await x.page.click('#pnlaProgRenomear');
  await esperarCondicao(x.page, () => /Programa Novo 2028/.test((document.getElementById('pnlaProgTitulo') || {}).textContent || ''), null, { limite: 10000, descricao: 'renomeado' }).catch(() => {});
  ok('A14 renomear grava o nome novo no cadastro, com histórico, e continua na página do programa', ((await lerNo(x.page, 'programas/programa-novo-2027')) || {}).nome === 'Programa Novo 2028' &&
    Object.values((await lerNo(x.page, 'programas-dados/programa-novo-2027/auditoria')) || {}).some((a) => a.campo === 'programa-nome' && a.depois === 'Programa Novo 2028'));
  await x.page.click('#pnlaVoltarLista');
  await x.page.waitForSelector('[data-programa="programa-novo-2027"]', { timeout: 10000 });
  await esperarCondicao(x.page, () => /2 eventos/.test(((document.querySelector('[data-programa="programa-novo-2027"]') || {}).textContent) || ''), null, { limite: 10000, descricao: 'cartão do novo' }).catch(() => {});
  l = await lista();
  ok('A15 de volta à lista, o cartão do programa novo mostra o nome e os 2 eventos; o C continua fora de todos', /Programa Novo 2028/.test(l.cartoes['programa-novo-2027']) && /2 eventos: EPISÓDIO A · LIDERANÇA B/.test(l.cartoes['programa-novo-2027']) && /AVULSO C/.test(l.fora), l);
  ok('L3 ADMIN sem rolagem lateral', await semRolagem(x.page));
  ok('L4 ADMIN sem erro de JavaScript', !x.erros.length, x.erros);
  await x.ctx.close();

  /* T: página Turmas */
  for (const caso of [
    { email: MARC_LID, turma: 'tB', barra: true, nome: 'marcada na Liderança, turma do evento B (Liderança)' },
    { email: MARC_LID, turma: 'tC', barra: false, nome: 'marcada na Liderança, turma do evento C (nenhum programa)' },
    { email: MARC_PRI, turma: 'tA', barra: true, nome: 'marcada no principal, turma do evento A (principal)' },
    { email: MARC_PRI, turma: 'tC', barra: false, nome: 'marcada no principal, turma do evento C (nenhum programa)' }]) {
    /* na página Turmas, sem interesse anterior (é quem clica em "Tenho interesse"): o interesse que o ADMIN usa mais abaixo
       faria a tela trocar a mensagem da GETHO pela situação que a pessoa já tinha */
    const dbT = banco(); dbT['turmas-interesse'] = {};
    x = await abrir(browser, ctxOpts, caso.email, '#turmas', { db: dbT });
    await esperarSessaoAssentada(x.page);
    await esperarCondicao(x.page, (t) => { const b = document.querySelector('.btn--interest[data-turma="' + t + '"]'); return !!b && !b.disabled; }, caso.turma, { limite: 15000, descricao: 'o Tenho interesse da ' + caso.turma });
    await x.page.evaluate((t) => document.querySelector('.btn--interest[data-turma="' + t + '"]').click(), caso.turma);
    if (caso.barra) await esperarCondicao(x.page, (t) => /GETHO/.test((document.getElementById('intent-msg-' + t) || {}).textContent || ''), caso.turma, { limite: 12000, descricao: 'a mensagem da GETHO' }).catch(() => {});
    else await esperarCondicao(x.page, (a) => (window.__ESCRITAS || []).some((e) => e.path === 'turmas-interesse/' + a.t + '/' + a.k), { t: caso.turma, k: chave(caso.email) }, { limite: 12000, descricao: 'o interesse gravado' }).catch(() => {});
    const gravou = (await escritas(x.page, 'turmas-interesse/' + caso.turma + '/' + chave(caso.email))).length > 0;
    const msg = await x.page.evaluate((t) => (document.getElementById('intent-msg-' + t) || {}).textContent || '', caso.turma);
    ok('T ' + caso.nome + ': ' + (caso.barra ? 'manda falar com a GETHO e não grava' : 'registra o interesse'), caso.barra ? (/GETHO/.test(msg) && !gravou) : gravou, [msg, gravou]);
    ok('T sem erro de JavaScript (' + caso.turma + ')', !x.erros.length, x.erros);
    await x.ctx.close();
  }

  /* E: ADMIN › Eventos — etiqueta e retirada por programa */
  x = await abrir(browser, ctxOpts, ADM, '#admin');
  await esperarSessaoAssentada(x.page);
  await esperarCondicao(x.page, () => Array.from(document.querySelectorAll('.admin-tab-btn')).some((b) => /Eventos/i.test(b.textContent)), null, { limite: 15000, descricao: 'aba Eventos' });
  await x.page.evaluate(() => Array.from(document.querySelectorAll('.admin-tab-btn')).find((b) => /Eventos/i.test(b.textContent)).click());
  await esperarCondicao(x.page, () => !!document.querySelector('#turma-card-tB td[data-nv-ekey]'), null, { limite: 15000, descricao: 'as linhas da Turma B' });
  await esperarCondicao(x.page, (k) => { const td = document.querySelector('#turma-card-tB td[data-nv-ekey="' + k + '"]'); return !!(td && td.querySelector('[data-nv-badge]')); }, chave(MARC_LID), { limite: 10000, descricao: 'a etiqueta na Turma B' }).catch(() => {});
  await esperarCondicao(x.page, () => { const e = document.querySelector('[data-ev-programas="evA"]'); return !!e && !e.hidden && !!e.textContent; }, null, { limite: 10000, descricao: 'etiqueta de programa no evento' }).catch(() => {});
  const selosEv = await x.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-ev-programas]')].map((e) => [e.getAttribute('data-ev-programas'), e.hidden ? '' : e.textContent])));
  ok('E0 ADMIN › Eventos: cada evento diz de que programa faz parte, ou "em nenhum programa"',
    selosEv.evA === 'programa: Programa principal' && selosEv.evB === 'programa: Liderança' && selosEv.evC === 'em nenhum programa', selosEv);
  const selo = await x.page.evaluate((a) => { const tem = (t, k) => { const td = document.querySelector('#turma-card-' + t + ' td[data-nv-ekey="' + k + '"]'); return td ? !!td.querySelector('[data-nv-badge]') : null; };
    return { lidB: tem('tB', a.lid), lidA: tem('tA', a.lid), priB: tem('tB', a.pri) }; }, { lid: chave(MARC_LID), pri: chave(MARC_PRI) });
  ok('E1 etiqueta só na turma de evento do programa da marca (Liderança na Turma B; não na Turma A; a marca do principal não aparece na Turma B)', selo.lidB === true && selo.lidA === false && selo.priB === false, selo);
  await x.page.evaluate((k) => document.querySelector('#turma-card-tB .cf-confirm-btn[data-ekey="' + k + '"]').click(), chave(MARC_LID));
  await esperarCondicao(x.page, () => Array.from(document.querySelectorAll('.modal-box')).some((b) => /não vai fazer/.test(b.textContent) && b.querySelector('.admin-modal-confirm-btn')), null, { limite: 12000, descricao: 'a caixa com o aviso' });
  const caixa = await x.page.evaluate(() => Array.from(document.querySelectorAll('.modal-box')).filter((b) => /não vai fazer/.test(b.textContent)).pop().textContent);
  ok('E2 a caixa de confirmação avisa a marca e diz de qual programa', /\[Liderança\]/.test(caixa) && /Licença/.test(caixa), caixa.slice(0, 300));
  await x.page.evaluate(() => Array.from(document.querySelectorAll('.modal-box')).filter((b) => /não vai fazer/.test(b.textContent)).pop().querySelector('.admin-modal-confirm-btn').click());
  await esperarCondicao(x.page, (k) => (window.__ESCRITAS || []).some((e) => e.path === 'programas-dados/lideranca/nao-participa/' + k), chave(MARC_LID), { limite: 10000, descricao: 'a retirada na Liderança' }).catch(() => {});
  const aud = Object.values((await lerNo(x.page, 'programas-dados/lideranca/auditoria')) || {});
  ok('E3 inscrever retira a marca da Liderança e registra na auditoria dela', (await lerNo(x.page, 'programas-dados/lideranca/nao-participa/' + chave(MARC_LID))) === null &&
    (await lerNo(x.page, 'programas-dados/lideranca/nao-participa-detalhe/' + chave(MARC_LID))) === null && aud.some((a) => a.campo === 'nao-vai-fazer' && /retirada automática/.test(a.motivo)) &&
    (await lerNo(x.page, 'turmas-interesse/tB/' + chave(MARC_LID))).status === 'inscrito', aud);
  ok('E4 o programa principal não foi tocado (marca e auditoria)', !(await escritas(x.page, 'programa-nao-participa')).length && !(await escritas(x.page, 'programa-config-auditoria')).length && (await lerNo(x.page, 'programa-nao-participa/' + chave(MARC_PRI))) === true);
  ok('L5 ADMIN › Eventos sem erro de JavaScript', !x.erros.length, x.erros);
  await x.ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await rodada(browser, 'Desktop', { viewport: { width: 1366, height: 900 } });
  await rodada(browser, 'Celular (375 px)', Object.assign({}, devices['iPhone 12'], { viewport: { width: 375, height: 800 } }));
  await browser.close();
  console.log('\n' + oks + ' ok, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
