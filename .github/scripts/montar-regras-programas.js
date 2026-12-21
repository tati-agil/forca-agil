/* Regras do banco dos VÁRIOS PROGRAMAS (20/12/2026) — montadas aqui, nunca editadas à mão em database.rules.json.
 *
 * O programa "principal" continua nos nós de sempre (programa-config, programa-publico-alvo, fa-painel-convidados…),
 * escritos à mão. Os outros programas ficam em programas-dados/<id>/<peça> (forca-agil/programas.js), e as regras de
 * cada peça são COPIADAS das do nó de sempre — mesmo acesso, mesma validação —, com duas trocas:
 *   - "convidado do Painel" (fa-painel-convidados/<eu>) vira "convidado DESTE programa"
 *     (programas-dados/<id>/convidados/<eu>);
 *   - o detalhe de "não vai fazer" confere a marca irmã (nao-participa) dentro do próprio programa.
 * Toda gravação em programas-dados/<id> exige ainda que <id> não seja "principal" e que o programa exista no cadastro
 * (programas/<id>), que só o admin geral grava.
 *
 *   node .github/scripts/montar-regras-programas.js --gravar   (reescreve os nós programas e programas-dados)
 *   node .github/scripts/montar-regras-programas.js            (só confere; sai com erro se divergir)
 * Depois de --gravar: node .github/scripts/regras-compactas.js --gravar database.rules.min.json */
'use strict';
const fs = require('fs');
const path = require('path');
const ARQUIVO = path.join(__dirname, '..', '..', 'database.rules.json');

const LEGADO = {
  config: 'programa-config',
  auditoria: 'programa-config-auditoria',
  'publico-alvo': 'programa-publico-alvo',
  'nao-participa': 'programa-nao-participa',
  'nao-participa-detalhe': 'programa-nao-participa-detalhe',
  'fora-publico': 'programa-fora-publico',
  conflitos: 'programa-conflitos',
  convidados: 'fa-painel-convidados'
};
const ADMIN_GERAL = "(auth.token.email === 'tatianefdirene@previ.com.br' || auth.token.email === 'danielfrazao@previ.com.br' || root.child('fa-admins').child(auth.token.email.replace('@','_').replace('.','_')).exists())";
const PROGRAMA_VALIDO = "$programaId !== 'principal' && root.child('programas').child($programaId).exists()";

function trocar(v) {
  return v
    .split("root.child('fa-painel-convidados')").join("root.child('programas-dados').child($programaId).child('convidados')")
    .split("newData.parent().parent().child('programa-nao-participa-detalhe')").join("newData.parent().parent().child('nao-participa-detalhe')")
    .split("newData.parent().parent().child('programa-nao-participa')").join("newData.parent().parent().child('nao-participa')");
}
function copiar(o) {
  const r = {};
  Object.keys(o).forEach((k) => {
    const v = o[k];
    if (typeof v === 'string') r[k] = (k === '.write' ? '(' + trocar(v) + ') && ' + PROGRAMA_VALIDO : trocar(v));
    else if (v && typeof v === 'object') r[k] = copiar(v);
    else r[k] = v;
  });
  return r;
}

function montar(regras) {
  const dados = { $programaId: {} };
  const sobra = /'programa-|fa-painel-convidados/;
  Object.keys(LEGADO).forEach((peca) => {
    const base = regras[LEGADO[peca]];
    if (!base) throw new Error('nó ' + LEGADO[peca] + ' não está em database.rules.json');
    dados.$programaId[peca] = copiar(base);
  });
  /* os eventos de cada programa são lidos por qualquer conta @previ: a página Turmas confere se a turma é de um
     programa em que a pessoa está marcada como "não vai fazer" (só chaves de eventos, nada de pessoa) */
  if (sobra.test(JSON.stringify(dados))) throw new Error('sobrou referência a nó do programa principal nas regras copiadas');
  dados.$programaId.config.eventos = Object.assign({ '.read': "auth != null && auth.token.email.matches(/.*@previ\\.com\\.br/)" }, dados.$programaId.config.eventos);
  const cadastro = {
    '.read': "auth != null && auth.token.email.matches(/.*@previ\\.com\\.br/)",
    $programaId: {
      '.write': 'auth != null && ' + ADMIN_GERAL,
      '.validate': "$programaId.matches(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/) && newData.hasChildren(['nome', 'em', 'por'])",
      nome: { '.validate': 'newData.isString() && newData.val().length >= 1 && newData.val().length <= 120' },
      ordem: { '.validate': 'newData.isNumber() && newData.val() >= 0 && newData.val() <= 1000000 && newData.val() % 1 === 0' },
      em: { '.validate': 'newData.isNumber() && newData.val() <= now' },
      por: { '.validate': 'newData.isString() && newData.val().toLowerCase() === auth.token.email.toLowerCase()' },
      $outro: { '.validate': false }
    }
  };
  return { programas: cadastro, 'programas-dados': dados };
}

if (require.main === module) {
  let s = fs.readFileSync(ARQUIVO, 'utf8');
  for (const n of ['programas', 'programas-dados']) {
    if (s.indexOf('\n    "' + n + '": {') === -1) {
      const marca = '\n    "programa-publico-alvo": {';
      if (s.indexOf(marca) === -1) throw new Error('programa-publico-alvo não encontrado');
      s = s.replace(marca, '\n    "' + n + '": {},' + marca);
    }
  }
  const BLOCOS = montar(JSON.parse(s).rules);
  const regras = JSON.parse(s).rules;
  const divergentes = Object.keys(BLOCOS).filter((n) => JSON.stringify(regras[n]) !== JSON.stringify(BLOCOS[n]));
  if (process.argv.indexOf('--gravar') === -1) {
    console.log(divergentes.length ? 'DIVERGE de database.rules.json: ' + divergentes.join(', ') : 'os nós programas e programas-dados publicados são os montados');
    process.exit(divergentes.length ? 1 : 0);
  }
  const ind = (o) => JSON.stringify(o, null, 2).split('\n').map((l, k) => (k === 0 ? l : '    ' + l)).join('\n');
  Object.keys(BLOCOS).forEach((n) => {
    const ini = s.indexOf('\n    "' + n + '": {');
    const abre = s.indexOf('{', ini);
    let prof = 0, i = abre, emTexto = false;
    for (; i < s.length; i++) {
      const ch = s[i];
      if (emTexto) { if (ch === '\\') i++; else if (ch === '"') emTexto = false; continue; }
      if (ch === '"') emTexto = true; else if (ch === '{') prof++; else if (ch === '}' && --prof === 0) break;
    }
    s = s.slice(0, abre) + ind(BLOCOS[n]) + s.slice(i + 1);
  });
  JSON.parse(s);
  fs.writeFileSync(ARQUIVO, s);
  console.log('gravado: ' + s.length + ' bytes');
}
module.exports = { montar, LEGADO };
