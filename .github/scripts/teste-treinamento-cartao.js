/* Treinamento — o cartão fecha, mostra resumo, e abre sem perder progresso.
 *
 * POR QUE ESTE TESTE EXISTE
 * "precisa rever a forma como aparecem os treinamentos... do jeito que
 * está, um está contido numa caixa... mas o segundo está tão expandido.
 * Está muito estranho." — relatado no uso real. O Treinamento Jedi era um
 * banner grande, sempre aberto; virou um cartão fechado (.convite-card),
 * com um resumo de status que não exige abrir para ler.
 *
 * O frame do cartão nasceu igual ao do convite da Construção da Aposta.
 * A Aposta saiu do site em 19/12/2026 (e as regras do cartão saíram do
 * bloco dela em pages.css): o teste agora confere o frame pelos valores
 * computados, e que nada da Aposta sobrou na tela.
 *
 * Roda com o Firebase falso, em desktop e iPhone.
 *
 * O QUE ELE EXIGE:
 *   1. o cartão do Treinamento mantém o frame visual (raio 14px, borda
 *      roxa translúcida, por CSS computado) e, no celular, a linha de cima
 *      empilha com o botão na largura toda; nada da Construção da Aposta
 *      aparece (ela saiu do site);
 *   2. o cartão do Treinamento nasce FECHADO, com o corpo (banner, quiz…)
 *      oculto, e o resumo diz "Ainda não iniciado";
 *   3. abrir com "Abrir treinamento →" mostra o quiz; responder atualiza
 *      o resumo sozinho ("N/20 afirmações respondidas") mesmo sem
 *      recolher para conferir;
 *   4. recolher com "← Recolher" NÃO apaga as respostas — reabrindo, elas
 *      continuam marcadas;
 *   5. nenhum erro de JavaScript.
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE  = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);

const ADM   = 'adm@previ.com.br';
const ALUNA = 'aluna@previ.com.br';

function banco() {
  const users = {};
  users[chave(ADM)]   = { name: 'ADMIN', email: ADM, area: 'INFOR' };
  users[chave(ALUNA)] = { name: 'ALUNA TESTE', email: ALUNA, area: 'GECAT' };
  const admins = {}; admins[chave(ADM)] = { email: ADM, name: 'ADMIN' };
  const interesse = { t1: {} };
  interesse.t1[chave(ALUNA)] = { name: 'ALUNA TESTE', email: ALUNA, status: 'inscrito', confirmedByAdmin: ADM };

  return {
    'fa-users': users, 'fa-admins': admins, 'fa-diretores': {}, 'fa-facilitadores': {},
    'fa-users-log': {}, 'fa-progress': {}, 'fa-progress-historico': {}, 'fa-reset-signal': {}, 'fa-espera': {},
    eventos: { ev1: { nome: 'FORÇA ÁGIL - TESTE', order: 1, publicado: true, cargaHoraria: '8' } },
    turmas: { t1: { label: 'TURMA 1', eventoKey: 'ev1', dias: ['2026-10-01'] } },
    'turmas-interesse': interesse,
    treinamentos: { tjedi: { nome: 'Treinamento Jedi', conteudoKey: 'jedi', eventos: { ev1: true }, order: 1 } },
    'treinamentos-conteudo': {},
    avaliacoes: {}, 'turmas-interesse-log': {}, 'turmas-config': {}, 'turmas-checkin': {},
    'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, 'turmas-sorteio': {},
    holocron: {}, pedidos: {},
  };
}

async function abrirTreinamento(browser, formato) {
  const ctx = await browser.newContext(formato.opts);
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify({
    db: banco(), user: { email: ALUNA, emailVerified: true, uid: 'u1' }, delayDefault: 20,
  }) + ';');
  await page.route('**/firebasejs/**', (r) =>
    r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) =>
    r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html#treinamento', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#treinoCardToggle', { timeout: 15000 });
  await page.waitForTimeout(500); /* o resumo do cartão chega por leitura assíncrona */
  return { ctx, page, erros };
}

const FORMATOS = [
  { nome: 'desktop', opts: { viewport: { width: 1280, height: 900 } } },
  { nome: 'celular', opts: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
];

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  const anota = (linha, ok, detalhe) => {
    if (ok) console.log('  ok    ' + linha);
    else { falhas++; console.error('  FALHA ' + linha + (detalhe ? ' → ' + detalhe : '')); }
  };

  for (const formato of FORMATOS) {
    console.log('\n===== ' + formato.nome.toUpperCase() + ' =====');
    const { ctx, page, erros } = await abrirTreinamento(browser, formato);

    try {
      /* ── 1: o frame visual do cartão continua o mesmo; nada da Aposta sobrou ── */
      const frame = await page.evaluate(() => {
        const card = document.getElementById('treinoCard');
        const cab = document.getElementById('treinoCardCab');
        const btn = document.getElementById('treinoCardToggle');
        const cs = card ? getComputedStyle(card) : {};
        return {
          raio: cs.borderTopLeftRadius || null,
          borda: cs.borderTopColor || null,
          cabDirecao: cab ? getComputedStyle(cab).flexDirection : null,
          botaoLargo: !!(btn && cab && btn.getBoundingClientRect().width >= cab.getBoundingClientRect().width - 2),
          sobraAposta: !!document.getElementById('apostaEntrada') || !!window.faAposta ||
            /Construção da Aposta/i.test(document.body.innerText),
        };
      });
      anota('o cartão do Treinamento mantém o raio de borda de 14px', frame.raio === '14px', frame.raio);
      anota('e a borda roxa translúcida do frame', frame.borda === 'rgba(138, 127, 255, 0.42)', frame.borda);
      if (formato.nome === 'celular') {
        anota('no celular, a linha de cima do cartão empilha e o botão ocupa a largura toda',
          frame.cabDirecao === 'column' && frame.botaoLargo, frame.cabDirecao + ' / botão largo: ' + frame.botaoLargo);
      } else {
        anota('no computador, a linha de cima do cartão fica lado a lado', frame.cabDirecao === 'row', frame.cabDirecao);
      }
      anota('nada da Construção da Aposta aparece no Treinamento (ela saiu do site)', !frame.sobraAposta);

      /* ── 2: nasce fechado, com resumo sem precisar abrir ── */
      const fechado = await page.evaluate(() => ({
        corpoOculto: document.getElementById('treinoCardCorpo').hidden,
        status: (document.getElementById('treinoCardStatus') || {}).textContent || '',
        botao: (document.getElementById('treinoCardToggle') || {}).textContent || '',
      }));
      anota('o cartão nasce com o corpo (banner, quiz…) oculto', fechado.corpoOculto);
      anota('o resumo diz que ainda não foi iniciado, sem precisar abrir', /ainda não iniciado/i.test(fechado.status), fechado.status);
      anota('o botão convida a abrir', /abrir treinamento/i.test(fechado.botao), fechado.botao);

      /* ── 3: abre, responde, o resumo acompanha sem precisar recolher ── */
      await page.click('#treinoCardToggle');
      await page.waitForSelector('#qList .q-item', { state: 'visible', timeout: 10000 });
      const primeiras3 = (await page.$$('.q-opt[data-v="2"]')).slice(0, 3);
      for (const b of primeiras3) { await b.click(); await page.waitForTimeout(80); }
      const meio = await page.evaluate(() => (document.getElementById('treinoCardStatus') || {}).textContent || '');
      anota('respondendo, o resumo do cartão atualiza sozinho (sem recolher para conferir)',
        /3\/20/.test(meio), meio);

      /* ── 4: recolher não apaga o que foi respondido ── */
      const marcadasAntes = await page.evaluate(() => document.querySelectorAll('.q-opt.sel').length);
      await page.click('#treinoCardToggle'); /* mesmo botão: agora recolhe */
      await page.waitForTimeout(300);
      const fechadoDeNovo = await page.evaluate(() => document.getElementById('treinoCardCorpo').hidden);
      anota('"← Recolher" (mesmo botão) fecha o corpo de novo', fechadoDeNovo);
      await page.click('#treinoCardToggle'); /* reabre */
      await page.waitForSelector('#qList .q-item', { state: 'visible', timeout: 10000 });
      const marcadasDepois = await page.evaluate(() => document.querySelectorAll('.q-opt.sel').length);
      anota('recolher e reabrir NÃO apaga o que já foi respondido',
        marcadasDepois === marcadasAntes && marcadasDepois === 3,
        'antes ' + marcadasAntes + ', depois ' + marcadasDepois);

      anota('nenhum erro de JavaScript', erros.length === 0, erros[0]);
    } catch (e) {
      falhas++;
      console.error('  FALHA inesperada (' + formato.nome + '): ' + e.message);
    }

    await ctx.close();
  }

  await browser.close();
  if (falhas) { console.error('\n' + falhas + ' falha(s).'); process.exit(1); }
  console.log('\nTudo certo: o cartão do Treinamento fecha, mostra resumo, e abre sem perder progresso.');
})();
