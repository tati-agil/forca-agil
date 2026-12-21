/* ============================================================
   Força Ágil — PROGRAMAS (window.faProgramas)
   ============================================================
   O site passou a ter mais de um programa (decisão da dona, 20/12/2026). Cada programa tem a própria configuração
   (eventos, prazo, capacidade, margem…), base do público-alvo, "não vão fazer", fora do público, conflitos, convidados e
   auditoria. Um mesmo evento pode estar em vários programas. Valem para todos: pessoas, eventos, turmas, inscrições,
   presença e o calendário de dias sem expediente.

   ONDE FICAM OS DADOS — esta é a ÚNICA peça que sabe:
   - programa "principal" (o que existia antes): exatamente os nós de sempre (programa-config, programa-publico-alvo,
     fa-painel-convidados…). Nada foi copiado nem movido.
   - outros programas: programas-dados/<id>/<peça>.
   - cadastro dos programas (nome, ordem): programas/<id>. O "principal" pode ter um registro só para o nome.
   Regras do banco: .github/scripts/montar-regras-programas.js (o mesmo acesso dos nós de sempre, por programa).
   ============================================================ */
(function () {
  'use strict';
  var PRINCIPAL = 'principal';
  var NOME_PADRAO = 'Programa principal';
  var LEGADO = {
    config: 'programa-config',
    auditoria: 'programa-config-auditoria',
    'publico-alvo': 'programa-publico-alvo',
    'nao-participa': 'programa-nao-participa',
    'nao-participa-detalhe': 'programa-nao-participa-detalhe',
    'fora-publico': 'programa-fora-publico',
    conflitos: 'programa-conflitos',
    convidados: 'fa-painel-convidados'
  };
  var ID_VALIDO = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
  var CHAVE_ESCOLHA = 'fa-programa-escolhido';

  function caminho(pid, peca) {
    if (!LEGADO[peca]) throw new Error('faProgramas: peça desconhecida "' + peca + '"');
    if (!pid || pid === PRINCIPAL) return LEGADO[peca];
    if (!ID_VALIDO.test(pid)) throw new Error('faProgramas: id de programa inválido "' + pid + '"');
    return 'programas-dados/' + pid + '/' + peca;
  }

  /* Lista ordenada: o principal sempre existe (com o nome do registro, se houver); os demais vêm do cadastro. */
  function ordenar(cadastro) {
    cadastro = cadastro || {};
    var lista = [{ id: PRINCIPAL, nome: (cadastro[PRINCIPAL] && cadastro[PRINCIPAL].nome) || NOME_PADRAO, ordem: (cadastro[PRINCIPAL] && cadastro[PRINCIPAL].ordem) || 0 }];
    Object.keys(cadastro).forEach(function (id) {
      if (id === PRINCIPAL || !ID_VALIDO.test(id)) return;
      var p = cadastro[id] || {};
      lista.push({ id: id, nome: String(p.nome || id), ordem: typeof p.ordem === 'number' ? p.ordem : 999 });
    });
    return lista.sort(function (a, b) { return (a.ordem - b.ordem) || a.nome.localeCompare(b.nome, 'pt-BR'); });
  }
  function listar() {
    return firebase.database().ref('programas').once('value').then(function (s) { return ordenar(s.val()); });
  }

  /* Id novo a partir do nome: minúsculas, sem acento, hífens; nunca "principal"; único entre os existentes. */
  function idParaNome(nome, existentes) {
    var base = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'programa';
    if (base.length < 3) base = 'programa-' + base;
    if (base === PRINCIPAL) base = 'programa-' + base;
    var id = base, n = 2, ja = existentes || {};
    while (ja[id] || id === PRINCIPAL) { id = base + '-' + n; n++; }
    return id.replace(/-+$/, '');
  }

  /* Programa escolhido na tela (Painel e ADMIN › Painel do Programa): lembrado neste navegador. */
  function escolhido() { try { return localStorage.getItem(CHAVE_ESCOLHA) || PRINCIPAL; } catch (e) { return PRINCIPAL; } }
  function escolher(pid) { try { localStorage.setItem(CHAVE_ESCOLHA, pid || PRINCIPAL); } catch (e) { /* sem armazenamento: vale só nesta tela */ } }

  /* Programas cujo conjunto de eventos inclui o evento (configs = { <id>: { eventos: {…} } }). */
  function comEvento(configs, eventoKey) {
    return Object.keys(configs || {}).filter(function (pid) { var c = configs[pid] || {}; return !!(eventoKey && c.eventos && c.eventos[eventoKey]); });
  }

  /* Programas (ids) cujo conjunto de eventos inclui o evento. Lê só <config>/eventos/<evento> de cada programa, que
     qualquer conta @previ pode ler (as regras liberam essa chave para a página Turmas). Leitura que falha conta como
     "não inclui" — quem chama decide o que fazer com "não sei" (ver app.js e admin.js). */
  function programasDoEvento(eventoKey) {
    if (!eventoKey) return Promise.resolve([]);
    return listar().then(function (lista) {
      return Promise.all(lista.map(function (p) {
        return firebase.database().ref(caminho(p.id, 'config') + '/eventos/' + eventoKey).once('value')
          .then(function (s) { return s.val() === true ? p.id : null; }, function () { return null; });
      })).then(function (ids) { return ids.filter(Boolean); });
    });
  }
  /* Em quais desses programas a pessoa (chave do e-mail) está marcada como "não vai fazer". */
  function marcadoNaoVai(pids, chave) {
    return Promise.all((pids || []).map(function (pid) {
      return firebase.database().ref(caminho(pid, 'nao-participa') + '/' + chave).once('value')
        .then(function (s) { return s.val() === true ? pid : null; });
    })).then(function (ids) { return ids.filter(Boolean); });
  }

  var api = { PRINCIPAL: PRINCIPAL, NOME_PADRAO: NOME_PADRAO, PECAS: Object.keys(LEGADO), ID_VALIDO: ID_VALIDO,
    caminho: caminho, ordenar: ordenar, listar: listar, idParaNome: idParaNome, escolhido: escolhido, escolher: escolher, comEvento: comEvento,
    programasDoEvento: programasDoEvento, marcadoNaoVai: marcadoNaoVai };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.faProgramas = api;
})();
