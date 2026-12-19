/* Limpeza dos dados da Construção da Aposta no banco de produção.

   A Construção da Aposta saiu do site em 19/12/2026 (vive fora do
   repositório, como HTML independente). A dona do repositório confirmou
   que tudo o que existe em `apostas/` são dados de TESTE e autorizou
   apagar. As regras do banco já fecharam o nó (ninguém lê nem grava pelo
   site), então só a conta de serviço — que não passa pelas regras —
   consegue limpar.

   O que faz (workflow .github/workflows/apagar-apostas-teste.yml, só
   disparo manual):
     1. lê `apostas` e `turmas` inteiros (só leitura);
     2. mostra um RESUMO sem nomes nem e-mails (o repositório é público e
        o log da Action também): por turma, rótulo, nº de execuções, de
        grupos, de pessoas que entraram em grupo, e a primeira e a última
        data; e quais turmas têm a marcação `apostaHabilitada`;
     3. SÓ se APAGAR_CONFIRMACAO for exatamente "APAGAR APOSTAS DE TESTE":
        remove `turmas/<t>/apostaHabilitada` de cada turma marcada e depois
        o nó `apostas` inteiro, e relê para provar que ficou vazio.
   Sem a confirmação exata, para no passo 2 — nada é gravado.

   Nunca toca em outro nó: turmas, inscrições, equipe e todo o resto
   ficam como estão (de `turmas` só sai o campo `apostaHabilitada`). */

'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJETO = 'kyber-agil';
const CONFIRMACAO = 'APAGAR APOSTAS DE TESTE';
const confirmado = process.env.APAGAR_CONFIRMACAO === CONFIRMACAO;

function firebase(args) {
  return execFileSync('npx', ['--yes', 'firebase-tools@13'].concat(args, ['--project', PROJETO]),
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
}
function ler(caminho) {
  const arq = path.join(os.tmpdir(), 'leitura-' + caminho.replace(/\W+/g, '_') + '.json');
  firebase(['database:get', caminho, '--output', arq]);
  const txt = fs.readFileSync(arq, 'utf8').trim();
  fs.unlinkSync(arq);
  return txt && txt !== 'null' ? JSON.parse(txt) : null;
}
function datas(obj, acc) {
  if (!obj || typeof obj !== 'object') return acc;
  Object.keys(obj).forEach((k) => {
    const v = obj[k];
    if (typeof v === 'string' && /Em$/.test(k) && /^\d{4}-\d{2}-\d{2}T/.test(v)) acc.push(v);
    else if (v && typeof v === 'object') datas(v, acc);
  });
  return acc;
}

const apostas = ler('/apostas') || {};
const turmas = ler('/turmas') || {};

console.log('\n== Resumo de apostas/ (sem nomes nem e-mails) ==');
let tExec = 0, tGrupos = 0, tPessoas = 0;
const chavesTurma = Object.keys(apostas);
chavesTurma.forEach((tk) => {
  const execs = (apostas[tk] && apostas[tk].execucoes) || {};
  let nGrupos = 0;
  const pessoas = new Set();
  Object.keys(execs).forEach((ek) => {
    const grupos = (execs[ek] && execs[ek].grupos) || {};
    nGrupos += Object.keys(grupos).length;
    Object.keys(grupos).forEach((gk) => Object.keys((grupos[gk] && grupos[gk].membros) || {}).forEach((m) => pessoas.add(m)));
  });
  const ds = datas(apostas[tk], []).sort();
  const rotulo = (turmas[tk] && turmas[tk].label) || '(turma não existe mais)';
  console.log('- turma ' + tk + ' · "' + rotulo + '": ' + Object.keys(execs).length + ' execução(ões), ' + nGrupos +
    ' grupo(s), ' + pessoas.size + ' pessoa(s) em grupo' + (ds.length ? ' · de ' + ds[0].slice(0, 10) + ' a ' + ds[ds.length - 1].slice(0, 10) : ''));
  tExec += Object.keys(execs).length; tGrupos += nGrupos; tPessoas += pessoas.size;
});
console.log('Total: ' + chavesTurma.length + ' turma(s), ' + tExec + ' execução(ões), ' + tGrupos + ' grupo(s), ' + tPessoas + ' pessoa(s) em grupo (contadas por turma).');

const marcadas = Object.keys(turmas).filter((tk) => turmas[tk] && Object.prototype.hasOwnProperty.call(turmas[tk], 'apostaHabilitada'));
console.log('\n== Turmas com a marcação apostaHabilitada ==');
marcadas.forEach((tk) => console.log('- ' + tk + ' · "' + (turmas[tk].label || tk) + '": ' + turmas[tk].apostaHabilitada));
if (!marcadas.length) console.log('(nenhuma)');

if (!confirmado) {
  console.log('\nSó leitura: nada foi apagado. Para apagar, dispare de novo com a confirmação "' + CONFIRMACAO + '".');
  process.exit(0);
}

console.log('\n== Apagando (confirmação recebida) ==');
marcadas.forEach((tk) => {
  firebase(['database:remove', '/turmas/' + tk + '/apostaHabilitada', '--force']);
  console.log('- removida a marcação de ' + tk);
});
if (chavesTurma.length) {
  firebase(['database:remove', '/apostas', '--force']);
  console.log('- removido o nó apostas/');
}

const depois = ler('/apostas');
const turmasDepois = ler('/turmas') || {};
const sobrou = Object.keys(turmasDepois).filter((tk) => turmasDepois[tk] && Object.prototype.hasOwnProperty.call(turmasDepois[tk], 'apostaHabilitada'));
const turmasIguais = Object.keys(turmasDepois).length === Object.keys(turmas).length;
console.log('\n== Conferência ==');
console.log('apostas/ vazio: ' + (depois === null ? 'sim' : 'NÃO'));
console.log('marcações apostaHabilitada restantes: ' + sobrou.length);
console.log('quantidade de turmas igual à de antes: ' + (turmasIguais ? 'sim' : 'NÃO'));
if (depois !== null || sobrou.length || !turmasIguais) process.exit(1);
console.log('\nPronto: dados de teste da Construção da Aposta apagados.');
