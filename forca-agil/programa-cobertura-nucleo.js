/* ============================================================
   Força Ágil — Painel do Programa: NÚCLEO PURO (cobertura, ocupação, capacidade, calendário e viabilidade)

   Sem Firebase, sem DOM, sem relógio: recebe os dados JÁ LIDOS (os mesmos nós do site) e a data de referência, e devolve
   UM resultado. A tela (painel-programa.js) só desenha esse resultado: nenhum número do painel é calculado em outro lugar.

   As regras de quem pode entrar numa turma NÃO são reescritas aqui: vêm das funções puras de turmas-util.js
   (foraDoPublicoAtual = cargo do evento e da turma, lista do evento e da turma, só diretores; conflitosDeParticipacao =
   participação anterior) e de publicos-nucleo.js, passadas em `U` e `P`.

   Regras do programa (aprovadas pela dona, nov/2026):
   - público = base oficial vigente, menos os facilitadores configurados; cada pessoa conta UMA vez;
   - situação (uma só): realizou > inscrita > interessada > cadastrada sem engajamento > sem cadastro;
   - realizou = inscrição confirmada numa turma ENCERRADA de evento do programa com frequência ≥ mínimo do evento (o mesmo
     critério da Minha Área e dos certificados), mesmo que a inscrição tenha sido removida DEPOIS do primeiro encontro;
   - check-in por pessoa: dia sem NENHUM registro na turma não vira falta — mínimo garantido ≥ mínimo → realizou;
     máximo possível < mínimo → ausência confirmada; entre os dois → realização não verificável (nem realizada nem ausente);
   - ausência pertence à turma, pendência à pessoa: o histórico nunca some e não soma às pendências;
   - ocupação operacional da turma = registros ativos (interesse + inscrição, de dentro ou de fora da base, inclusive a
     segunda inscrição da mesma pessoa) — nunca libera vaga ocupada no sistema; pessoas únicas contam uma vez;
   - máximo com as turmas planejadas = emparelhamento máximo pessoa × vaga respeitando as regras de entrada;
   - calendário: dias úteis (sem sábado, domingo e dias indisponíveis cadastrados), antecedência mínima, limite de turmas
     simultâneas por público (mesmo dia, em qualquer horário: um período de oficina por dia), formato de turma nova configurado ou derivado da turma mais
     recente; o máximo de turmas que cabem é EXATO (programação dinâmica) quando o tamanho permite, senão "pelo menos".
   ============================================================ */
(function (raiz) {
  'use strict';

  /* ---------- utilitários (datas sempre 'AAAA-MM-DD' locais) ---------- */
  function emailKey(e) { return String(e || '').toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64); }
  function dataDe(iso) { var p = String(iso).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function isoDe(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function somaDias(iso, n) { var d = dataDe(iso); d.setDate(d.getDate() + n); return isoDe(d); }
  function minutos(h) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(h || '')); return m ? +m[1] * 60 + +m[2] : null; }
  function ehData(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  function ordenados(dias) { return (Array.isArray(dias) ? dias : Object.keys(dias || {}).map(function (k) { return dias[k]; })).filter(ehData).slice().sort(); }
  function registroAtivo(r) { return !!(r && !r.removed && r.status !== 'removido'); }
  function confirmada(r) { return !!(r && r.status === 'inscrito' && r.confirmedByAdmin); }
  function pct1(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
  function mediana(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; }
  var GRUPOS = ['tecnicos', 'gestores'];   /* públicos com turma própria: formato, calendário e turmas extras */
  var PUBLICOS = ['tecnicos', 'gestores', 'diretores', 'assessores'];   /* públicos da base (coluna nível da planilha) */
  /* nível da base oficial → público do painel ('' = não informado: usa a lista de Gerentes do site) */
  function publicoDoNivel(n) {
    var x = String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    if (/^tecnic/.test(x)) return 'tecnicos';
    if (/^(gerente|gestor)/.test(x)) return 'gestores';
    if (/^diretor/.test(x)) return 'diretores';
    if (/^assessor/.test(x)) return 'assessores';
    return '';
  }

  /* público de cargo de uma turma → grupo do programa ('tecnicos' | 'gestores' | null = aberta | 'conflito') */
  function grupoDoCargo(c) {
    if (!c) return null;
    if (c === 'conflito') return 'conflito';
    if (c === 'tecnicos') return 'tecnicos';
    if (/^gerentes/.test(c)) return 'gestores';
    return null;
  }

  /* ---------- 1. calendário útil ---------- */
  function diaUtil(iso, indisp) { var w = dataDe(iso).getDay(); return w !== 0 && w !== 6 && !indisp[iso]; }
  function proximoUtil(iso, indisp) { var x = somaDias(iso, 1); while (!diaUtil(x, indisp)) x = somaDias(x, 1); return x; }
  function diasUteis(de, ate, indisp) { var out = []; for (var x = de; x <= ate; x = somaDias(x, 1)) if (diaUtil(x, indisp)) out.push(x); return out; }

  /* Máximo de turmas de `n` encontros em dias úteis seguidos (janelas de n posições em `cap`), com cap[j] turmas novas
     possíveis no dia j. EXATO: programação dinâmica sobre as posições, guardando quantas turmas começaram em cada uma das
     n-1 posições anteriores. Devolve { total, inicios: [índices], exato }. Grande demais → guloso (início mais cedo
     primeiro), marcado exato:false ("pelo menos"). */
  function maximoDeJanelas(cap, n, lim) {
    var L = cap.length, S = L - n + 1;
    if (!(n >= 1) || !(lim >= 1) || S < 1) return { total: 0, inicios: [], exato: true };
    if (Math.pow(lim + 1, n - 1) * S > 400000) return gulosoJanelas(cap, n, lim);
    var memo = new Map();
    /* hist = quantas turmas começaram em cada uma das n-1 posições anteriores a `pos` (zeros antes do início).
       Ao escolher x turmas começando em `pos`, o dia `pos` fica com hist + x turmas (todas as que o cobrem); na última
       posição, os dias do fim (pos+1 .. L-1) também já estão decididos e são conferidos. */
    function cabe(pos, hx) {
      var s = 0; for (var k = 0; k < hx.length; k++) s += hx[k];
      if (s > cap[pos]) return false;
      if (pos === S - 1) for (var d = pos + 1; d < L; d++) { var t = 0; for (var k2 = d - pos; k2 < n; k2++) t += hx[k2]; if (t > cap[d]) return false; }
      return true;
    }
    function melhor(pos, hist) {
      if (pos >= S) return 0;
      var chave = pos + '|' + hist.join(',');
      var m = memo.get(chave); if (m) return m.v;
      var best = -Infinity, bx = 0;   /* nenhum x cabe = caminho impossível (nunca "0 turmas") */
      for (var x = 0; x <= lim; x++) {
        var hx = hist.concat([x]);
        if (!cabe(pos, hx)) break;   /* mais turmas no mesmo início só pioram */
        var v = x + melhor(pos + 1, hx.slice(1));
        if (v > best) { best = v; bx = x; }
      }
      memo.set(chave, { v: best, x: bx });
      return best;
    }
    var vazio = []; for (var i0 = 0; i0 < n - 1; i0++) vazio.push(0);
    var total = melhor(0, vazio), inicios = [], hist = vazio;
    for (var pos = 0; pos < S; pos++) {
      var mm = memo.get(pos + '|' + hist.join(',')), x = mm ? mm.x : 0;
      for (var i = 0; i < x; i++) inicios.push(pos);
      hist = hist.concat([x]).slice(1);
    }
    return { total: total, inicios: inicios, exato: true };
  }
  function gulosoJanelas(cap, n, lim) {
    var uso = cap.map(function () { return 0; }), inicios = [];
    for (var pos = 0; pos + n - 1 < cap.length; pos++) {
      for (var x = 0; x < lim; x++) {
        var ok = true; for (var d = pos; d < pos + n; d++) if (uso[d] + 1 > cap[d]) { ok = false; break; }
        if (!ok) break;
        for (var d2 = pos; d2 < pos + n; d2++) uso[d2]++;
        inicios.push(pos);
      }
    }
    return { total: inicios.length, inicios: inicios, exato: false };
  }

  /* ---------- 2. o cálculo ---------- */
  function calcular(E, U, P) {
    var hoje = E.hoje, cfgP = E.programa || {}, prazo = cfgP.prazo;
    var eventos = E.eventos || {}, turmasDb = E.turmas || {}, config = E.config || {}, interesse = E.interesse || {}, checkin = E.checkin || {};
    var users = E.users || {}, gerentes = E.gerentes || {}, diretores = E.diretores || {}, evPub = E.eventosPublico || {}, tPub = E.turmasPublico || {};
    var ativo = E.publicosAtivo === undefined ? false : E.publicosAtivo;
    var indisp = {}; Object.keys(E.calendario || {}).forEach(function (k) { if (ehData(k)) indisp[k] = (E.calendario[k] || {}).motivo || 'indisponível'; });
    var eventosPrograma = cfgP.eventos || {}, facil = cfgP.facilitadores || {};
    var pendencias = [];   /* configuração que falta (não é erro de dado) */
    var alertas = [];      /* qualidade e conflitos (não bloqueiam) */
    var inconsistencias = []; /* conferências que bloqueiam a apresentação dos números */
    if (!ehData(prazo)) pendencias.push('prazo');
    if (!Object.keys(eventosPrograma).some(function (k) { return eventosPrograma[k]; })) pendencias.push('eventos');
    var base = E.base && E.base.pessoas ? E.base.pessoas : null;
    if (!base || !Object.keys(base).length) pendencias.push('base');

    /* turmas do programa */
    var T = {};
    Object.keys(turmasDb).forEach(function (k) {
      var t = turmasDb[k] || {}; if (!eventosPrograma[t.eventoKey]) return;
      var ev = eventos[t.eventoKey] || {}, cfg = config[k] || {}, dias = ordenados(t.dias);
      if (!dias.length) { alertas.push({ tipo: 'turma-sem-datas', turma: t.label || k }); return; }
      var cargo = P.somarCargos(U.cargoDaTurma(t), U.cargoDoEvento(ev, ativo)), grupo = grupoDoCargo(cargo);  /* = cargoEfetivo de turmas-util.js */
      var pctMin = Number(ev.percentualMinimo); if (!(pctMin > 0)) pctMin = 75;  /* o mesmo padrão de aluno.js/admin.js */
      var ck = checkin[k] || {};
      var diasComRegistro = dias.filter(function (dd) { return ck[dd] && Object.keys(ck[dd]).length; });
      var x = {
        key: k, label: t.label || k, eventoKey: t.eventoKey, evento: ev.nome || '', publico: ev.publicoDesc || '', dias: dias, ini: minutos(t.horarioInicio), fim: minutos(t.horarioFim),
        horario: t.horarioInicio && t.horarioFim ? t.horarioInicio + '–' + t.horarioFim : '', vagas: U.vagasEfetivas(t, ev) || 0, pctMin: pctMin,
        cargo: cargo, grupo: grupo, cancelada: U.turmaCancelada(cfg), encerrada: !!cfg.encerrada && !U.turmaCancelada(cfg),
        primeiro: dias[0], ultimo: dias[dias.length - 1], conclusao: cfg.dataConclusao || dias[dias.length - 1],
        diasSemRegistro: dias.filter(function (dd) { return diasComRegistro.indexOf(dd) === -1; }),
        ocupacao: 0, registrosForaDaBase: 0, realizados: 0
      };
      x.terminaAtePrazo = ehData(prazo) && x.ultimo <= prazo;
      x.passadaAberta = !x.cancelada && !x.encerrada && x.ultimo < hoje;
      x.comecou = x.primeiro <= hoje;
      if (x.ini == null || x.fim == null || x.fim <= x.ini) { x.ini = null; x.fim = null; }
      var reg = interesse[k] || {};
      x.ocupacao = Object.keys(reg).filter(function (e) { return registroAtivo(reg[e]); }).length;
      x.inscritosAtivos = Object.keys(reg).filter(function (e) { return registroAtivo(reg[e]) && confirmada(reg[e]); }).length;
      /* 02/12/2026 (pedido da dona): na tabela Turmas do programa, quem ocupa a turma mas não é público do programa —
         facilitador configurado ou pessoa fora da base vigente. Não entra em Realizaram nem em Faltaram. */
      x.foraDoPublico = Object.keys(reg).filter(function (e) { return registroAtivo(reg[e]) && (facil[e] || !(base && base[e])); }).length;
      x.faltaram = 0; x.faltaramSairam = 0; x.naoVerificaveis = 0;   /* quem faltou e segue na turma × quem faltou e depois saiu dela (não está na Ocupação) */
      x.qualidade = !x.encerrada ? null : !Object.keys(reg).some(function (e) { return confirmada(reg[e]); }) ? null
        : diasComRegistro.length === 0 ? 'sem-registro' : diasComRegistro.length < dias.length ? 'parcial' : 'completo';
      T[k] = x;
    });
    var listaT = Object.keys(T).map(function (k) { return T[k]; }).sort(function (a, b) { return a.primeiro < b.primeiro ? -1 : a.primeiro > b.primeiro ? 1 : (a.label < b.label ? -1 : 1); });
    listaT.forEach(function (t) {
      if (t.passadaAberta) alertas.push({ tipo: 'turma-passada-aberta', turma: t.label });
      if (t.cargo === 'conflito') alertas.push({ tipo: 'turma-publico-conflito', turma: t.label });
      if (!t.cancelada && !t.encerrada && !t.vagas) alertas.push({ tipo: 'turma-sem-vagas', turma: t.label });
      if (!t.cancelada && !t.encerrada && t.vagas && t.ocupacao > t.vagas) alertas.push({ tipo: 'turma-acima-da-lotacao', turma: t.label, vagas: t.vagas, ocupacao: t.ocupacao });
      if (t.qualidade === 'sem-registro') alertas.push({ tipo: 'turma-sem-checkin', turma: t.label });
      if (t.qualidade === 'parcial') alertas.push({ tipo: 'turma-checkin-parcial', turma: t.label, dias: t.diasSemRegistro.slice() });
    });

    /* perfil de público de uma pessoa, do jeito que foraDoPublicoAtual espera (Outros públicos: não consultado — premissa) */
    function perfil(k, t) {
      var g = gerentes[k], d = !!diretores[k];
      return { ativo: ativo, gerente: !!g, gerenteNivel: P.nivelGerente(g), diretor: d, diretorCadastro: d, categorias: {},
        naListaEvento: !!(evPub[t.eventoKey] || {})[k], naListaTurma: !!(tPub[t.key] || {})[k] };
    }
    function podeEntrar(p, t) {
      var k = p.k;
      if (t.cargo === 'conflito') return false;
      /* diretor e assessor (nível da base): só turma sem público de cargo — nunca a de técnicos ou de gestores */
      if ((p.grupo === 'diretores' || p.grupo === 'assessores') && t.grupo) return false;
      var f = U.foraDoPublicoAtual(turmasDb[t.key], eventos[t.eventoKey], perfil(k, t));
      if (f.estado === 'incompativel') return false;
      var c = U.conflitosDeParticipacao({ eventos: eventos, turmas: turmasDb, interesses: interesse, config: config }, t.eventoKey, k, t.key);
      return !c.participacao.length;
    }

    /* ---------- pessoas ---------- */
    /* quem a administração indicou que não vai fazer (férias, licença…): não muda público, meta nem capacidade; só a segunda conta */
    var naoVai = E.naoParticipa || {};
    var excluidosFacil = 0, pessoas = [];
    Object.keys(base || {}).forEach(function (k) {
      var b = base[k] || {};
      if (facil[k]) { excluidosFacil++; return; }
      pessoas.push({ k: k, email: b.email || '', diretoria: b.diretoria || '—', gerencia: b.gerencia || '—', grupo: publicoDoNivel(b.nivel) || (gerentes[k] ? 'gestores' : 'tecnicos'),
        cadastro: !!users[k], realizou: null, realizacoes: [], ausencias: [], naoVerificavel: [], incerto: [], inscricoes: [], interesses: [], realizouComRemocao: false });
    });
    var N = pessoas.length;
    pessoas.forEach(function (p) {
      listaT.forEach(function (t) {
        var r = (interesse[t.key] || {})[p.k]; if (!r || t.cancelada) return;
        if (t.encerrada) {
          if (!confirmada(r)) return;
          if (!registroAtivo(r)) {   /* removida: só vale para o histórico se saiu DEPOIS do primeiro encontro */
            var quando = String(r.removedDate || '').slice(0, 10);
            if (!ehData(quando)) { p.incerto.push(t.key); return; }
            if (quando < t.primeiro) return;
          }
          var ck = checkin[t.key] || {};
          var pres = t.dias.filter(function (dd) { return ck[dd] && ck[dd][p.k]; }).length, sem = t.diasSemRegistro.filter(function (dd) { return !(ck[dd] && ck[dd][p.k]); }).length;
          var minimo = Math.round(pres / t.dias.length * 1000) / 10, maximo = Math.round((pres + sem) / t.dias.length * 1000) / 10;
          if (minimo >= t.pctMin) { t.realizados++; p.realizacoes.push(t.key); /* pessoas da base que realizaram NESTA turma (mesma regra do realizado) */ if (!p.realizou || t.conclusao < p.realizou.data) p.realizou = { turma: t.key, data: t.conclusao }; if (!registroAtivo(r)) p.realizouComRemocao = true; }
          else if (maximo < t.pctMin) { p.ausencias.push({ turma: t.key, tipo: pres === 0 ? 'nao-compareceu' : 'frequencia-insuficiente' }); if (registroAtivo(r)) t.faltaram++; else t.faltaramSairam++; }
          else { p.naoVerificavel.push(t.key); t.naoVerificaveis++; }
          return;
        }
        if (!registroAtivo(r)) return;
        if (confirmada(r)) p.inscricoes.push(t.key); else p.interesses.push(t.key);
      });
      p.situacao = p.realizou ? 'realizou' : p.inscricoes.length ? 'inscrita' : p.interesses.length ? 'interessada' : p.cadastro ? 'sem-engajamento' : 'sem-cadastro';
      p.naoVai = !!naoVai[p.k] && p.situacao !== 'realizou';
    });
    var porSit = { realizou: 0, inscrita: 0, interessada: 0, 'sem-engajamento': 0, 'sem-cadastro': 0 };
    pessoas.forEach(function (p) { porSit[p.situacao]++; });
    var pend = pessoas.filter(function (p) { return p.situacao !== 'realizou'; });
    var porGrupo = {}; PUBLICOS.forEach(function (g) { var a = pessoas.filter(function (p) { return p.grupo === g; }); porGrupo[g] = { total: a.length, realizou: a.filter(function (p) { return p.situacao === 'realizou'; }).length }; porGrupo[g].pendentes = porGrupo[g].total - porGrupo[g].realizou; });

    /* ---------- capacidade planejada (turmas válidas até o prazo) ---------- */
    var validas = listaT.filter(function (t) { return !t.cancelada && !t.encerrada && !t.passadaAberta && t.terminaAtePrazo && t.cargo !== 'conflito'; });
    var livres = {}; validas.forEach(function (t) { livres[t.key] = !t.comecou && t.vagas ? Math.max(0, t.vagas - t.ocupacao) : 0; });
    var vagasPresas = 0;
    function alcancavel(p, t) {   /* inscrita numa turma em andamento: ainda dá para chegar ao mínimo? */
      if (!t.comecou) return true;
      var ck = checkin[t.key] || {};
      var possiveis = t.dias.filter(function (dd) { return dd >= hoje || (ck[dd] && ck[dd][p.k]) || t.diasSemRegistro.indexOf(dd) !== -1; }).length;
      return Math.round(possiveis / t.dias.length * 1000) / 10 >= t.pctMin;
    }
    pend.forEach(function (p) {
      var proprias = validas.filter(function (t) { var r = (interesse[t.key] || {})[p.k]; return registroAtivo(r) && (confirmada(r) ? alcancavel(p, t) : !t.comecou); });
      if (proprias.length) {
        p.vaga = proprias[0].key; p.vagaConfirmada = confirmada((interesse[p.vaga] || {})[p.k]);
        vagasPresas += proprias.length - 1;
      }
    });
    /* emparelhamento máximo (caminhos aumentantes) para quem ainda não tem vaga, nas vagas livres das turmas que ainda
       não começaram, só onde as regras de entrada deixam */
    var semVaga = pend.filter(function (p) { return !p.vaga; });
    var abertas = validas.filter(function (t) { return livres[t.key] > 0; });
    var alocadoEm = {}; abertas.forEach(function (t) { alocadoEm[t.key] = []; });
    var adj = semVaga.map(function (p) { return abertas.filter(function (t) { return podeEntrar(p, t); }); });
    var donoDe = {};
    function tentar(i, visit) {
      var cands = adj[i];
      for (var j = 0; j < cands.length; j++) {
        var t = cands[j]; if (visit[t.key]) continue; visit[t.key] = true;
        if (alocadoEm[t.key].length < livres[t.key]) { alocadoEm[t.key].push(i); donoDe[i] = t.key; return true; }
        for (var q = 0; q < alocadoEm[t.key].length; q++) {
          var outro = alocadoEm[t.key][q];
          if (tentar(outro, visit)) { alocadoEm[t.key][q] = i; donoDe[i] = t.key; return true; }
        }
      }
      return false;
    }
    semVaga.forEach(function (p, i) { tentar(i, {}); });
    semVaga.forEach(function (p, i) { if (donoDe[i]) p.alocavel = donoDe[i]; });

    var cap = {};
    PUBLICOS.forEach(function (g) {
      var pg = pend.filter(function (p) { return p.grupo === g; });
      var comInscricao = pg.filter(function (p) { return p.vaga && p.vagaConfirmada; }).length;
      var comVaga = pg.filter(function (p) { return p.vaga; }).length;
      var alocaveis = pg.filter(function (p) { return !p.vaga && p.alocavel; }).length;
      var vl = validas.filter(function (t) { return t.grupo === g || t.grupo === null; });   /* diretores e assessores: só turmas sem público de cargo */
      cap[g] = { pendentes: pg.length, comInscricao: comInscricao, comVaga: comVaga, alocaveis: alocaveis, maximo: comVaga + alocaveis,
        deficitVagas: pg.length - comVaga - alocaveis, turmasPlanejadas: vl.length,
        vagasNominais: vl.reduce(function (s, t) { return s + t.vagas; }, 0), vagasLivres: vl.reduce(function (s, t) { return s + livres[t.key]; }, 0) };
    });
    var somaCap = function (campo) { return PUBLICOS.reduce(function (s, g) { return s + (cap[g][campo] || 0); }, 0); };
    var potencial = somaCap('comInscricao'), comVaga = somaCap('comVaga'), maxPlanejado = somaCap('maximo');
    var deficitVagas = somaCap('deficitVagas');
    var vagasLivresTotal = validas.reduce(function (s, t) { return s + livres[t.key]; }, 0);

    /* ---------- formato de turma nova e calendário ---------- */
    var lim = cfgP.limiteParalelo || {};
    var formatos = {};
    GRUPOS.forEach(function (g) {
      var f = (cfgP.formatos || {})[g];
      if (f && f.encontros > 0 && minutos(f.horarioInicio) != null && minutos(f.horarioFim) > minutos(f.horarioInicio) && f.vagas > 0) {
        formatos[g] = { encontros: Math.floor(f.encontros), ini: minutos(f.horarioInicio), fim: minutos(f.horarioFim), horario: f.horarioInicio + '–' + f.horarioFim, vagas: Math.floor(f.vagas), origem: 'configurado' };
        return;
      }
      var ref = listaT.filter(function (t) { return t.grupo === g && !t.cancelada && t.ini != null && t.vagas; }).sort(function (a, b) { return a.primeiro < b.primeiro ? 1 : -1; })[0];
      var vs = listaT.filter(function (t) { return t.grupo === g && !t.cancelada && t.vagas; }).map(function (t) { return t.vagas; });
      formatos[g] = ref ? { encontros: ref.dias.length, ini: ref.ini, fim: ref.fim, horario: ref.horario, vagas: mediana(vs), origem: 'derivado', ref: ref.label } : null;
    });
    var antecedencia = Math.max(0, Math.floor(Number(cfgP.antecedenciaDiasUteis) || 0));
    var primeiraData = hoje; for (var a = 0; a < antecedencia; a++) primeiraData = proximoUtil(primeiraData, indisp);
    if (antecedencia === 0) primeiraData = proximoUtil(hoje, indisp);
    var uteis = ehData(prazo) ? diasUteis(primeiraData, prazo, indisp) : [];
    /* compromissos: encontros das turmas não canceladas e não encerradas (as que terminam depois do prazo também ocupam) */
    var compromissos = [];
    listaT.forEach(function (t) {
      if (t.cancelada || t.encerrada) return;
      if (t.ini == null) alertas.push({ tipo: 'turma-sem-horario', turma: t.label });
      t.dias.forEach(function (dd) {
        if (!diaUtil(dd, indisp)) alertas.push({ tipo: 'encontro-em-dia-indisponivel', turma: t.label, dia: dd });
        compromissos.push({ dia: dd, ini: t.ini == null ? 0 : t.ini, fim: t.fim == null ? 1440 : t.fim, grupo: t.grupo, turma: t.label });
      });
    });
    function conta(g, dia, ini, fim) { return compromissos.filter(function (c) { return c.dia === dia && (c.grupo === g || c.grupo === null); }).length; }  /* um período de oficina por dia: mesmo dia = simultâneo, em qualquer horário */
    /* FACILITAÇÃO COMPARTILHADA (opcional, programa-config/facilitacao): os facilitadores são o recurso que limita — turma de
       técnicos usa `tecnicos`, de gestores `gestores`, sem público de cargo `aberta` (ex.: 1, 2, 2 de 2 disponíveis). No mesmo
       dia (um período de oficina por dia), a soma não passa de `disponiveis`. Substitui os limites por público (que tratavam técnicos e gestores
       como se não disputassem nada).
       SEM facilitação configurada vale a regra PADRÃO da oficina (decisão da dona, 16/11/2026): técnicos até o limite de
       turmas simultâneas de técnicos por dia; turma de gestores ou sem público de cargo (ex.: Despertar) ocupa o dia inteiro —
       nem outra de gestores nem de técnicos no mesmo dia. É a facilitação com disponíveis = limite de técnicos, técnicos 1,
       gestores e aberta = o dia todo. Sem limite de técnicos configurado, continua o modo antigo (sem encaixe). */
    var facCfg = cfgP.facilitacao && Math.floor(Number(cfgP.facilitacao.disponiveis)) > 0 ? cfgP.facilitacao : null, limT = Math.floor(Number(lim.tecnicos));
    var fac = facCfg || (limT > 0 ? { disponiveis: limT, tecnicos: 1, gestores: limT, aberta: limT, padrao: true } : null);
    var disp = fac ? Math.floor(Number(fac.disponiveis)) : 0, compart = disp > 0;
    var custoDe = function (grupo) { var v = Math.floor(Number(grupo === 'tecnicos' ? fac.tecnicos : grupo === 'gestores' ? fac.gestores : fac.aberta)); return v > 0 ? v : 1; };
    var reservas = [];
    function usados(dia, ini, fim) { return compromissos.concat(reservas).filter(function (c) { return c.dia === dia; }).reduce(function (s, c) { return s + custoDe(c.grupo); }, 0); }
    if (compart) { var vistosF = {}; compromissos.forEach(function (c) { var u = usados(c.dia, c.ini, c.fim); if (u > disp && !vistosF[c.dia]) { vistosF[c.dia] = 1; alertas.push({ tipo: 'facilitacao-excedida', dia: c.dia, usados: u, disponiveis: disp, padrao: !!fac.padrao }); } }); }
    if (!compart) GRUPOS.forEach(function (g) {
      var l = lim[g]; if (!(l > 0)) return; var vistos = {};
      compromissos.forEach(function (c) { if (c.grupo !== g && c.grupo !== null) return; var n = conta(g, c.dia, c.ini, c.fim); if (n > l && !vistos[c.dia]) { vistos[c.dia] = 1; alertas.push({ tipo: 'paralelismo-excedido', grupo: g, dia: c.dia, simultaneas: n, limite: l }); } });
    });
    var encaixe = {};
    if (!compart) GRUPOS.forEach(function (g) {
      var f = formatos[g], l = Math.floor(Number(lim[g]));
      if (!f || !(l > 0) || !uteis.length) { encaixe[g] = { cabem: f && l > 0 ? 0 : null, exato: true, novas: [], motivo: !f ? 'sem-formato' : !(l > 0) ? 'sem-limite' : 'sem-dias' }; return; }
      var capDia = uteis.map(function (dd) { return Math.max(0, l - conta(g, dd, f.ini, f.fim)); });
      var r = maximoDeJanelas(capDia, f.encontros, l);
      encaixe[g] = { cabem: r.total, exato: r.exato, novas: r.inicios.map(function (i) { return uteis.slice(i, i + f.encontros); }) };
    });
    /* MARGEM (dentro do público): quantas pessoas do público podem não realizar sem comprometer a meta. Meta = público −
       margem. Ela reduz o déficit que as turmas extras precisam cobrir — primeiro no público com o maior déficit (premissa
       dita na tela de Capacidade). */
    var margem = Math.min(N, Math.max(0, Math.floor(Number(cfgP.margem) || 0))), meta = N - margem, sobraMargem = margem;
    PUBLICOS.slice().sort(function (a, b) { return cap[b].deficitVagas - cap[a].deficitVagas; }).forEach(function (g) {
      var usa = Math.min(sobraMargem, cap[g].deficitVagas); cap[g].margemUsada = usa; cap[g].deficitMeta = cap[g].deficitVagas - usa; sobraMargem -= usa;
    });
    /* modo compartilhado: encaixa primeiro o público cuja turma usa mais facilitadores (gestores), reserva as turmas extras
       NECESSÁRIAS dele e só então encaixa o outro no que sobrou — "cabem" de técnicos já desconta as extras de gestores. */
    if (compart) GRUPOS.slice().sort(function (a, b) { return custoDe(b) - custoDe(a); }).forEach(function (g) {
      var f = formatos[g], k = custoDe(g);
      if (!f || !uteis.length || k > disp) { encaixe[g] = { cabem: f ? 0 : null, exato: true, novas: [], motivo: !f ? 'sem-formato' : !uteis.length ? 'sem-dias' : 'sem-facilitadores' }; return; }
      var capDia = uteis.map(function (dd) { return Math.max(0, Math.floor((disp - usados(dd, f.ini, f.fim)) / k)); });
      var r = maximoDeJanelas(capDia, f.encontros, Math.max(1, Math.floor(disp / k)));
      encaixe[g] = { cabem: r.total, exato: r.exato, novas: r.inicios.map(function (i) { return uteis.slice(i, i + f.encontros); }) };
      var nec = cap[g].deficitMeta > 0 && f.vagas ? Math.ceil(cap[g].deficitMeta / f.vagas) : 0;
      encaixe[g].novas.slice(0, Math.min(nec, r.total)).forEach(function (dias) { dias.forEach(function (dd) { reservas.push({ dia: dd, ini: f.ini, fim: f.fim, grupo: g, turma: 'nova' }); }); });
    });
    GRUPOS.forEach(function (g) {
      var c = cap[g], f = formatos[g], e = encaixe[g];
      c.necessarias = c.deficitMeta > 0 ? (f && f.vagas ? Math.ceil(c.deficitMeta / f.vagas) : null) : 0;
      c.cabem = e.cabem; c.cabemExato = e.exato;
      c.abrir = c.necessarias === 0 ? 0 : c.necessarias == null || e.cabem == null ? null : Math.min(c.necessarias, e.cabem);
      c.deficitCalendario = c.necessarias == null || c.abrir == null ? null : c.necessarias - c.abrir;
      c.expansao = c.maximo + (c.abrir ? Math.min(c.deficitVagas, c.abrir * f.vagas) : 0);
      c.turmasAbrir = c.abrir ? e.novas.slice(0, c.abrir) : [];
    });
    /* diretores e assessores: sem formato de turma própria — o que faltar fica como "sem turma prevista", nunca vira turma de técnicos */
    ['diretores', 'assessores'].forEach(function (g) {
      var c = cap[g]; c.necessarias = 0; c.cabem = null; c.cabemExato = true; c.abrir = 0; c.deficitCalendario = 0; c.expansao = c.maximo; c.turmasAbrir = []; c.semTurmaPrevista = c.deficitMeta;
    });
    var maxExpansao = somaCap('expansao');
    /* CENÁRIO REALISTA (opcional): ocupação esperada p% — de quem tem lugar nas turmas planejadas, só p% realiza (a mesma
       proporção das turmas já feitas, realizados ÷ vagas). Turma extra rende p% das vagas do formato. Não muda nenhum outro
       número: é um segundo cenário ao lado do máximo (todas lotam e todos comparecem). */
    var ocup = Math.floor(Number(cfgP.ocupacaoEsperada) || 0), realista = null;
    if (ocup >= 1 && ocup <= 100) {
      var pr = ocup / 100; realista = { ocupacao: ocup, esperado: 0, falta: 0, porGrupo: {} };
      PUBLICOS.forEach(function (g) {
        var c = cap[g], f = formatos[g], esperado = Math.round(c.maximo * pr), falta = Math.max(0, c.pendentes - (c.margemUsada || 0) - esperado);
        var porTurma = GRUPOS.indexOf(g) !== -1 && f && f.vagas ? Math.max(1, Math.round(f.vagas * pr)) : null;
        var turmas = falta === 0 ? 0 : porTurma ? Math.ceil(falta / porTurma) : null;
        realista.porGrupo[g] = { esperado: esperado, falta: falta, porTurmaNova: porTurma, turmasExtras: turmas, cabem: GRUPOS.indexOf(g) !== -1 ? c.cabem : null };
        realista.esperado += esperado; realista.falta += falta;
      });
      realista.pctEsperado = pct1(porSit.realizou + realista.esperado, N);
      realista.turmasExtras = GRUPOS.some(function (g) { return realista.porGrupo[g].turmasExtras == null; }) ? null : GRUPOS.reduce(function (s, g) { return s + realista.porGrupo[g].turmasExtras; }, 0);
    }
    var real = porSit.realizou;

    /* ---------- diagnóstico ---------- */
    var indeterminado = GRUPOS.some(function (g) { return cap[g].deficitMeta > 0 && (cap[g].necessarias == null || cap[g].abrir == null); });
    /* COMPOSIÇÃO DO TOTAL (conferência): total de pessoas = situação não ativa + cargo não compatível + público da base.
       Só confere quando o total está configurado; não muda nenhum outro número. */
    var comp = cfgP.composicao || {}, composicao = null;
    if (comp.total > 0) {
      var ina = Math.max(0, Math.floor(Number(comp.situacaoInativa) || 0)), car = Math.max(0, Math.floor(Number(comp.cargoIncompativel) || 0));
      /* a composição confere a BASE importada: os facilitadores estão nela e só saem do público depois (não são "fora do total") */
      var somaComp = ina + car + N + excluidosFacil;
      composicao = { total: Math.floor(comp.total), situacaoInativa: ina, cargoIncompativel: car, publico: N, facilitadores: excluidosFacil, base: N + excluidosFacil, soma: somaComp, fecha: somaComp === Math.floor(comp.total), diferenca: Math.floor(comp.total) - somaComp };
      if (!composicao.fecha) alertas.push({ tipo: 'composicao-nao-fecha', total: composicao.total, soma: somaComp, diferenca: composicao.diferenca });
    }
    var fatores = {
      capacidade: real + maxPlanejado < meta,
      mobilizacao: vagasLivresTotal > 0 && pend.some(function (p) { return !p.vaga; }),
      calendario: GRUPOS.some(function (g) { return cap[g].deficitCalendario > 0; })
    };
    var principal = fatores.calendario ? 'calendario' : fatores.capacidade ? 'capacidade' : fatores.mobilizacao ? 'mobilizacao' : null;
    var nFat = ['capacidade', 'mobilizacao', 'calendario'].filter(function (k) { return fatores[k]; }).length;

    /* ---------- diretorias e gerências (gerência com menos de 5 pessoas fica agrupada) ---------- */
    var CONTAS = ['total', 'realizou', 'inscrita', 'interessada', 'sem-engajamento', 'sem-cadastro', 'inscritosValidos', 'interessadosValidos', 'naoVao', 'naoVaoNoGap'];
    var novoCont = function (nome) { var o = { nome: nome }; CONTAS.forEach(function (c) { o[c] = 0; }); return o; };
    var conta = function (o, p) {
      o.total++; o[p.situacao]++;
      if (p.naoVai) { o.naoVao++; if (!p.vaga) o.naoVaoNoGap++; }
      /* inscrição ou interesse com vaga numa turma que ainda dá para realizar até o prazo (a mesma vaga da capacidade do programa):
         nos dois casos a pessoa ainda precisa comparecer */
      if (p.situacao !== 'realizou' && p.vaga) { if (p.vagaConfirmada) o.inscritosValidos++; else o.interessadosValidos++; }
    };
    var fecha = function (o) {
      o.pendentes = o.total - o.realizou; o.cobertura = pct1(o.realizou, o.total); o.semMobilizacao = o['sem-engajamento'] + o['sem-cadastro'];
      /* PROJEÇÃO: realizados + inscritos e interessados com vaga até o prazo, se comparecerem; GAP = quem fica sem isso */
      o.projetados = o.realizou + o.inscritosValidos + o.interessadosValidos; o.coberturaProjetada = pct1(o.projetados, o.total); o.gap = o.total - o.projetados;
      /* SEM QUEM NÃO VAI FAZER: quem foi indicado e ainda não realizou sai do denominador (quem já realizou continua contando) */
      o.publicoPossivel = o.total - o.naoVao; o.coberturaPossivel = pct1(o.realizou, o.publicoPossivel); o.faltaPossivel = o.publicoPossivel - o.realizou;
      /* GAP projetado sem essas pessoas: só desconta quem está no gap (quem tem vaga já não estava) */
      o.gapPossivel = o.gap - o.naoVaoNoGap;
      return o;
    };
    /* Agrega um recorte do público por diretoria e gerência. Todas as diretorias da base aparecem em qualquer recorte (as
       sem ninguém do recorte ficam com total 0, no fim). gerencias = as com menos de 5 pessoas agrupadas (o que os
       convidados veem); gerenciasTodas = cada gerência, sem agrupar (para quem pode ver nomes — decisão da tela). */
    var nomesDirs = {}; pessoas.forEach(function (p) { nomesDirs[p.diretoria] = 1; });
    var agregar = function (recorte) {
      var dirs = {}, total = novoCont('Total');
      Object.keys(nomesDirs).forEach(function (k) { dirs[k] = Object.assign(novoCont(k), { ger: {} }); });
      recorte.forEach(function (p) {
        var o = dirs[p.diretoria]; conta(total, p);
        conta(o, p); conta(o.ger[p.gerencia] = o.ger[p.gerencia] || novoCont(p.gerencia), p);
      });
      var ds = Object.keys(dirs).map(function (k) {
        var o = fecha(dirs[k]), porNome = function (a, b) { return a.nome < b.nome ? -1 : 1; };
        var gs = Object.keys(o.ger).map(function (x) { return o.ger[x]; }), grandes = gs.filter(function (x) { return x.total >= 5; }), peq = gs.filter(function (x) { return x.total < 5; });
        o.gerenciasTodas = gs.slice().sort(porNome).map(fecha);
        o.gerencias = grandes.sort(porNome);
        if (peq.length) { var outras = novoCont('Outras (gerências com menos de 5 pessoas)'); peq.forEach(function (x) { CONTAS.forEach(function (c) { outras[c] += x[c]; }); }); outras.agrupada = true; o.gerencias.push(fecha(outras)); }
        delete o.ger; return o;
      }).sort(function (a, b) { return (!a.total) - (!b.total) || a.cobertura - b.cobertura || b.pendentes - a.pendentes || (a.nome < b.nome ? -1 : 1); });
      return { total: fecha(total), diretorias: ds };
    };
    var porPublico = { todos: agregar(pessoas) };
    PUBLICOS.forEach(function (g) { porPublico[g] = agregar(pessoas.filter(function (p) { return p.grupo === g; })); });
    var diretorias = porPublico.todos.diretorias;

    /* ---------- ausências e qualidade ---------- */
    var aus = { ocorrencias: 0, naoCompareceu: 0, frequenciaInsuficiente: 0, pessoas: 0, recuperadas: 0, pendentes: 0, pendentesComNovaInscricao: 0 };
    pessoas.forEach(function (p) {
      if (!p.ausencias.length) return;
      aus.pessoas++; aus.ocorrencias += p.ausencias.length;
      p.ausencias.forEach(function (x) { if (x.tipo === 'nao-compareceu') aus.naoCompareceu++; else aus.frequenciaInsuficiente++; });
      if (p.situacao === 'realizou') aus.recuperadas++; else { aus.pendentes++; if (p.inscricoes.length) aus.pendentesComNovaInscricao++; }
    });
    var ausPorTurma = listaT.filter(function (t) { return t.encerrada; }).map(function (t) {
      var n = pessoas.filter(function (p) { return p.ausencias.some(function (x) { return x.turma === t.key; }); }).length;
      return { turma: t.label, ausencias: n, qualidade: t.qualidade, data: t.conclusao };   /* data de realização (02/12, pedido da dona) */
    }).filter(function (x) { return x.ausencias || x.qualidade === 'sem-registro' || x.qualidade === 'parcial'; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (a.turma < b.turma ? -1 : 1); });
    var naoVerif = pend.filter(function (p) { return p.naoVerificavel.length; }).length;
    var qualidade = {
      naoVerificaveisPendentes: naoVerif, historicoIncerto: pessoas.filter(function (p) { return p.incerto.length; }).length,
      realizacoesComInscricaoRemovida: pessoas.filter(function (p) { return p.realizouComRemocao; }).length,
      turmasSemRegistro: listaT.filter(function (t) { return t.qualidade === 'sem-registro'; }).map(function (t) { return t.label; }),
      turmasParciais: listaT.filter(function (t) { return t.qualidade === 'parcial'; }).map(function (t) { return t.label; }),
      turmasPassadasAbertas: listaT.filter(function (t) { return t.passadaAberta; }).map(function (t) { return t.label; }),
      alertaExecutivo: N > 0 && naoVerif / N * 100 >= 1
    };

    /* ---------- evolução (realizado acumulado pela data de conclusão) ---------- */
    var marcos = {}; pessoas.forEach(function (p) { if (p.realizou) marcos[p.realizou.data] = (marcos[p.realizou.data] || 0) + 1; });
    var acum = 0, evolucao = Object.keys(marcos).sort().map(function (d) { acum += marcos[d]; return { data: d, acumulado: acum }; });

    /* ---------- conferências (se falhar, a tela não mostra números) ---------- */
    var soma = Object.keys(porSit).reduce(function (s, k) { return s + porSit[k]; }, 0);
    if (soma !== N) inconsistencias.push('soma-das-situacoes');
    if (PUBLICOS.reduce(function (s, g) { return s + porGrupo[g].total; }, 0) !== N) inconsistencias.push('soma-dos-publicos');
    if (real + maxPlanejado > N || real + maxExpansao > N || real + potencial > N) inconsistencias.push('projecao-acima-do-publico');
    if (potencial > maxPlanejado || maxPlanejado > maxExpansao) inconsistencias.push('ordem-das-projecoes');
    if (diretorias.reduce(function (s, d) { return s + d.total; }, 0) !== N) inconsistencias.push('soma-das-diretorias');
    if (PUBLICOS.reduce(function (s, g) { return s + porPublico[g].total.total; }, 0) !== N || porPublico.todos.total.gap !== N - porSit.realizou - comVaga) inconsistencias.push('soma-dos-recortes-por-publico');

    /* ---------- decisões (no máximo três, nesta prioridade) ---------- */
    var R = function (v) { return (Math.round(v * 10) / 10).toFixed(1).replace('.', ','); };
    var nomeG = { tecnicos: 'técnicos', gestores: 'gestores' }, dec = [];
    var abrirTot = GRUPOS.reduce(function (s, g) { return s + (cap[g].abrir || 0); }, 0), necTot = GRUPOS.reduce(function (s, g) { return s + (cap[g].necessarias || 0); }, 0);
    if (abrirTot > 0) dec.push({ tipo: 'abrir-turmas', tag: 'CAPACIDADE', titulo: 'Abrir ' + GRUPOS.filter(function (g) { return cap[g].abrir; }).map(function (g) { return cap[g].abrir + ' turma' + (cap[g].abrir > 1 ? 's' : '') + ' de ' + nomeG[g]; }).join(' e ') + ' até o prazo',
      texto: 'São as que cabem no calendário, respeitando o limite de turmas simultâneas. Elas levam o máximo possível de ' + R(pct1(real + maxPlanejado, N)) + '% para ' + R(pct1(real + maxExpansao, N)) + '%. É um cenário, não capacidade autorizada.' });
    if (fatores.calendario) dec.push({ tipo: 'prazo', tag: 'PRAZO', titulo: 'Decidir sobre o prazo ou o formato das turmas',
      texto: 'Seriam necessárias ' + necTot + ' turmas extras e só ' + abrirTot + ' cabem até o prazo. Mesmo abrindo todas, faltariam ' + Math.max(0, meta - real - maxExpansao) + ' pessoas para a meta' + (margem ? ' (já descontada a margem de ' + margem + ')' : '') + '.' });
    var semPrev = ['diretores', 'assessores'].filter(function (g) { return cap[g].semTurmaPrevista > 0; });
    if (semPrev.length) dec.push({ tipo: 'turma-outros-publicos', tag: 'CAPACIDADE', titulo: 'Prever turma para ' + semPrev.map(function (g) { return cap[g].semTurmaPrevista + ' ' + g; }).join(' e '),
      texto: 'Não há vaga em turma aberta a esse público até o prazo' + (margem ? ', já descontada a margem' : '') + '. Turmas de técnicos e de gestores não os recebem.' });
    if (qualidade.alertaExecutivo) dec.push({ tipo: 'conferir-presenca', tag: 'QUALIDADE DO REGISTRO', titulo: 'Conferir a presença das turmas sem check-in completo',
      texto: naoVerif + ' pessoas (' + R(naoVerif / N * 100) + '% do público) têm a realização não verificável: ' + qualidade.turmasSemRegistro.concat(qualidade.turmasParciais).join(', ') + '.' });
    if (qualidade.turmasPassadasAbertas.length) dec.push({ tipo: 'encerrar-turmas', tag: 'QUALIDADE DO REGISTRO', titulo: 'Encerrar as turmas que já aconteceram',
      texto: qualidade.turmasPassadasAbertas.join(', ') + ' já passaram e não foram encerradas: quem fez não aparece como realizado.' });
    var mob = porSit['sem-cadastro'] + porSit['sem-engajamento'];
    if (mob > 0) {
      var top = diretorias.slice().sort(function (a, b) { return b.semMobilizacao - a.semMobilizacao || (a.nome < b.nome ? -1 : 1); }).slice(0, 2).filter(function (d) { return d.semMobilizacao > 0; });
      var topN = top.reduce(function (s, d) { return s + d.semMobilizacao; }, 0);
      dec.push({ tipo: 'mobilizar', tag: 'MOBILIZAÇÃO', titulo: 'Mobilizar quem não se cadastrou ou nunca se engajou',
        texto: mob + ' pessoas (' + porSit['sem-cadastro'] + ' sem cadastro e ' + porSit['sem-engajamento'] + ' sem interesse nem inscrição)' + (top.length ? '; ' + topN + ' delas (' + R(topN / mob * 100) + '%) em ' + top.map(function (d) { return d.nome; }).join(' e ') + '.' : '.') });
    }
    if (porSit.interessada > 0 && vagasLivresTotal > 0) dec.push({ tipo: 'converter', tag: 'CONVERSÃO', titulo: 'Confirmar a inscrição de ' + porSit.interessada + ' interessados',
      texto: 'Há ' + vagasLivresTotal + ' vagas livres até o prazo; interesse só conta quando a inscrição é confirmada.' });
    if (aus.pendentes - aus.pendentesComNovaInscricao > 0 && vagasLivresTotal > 0) dec.push({ tipo: 'reconvocar', tag: 'AUSÊNCIAS', titulo: 'Reconvocar quem faltou',
      texto: (aus.pendentes - aus.pendentesComNovaInscricao) + ' pessoas faltaram e ainda não têm nova inscrição.' });
    if (vagasPresas > 0) dec.push({ tipo: 'duplicadas', tag: 'VAGAS', titulo: 'Liberar vagas presas por inscrição duplicada', texto: vagasPresas + ' vagas estão ocupadas por pessoas que já têm outra vaga até o prazo.' });

    /* ---------- lista por pessoa (para a exportação; quem pode ver nomes é decisão da tela) ---------- */
    var rotT = {}; listaT.forEach(function (t) { rotT[t.key] = t.label; });
    var nomesT = function (ks) { return ks.map(function (x) { return rotT[x] || x; }).join('; '); };
    /* QUEM AINDA NÃO FEZ (decisão da dona, 10/12/2026): cada pessoa que ainda não realizou cai em UMA categoria, nesta
       ordem — não vai fazer > já inscrita > interessada > faltou e não se inscreveu de novo > tem cadastro, sem inscrição >
       sem cadastro. A soma é o público menos quem realizou; "chamar" é quem precisa de ação. Quem faltou e já se
       inscreveu de novo conta só como inscrita. */
    var categoriaFalta = function (p) {
      if (p.situacao === 'realizou') return '';
      if (p.naoVai) return 'nao-vai';
      if (p.situacao === 'inscrita' || p.situacao === 'interessada') return p.situacao;
      return p.ausencias.length ? 'faltou' : p.situacao === 'sem-cadastro' ? 'sem-cadastro' : 'sem-inscricao';
    };
    var faltam = { total: 0, inscrita: 0, inscritaJaFaltou: 0, interessada: 0, faltou: 0, 'sem-inscricao': 0, 'sem-cadastro': 0, 'nao-vai': 0, chamar: 0 };
    pessoas.forEach(function (p) {
      var c = categoriaFalta(p); if (!c) return;
      faltam.total++; faltam[c]++;
      if (c === 'inscrita' && p.ausencias.length) faltam.inscritaJaFaltou++;
      if (c !== 'inscrita' && c !== 'nao-vai') faltam.chamar++;
    });
    var lista = pessoas.map(function (p) {
      return { nome: (base[p.k] || {}).nome || '', email: p.email, diretoria: p.diretoria, gerencia: p.gerencia, publico: p.grupo, situacao: p.situacao, cadastro: p.cadastro,
        realizouEm: p.realizou ? (rotT[p.realizou.turma] || p.realizou.turma) : '', realizouData: p.realizou ? p.realizou.data || '' : '',
        inscricoes: nomesT(p.inscricoes), interesses: nomesT(p.interesses),
        /* chave da pessoa e turmas do interesse: a tela leva ao lugar onde a inscrição se confirma (não vão para o Excel) */
        chave: p.k, turmasInteresse: p.interesses.map(function (x) { return { turma: x, rotulo: rotT[x] || x }; }),
        vagaAtePrazo: p.vaga ? (rotT[p.vaga] || p.vaga) + (p.vagaConfirmada ? ' (inscrição)' : ' (interesse)') : '',
        cabeEmVagaLivre: !p.vaga && p.alocavel ? (rotT[p.alocavel] || p.alocavel) : '',
        ausencias: p.ausencias.map(function (a) { return (rotT[a.turma] || a.turma) + (a.tipo === 'nao-compareceu' ? ' (não compareceu)' : ' (frequência insuficiente)'); }).join('; '),
        naoVaiFazer: p.naoVai,
        faltouPendente: p.ausencias.length > 0 && p.situacao !== 'realizou',
        falta: categoriaFalta(p),
        /* Relatório de pessoas (nov/2026): os mesmos registros que decidem a situação, com o evento de cada turma */
        registros: [].concat(
          p.realizacoes.map(function (x) { return { tipo: 'realizou', eventoKey: (T[x] || {}).eventoKey, turma: rotT[x] || x, data: (T[x] || {}).conclusao || '' }; }),
          p.inscricoes.map(function (x) { return { tipo: 'inscrita', eventoKey: (T[x] || {}).eventoKey, turma: rotT[x] || x }; }),
          p.interesses.map(function (x) { return { tipo: 'interessada', eventoKey: (T[x] || {}).eventoKey, turma: rotT[x] || x }; })) };
    }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR') || (a.email < b.email ? -1 : 1); });

    /* PESSOAS TREINADAS (decisão da dona, 02/12/2026): os facilitadores aparecem separados e somam no total de treinados.
       Estar na lista de facilitadores basta (com ou sem presença em turma); cada pessoa conta uma vez (facilitador fica só
       como facilitador, mesmo que também tenha inscrição de aluno). A cobertura da meta NÃO muda: continua só com os alunos. */
    var listaFacil = Object.keys(facil).filter(function (k) { return facil[k]; }).map(function (k) {
      var b = (base || {})[k] || {}, u = users[k] || {};
      return { email: typeof facil[k] === 'string' ? facil[k] : (b.email || u.email || k), nome: b.nome || u.name || '', naBase: !!(base && base[k]), diretoria: b.diretoria || '', gerencia: b.gerencia || '' };
    }).sort(function (a, b) { return (a.nome || a.email).localeCompare(b.nome || b.email, 'pt-BR'); });

    /* DIVISÃO DA BASE (decisão da dona, 02/12/2026): toda pessoa da planilha cai em UMA categoria, nesta ordem —
       Facilitador > Fez (aprovado: realizou com a frequência mínima; só inscrito não basta) > Não vai fazer (indicada com
       motivo e sem ter feito) > Não fez (o resto). A soma das quatro = total da planilha (base vigente). */
    var nNaoVai = pessoas.filter(function (p) { return p.naoVai; }).length;

    /* CONFLITOS (decisão da dona, 02/12/2026): situações em que os dados se contradizem ou pedem uma decisão — a
       administração marca cada uma como tratada ou "vai ficar assim" (programa-conflitos, fora daqui). Cada conflito tem um
       id fixo (tipo|turma|pessoa), para a marcação continuar valendo entre leituras. Nada aqui muda as contas do painel.
         fora-da-base         ocupa uma turma do programa, mas não está na base oficial (nem é facilitador);
         facilitador-inscrito está na lista de facilitadores e ocupa uma turma do programa;
         nao-vai-fez          indicada como "não vai fazer" e realizou;
         nao-vai-inscrita     indicada como "não vai fazer" e está inscrita numa turma;
         turma-cancelada      continua inscrita ou interessada numa turma cancelada (03/12/2026: o cancelamento preserva o
                              registro de propósito, e o painel não o conta; o conflito pede que alguém mova ou retire a pessoa).
         outro-email          cadastro fora da base com o MESMO nome de alguém da base (e-mail diferente): o que ela faz por ele
                              não conta. Substitui o fora-da-base da mesma pessoa, para não listar duas vezes;
         area-diferente       área do cadastro ≠ gerência e ≠ diretoria da base (o mesmo critério de cadastroXBase);
         nome-diferente       nome do cadastro ≠ nome da base (sem contar acento, maiúscula e espaço sobrando).
       (09/12/2026, pedido da dona) Conta bloqueada não entra em outro-email.
       Quem faltou e saiu da turma depois NÃO é conflito (decisão da dona, 09/12/2026): a falta segue no histórico. */
    var rotTurma = {}; listaT.forEach(function (t) { rotTurma[t.key] = t; });
    var conflitos = [], pessoaDe = {};
    pessoas.forEach(function (p) { pessoaDe[p.k] = p; });
    var hojeDe = function (p) {
      if (!p) return 'fora da base';
      return p.situacao === 'realizou' ? 'realizou em ' + ((rotTurma[p.realizou.turma] || {}).label || p.realizou.turma) : p.situacao === 'inscrita' ? 'inscrita em ' + p.inscricoes.map(function (x) { return (rotTurma[x] || {}).label || x; }).join(', ') : p.situacao === 'interessada' ? 'interessada' : 'sem turma';
    };
    var normNome = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(); };
    var baseC = base || {}, porNomeBase = {}, outroEmail = {};
    Object.keys(baseC).forEach(function (k) { var n = normNome((baseC[k] || {}).nome); if (n) (porNomeBase[n] = porNomeBase[n] || []).push(k); });
    Object.keys(users).forEach(function (k) {
      var u = users[k] || {}, b = baseC[k];
      if (!b) {
        var iguais = (!u.blocked && !facil[k] && porNomeBase[normNome(u.name)]) || [];
        if (!iguais.length) return;
        outroEmail[k] = true;
        conflitos.push({ id: 'outro-email|' + k, tipo: 'outro-email', pessoa: k, nome: String(u.name).trim(), email: u.email || k, turma: '', data: '',
          detalhe: 'na planilha: ' + iguais.map(function (x) { return (baseC[x] || {}).email || x; }).join(', ') + (iguais.some(function (x) { return users[x]; }) ? ' (esse também tem cadastro)' : '') });
      } else if (normNome(u.name) && normNome(b.nome) && normNome(u.name) !== normNome(b.nome)) {
        conflitos.push({ id: 'nome-diferente|' + k, tipo: 'nome-diferente', pessoa: k, nome: String(b.nome).trim(), email: b.email || u.email || k, turma: '', data: '', detalhe: 'no cadastro: ' + String(u.name).trim() + ' · na planilha: ' + String(b.nome).trim() });
      }
    });
    cadastroXBase(users, baseC).divergentes.forEach(function (d) {
      conflitos.push({ id: 'area-diferente|' + d.k, tipo: 'area-diferente', pessoa: d.k, nome: d.nome, email: d.email, turma: '', data: '', detalhe: 'no cadastro: ' + d.cadastro + ' · na planilha: ' + [d.gerencia, d.diretoria].filter(Boolean).join(' / ') });
    });
    listaT.forEach(function (t) {
      var reg = interesse[t.key] || {};
      Object.keys(reg).forEach(function (k) {
        var r = reg[k]; if (!registroAtivo(r)) return;
        var nome = (base && base[k] && base[k].nome) || r.name || r.email || k, sit = confirmada(r) ? 'inscrita' : 'interessada';
        if (t.cancelada) { conflitos.push({ id: 'turma-cancelada|' + t.key + '|' + k, tipo: 'turma-cancelada', pessoa: k, nome: nome, email: r.email || '', turma: t.label, data: t.primeiro, detalhe: sit + ' na turma cancelada · hoje: ' + hojeDe(pessoaDe[k]) }); return; }
        if (facil[k]) conflitos.push({ id: 'facilitador-inscrito|' + t.key + '|' + k, tipo: 'facilitador-inscrito', pessoa: k, nome: nome, email: r.email || '', turma: t.label, data: t.primeiro, detalhe: sit + ' na turma' });
        else if (!(base && base[k]) && !outroEmail[k]) conflitos.push({ id: 'fora-da-base|' + t.key + '|' + k, tipo: 'fora-da-base', pessoa: k, nome: nome, email: r.email || '', turma: t.label, data: t.primeiro, detalhe: sit + ' na turma, e-mail fora da planilha' });
      });
    });
    pessoas.forEach(function (p) {
      var b = (base || {})[p.k] || {}, nome = b.nome || p.email || p.k;
      if (naoVai[p.k] && p.situacao === 'realizou') conflitos.push({ id: 'nao-vai-fez|' + p.k, tipo: 'nao-vai-fez', pessoa: p.k, nome: nome, email: p.email, turma: (rotTurma[p.realizou.turma] || {}).label || '', data: p.realizou.data, detalhe: 'indicada como "não vai fazer" e realizou' });
      else if (naoVai[p.k] && p.inscricoes.length) conflitos.push({ id: 'nao-vai-inscrita|' + p.k, tipo: 'nao-vai-inscrita', pessoa: p.k, nome: nome, email: p.email, turma: p.inscricoes.map(function (x) { return (rotTurma[x] || {}).label || x; }).join(', '), data: (rotTurma[p.inscricoes[0]] || {}).primeiro || '', detalhe: 'indicada como "não vai fazer" e inscrita' });
    });
    conflitos.sort(function (a, b) { return a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : (a.data < b.data ? -1 : a.data > b.data ? 1 : a.nome.localeCompare(b.nome, 'pt-BR')); });
    var divisaoBase = { total: N + excluidosFacil, fez: real, naoVai: nNaoVai, naoFez: N - real - nNaoVai, facilitadores: excluidosFacil,
      /* "ainda não fez" aberto pela situação (quem não vai fazer já está na linha dele; não entra aqui) */
      naoFezPorSit: { inscrita: 0, interessada: 0, 'sem-engajamento': 0, 'sem-cadastro': 0 } };
    pessoas.forEach(function (p) { if (p.situacao !== 'realizou' && !p.naoVai) divisaoBase.naoFezPorSit[p.situacao]++; });

    return {
      conflitos: conflitos,
      divisaoBase: divisaoBase,
      faltam: faltam,
      treinados: { alunos: real, facilitadores: listaFacil.length, total: real + listaFacil.length },
      facilitadoresLista: listaFacil,
      realista: realista,
      lista: lista,
      eventosPrograma: Object.keys(eventosPrograma).filter(function (k) { return eventosPrograma[k] && eventos[k]; }).map(function (k) { return { key: k, nome: eventos[k].nome || k, turmas: listaT.filter(function (t) { return t.eventoKey === k; }).length }; })
        .sort(function (a, b) { return (Number((eventos[a.key] || {}).order) || 0) - (Number((eventos[b.key] || {}).order) || 0) || a.nome.localeCompare(b.nome, 'pt-BR'); }),
      hoje: hoje, prazo: prazo, N: N, margem: margem, meta: meta, faltamParaMeta: Math.max(0, meta - porSit.realizou), metaAtingida: porSit.realizou >= meta && N > 0,
      pctMeta: N ? Math.round(meta / N * 1000) / 10 : 0, composicao: composicao, excluidosFacilitadores: excluidosFacil, pendencias: pendencias, alertas: alertas, inconsistencias: inconsistencias,
      porSit: porSit, porGrupo: porGrupo, realizou: real, pendentes: pend.length,
      pct: { realizado: pct1(real, N), potencial: pct1(real + potencial, N), comVaga: pct1(real + comVaga, N), maxPlanejado: pct1(real + maxPlanejado, N), maxExpansao: pct1(real + maxExpansao, N) },
      potencial: potencial, comVaga: comVaga, gapProjetado: N - porSit.realizou - comVaga, maxPlanejado: maxPlanejado, maxExpansao: maxExpansao, deficitVagas: deficitVagas, vagasLivres: vagasLivresTotal, vagasPresas: vagasPresas,
      cap: cap, formatos: formatos, encaixe: encaixe, uteis: uteis, primeiraData: primeiraData, indisponiveis: indisp, limites: { tecnicos: lim.tecnicos, gestores: lim.gestores }, facilitacao: compart ? { disponiveis: disp, tecnicos: custoDe('tecnicos'), gestores: custoDe('gestores'), aberta: custoDe(null), padrao: !!fac.padrao } : null, antecedencia: antecedencia,
      fatores: fatores, principal: principal, combinado: nFat >= 2, indeterminado: indeterminado,
      diretorias: diretorias, porPublico: porPublico, ausencias: aus, ausenciasPorTurma: ausPorTurma, qualidade: qualidade, evolucao: evolucao, decisoes: dec.slice(0, 3),
      turmas: listaT.map(function (t) { return { key: t.key, label: t.label, evento: t.evento, publico: t.publico, grupo: t.grupo, dias: t.dias, horario: t.horario, vagas: t.vagas, ocupacao: t.ocupacao, inscritos: t.inscritosAtivos,
        livres: livres[t.key] || 0, valida: validas.indexOf(t) !== -1, cancelada: t.cancelada, encerrada: t.encerrada, passadaAberta: t.passadaAberta, terminaAtePrazo: t.terminaAtePrazo, comecou: t.comecou, qualidade: t.qualidade, realizados: t.encerrada ? t.realizados : null,
        faltaram: t.encerrada ? t.faltaram : null, faltaramSairam: t.encerrada ? t.faltaramSairam : null, naoVerificaveis: t.encerrada ? t.naoVerificaveis : null, foraDoPublico: t.foraDoPublico }; })
    };
  }

  /* ---------- 3. prévia da importação da base oficial (só lê; nada é corrigido nem excluído) ---------- */
  /* linhas = [{ nome, email, gerencia, diretoria }] (já lidas da planilha); ctx = { users, gerentes, outrosPublicos (ou null =
     não consultado), facilitadores: { eKey: email }, vigente: { pessoas } | null } */
  function previaBase(linhas, ctx) {
    ctx = ctx || {};
    var out = { total: linhas.length, validas: 0, pessoas: {}, problemas: { semEmail: [], emailInvalido: [], emailRepetido: [], foraDoDominio: [], nomeRepetido: [], semDiretoria: [], semGerencia: [] },
      cadastrados: 0, semCadastro: 0, gestores: 0, tecnicos: 0, porPublico: { tecnicos: 0, gestores: 0, diretores: 0, assessores: 0 }, comNivel: 0, nivelDesconhecido: [], gerenteForaDaLista: [], naListaNaoGerente: [], outrosPublicos: [], facilitadoresNaBase: [], diretorias: {}, gerencias: {}, diferenca: null };
    var vistos = {}, nomes = {};
    linhas.forEach(function (l, i) {
      var linha = i + 2, email = String(l.email || '').trim().toLowerCase(), nome = String(l.nome || '').trim(), ger = String(l.gerencia || '').trim().toUpperCase(), dir = String(l.diretoria || '').trim().toUpperCase();
      if (!email) { out.problemas.semEmail.push(linha); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { out.problemas.emailInvalido.push({ linha: linha, email: email }); return; }
      var k = emailKey(email);
      if (vistos[k]) { out.problemas.emailRepetido.push({ linha: linha, email: email, primeira: vistos[k] }); return; }
      vistos[k] = linha;
      if (!/@previ\.com\.br$/.test(email)) out.problemas.foraDoDominio.push({ linha: linha, email: email });
      if (!dir) out.problemas.semDiretoria.push(linha);
      if (!ger) out.problemas.semGerencia.push(linha);
      var nn = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ');
      if (nn) (nomes[nn] = nomes[nn] || []).push(linha);
      var nivelBruto = String(l.nivel || '').trim(), pub = publicoDoNivel(nivelBruto);
      if (nivelBruto && !pub) out.problemas.nivelDesconhecido = (out.problemas.nivelDesconhecido || []).concat([{ linha: linha, nivel: nivelBruto }]);
      out.pessoas[k] = { email: email, nome: nome, gerencia: ger, diretoria: dir };
      if (pub) { out.pessoas[k].nivel = { tecnicos: 'tecnico', gestores: 'gestor', diretores: 'diretor', assessores: 'assessor' }[pub]; out.comNivel++; }
      var publico = pub || ((ctx.gerentes || {})[k] ? 'gestores' : 'tecnicos'); out.porPublico[publico]++;
      if (pub === 'gestores' && !(ctx.gerentes || {})[k]) out.gerenteForaDaLista.push(email);
      if (pub && pub !== 'gestores' && (ctx.gerentes || {})[k]) out.naListaNaoGerente.push(email + ' (' + nivelBruto + ')');
      out.validas++;
      if ((ctx.users || {})[k]) out.cadastrados++; else out.semCadastro++;
      if (publico === 'gestores') out.gestores++; else if (publico === 'tecnicos') out.tecnicos++;
      if (ctx.outrosPublicos && ctx.outrosPublicos[k]) out.outrosPublicos.push(email);
      if ((ctx.facilitadores || {})[k]) out.facilitadoresNaBase.push(email);
      out.diretorias[dir || '—'] = (out.diretorias[dir || '—'] || 0) + 1;
      out.gerencias[ger || '—'] = (out.gerencias[ger || '—'] || 0) + 1;
    });
    Object.keys(nomes).forEach(function (n) { if (nomes[n].length > 1) out.problemas.nomeRepetido.push({ nome: n, linhas: nomes[n] }); });
    if (ctx.vigente && ctx.vigente.pessoas) {
      var antes = ctx.vigente.pessoas, d = { entram: [], saem: [], mudam: [] };
      Object.keys(out.pessoas).forEach(function (k) { var a = antes[k], b = out.pessoas[k]; if (!a) d.entram.push(b.email); else if (a.diretoria !== b.diretoria || a.gerencia !== b.gerencia || a.nome !== b.nome || (a.nivel || '') !== (b.nivel || '')) d.mudam.push(b.email); });
      Object.keys(antes).forEach(function (k) { if (!out.pessoas[k]) d.saem.push(antes[k].email); });
      out.diferenca = d;
    }
    out.publicoEfetivo = out.validas - out.facilitadoresNaBase.length;
    return out;
  }

  /* Cadastro × base: a área que a pessoa declarou no cadastro do site (fa-users.area) contra a gerência e a diretoria da
     base oficial (o que o painel usa). Mesma ligação do painel: a chave do e-mail. Só consulta; nada é corrigido.
     Coincide = a área do cadastro é a gerência ou a diretoria da base (sem diferença de maiúsculas, acentos e espaços). */
  function cadastroXBase(users, pessoas) {
    users = users || {}; pessoas = pessoas || {};
    var norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase(); };
    var out = { naBase: 0, comCadastro: 0, coincidem: 0, semArea: [], divergentes: [], pares: [] }, pares = {};
    Object.keys(pessoas).forEach(function (k) {
      var p = pessoas[k] || {}, u = users[k]; out.naBase++; if (!u) return; out.comCadastro++;
      var a = norm(u.area), g = norm(p.gerencia), d = norm(p.diretoria);
      var item = { k: k, nome: String(p.nome || u.name || '').trim(), email: p.email || u.email || '', cadastro: a, gerencia: g, diretoria: d };
      if (!a) { out.semArea.push(item); return; }
      if (a === g || a === d) { out.coincidem++; return; }
      out.divergentes.push(item);
      var pk = a + '|' + g + '|' + d; (pares[pk] = pares[pk] || { cadastro: a, gerencia: g, diretoria: d, pessoas: 0 }).pessoas++;
    });
    var porNome = function (x, y) { return x.nome.localeCompare(y.nome, 'pt-BR'); };
    out.divergentes.sort(function (x, y) { return x.cadastro.localeCompare(y.cadastro, 'pt-BR') || x.diretoria.localeCompare(y.diretoria, 'pt-BR') || x.gerencia.localeCompare(y.gerencia, 'pt-BR') || porNome(x, y); });
    out.semArea.sort(function (x, y) { return x.diretoria.localeCompare(y.diretoria, 'pt-BR') || x.gerencia.localeCompare(y.gerencia, 'pt-BR') || porNome(x, y); });
    out.pares = Object.keys(pares).map(function (k) { return pares[k]; }).sort(function (x, y) { return y.pessoas - x.pessoas || x.cadastro.localeCompare(y.cadastro, 'pt-BR') || x.gerencia.localeCompare(y.gerencia, 'pt-BR'); });
    return out;
  }

  /* PÚBLICO: ANTES E AGORA (pedido da dona, 10/12/2026 — prestação de contas). Compara duas versões da base: quem entrou,
     quem saiu e quantos por nível. A mesma pessoa é reconhecida pela chave (e-mail) ou, se o e-mail foi corrigido, pelo
     nome; o nível que a versão antiga não guardava vem da versão atual da mesma pessoa. */
  function comparaPublico(antes, agora) {
    antes = antes || {}; agora = agora || {};
    var norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(); };
    var porNome = function (o) { var m = {}; Object.keys(o).forEach(function (k) { var n = norm((o[k] || {}).nome); if (n) m[n] = k; }); return m; };
    var nAntes = porNome(antes), nAgora = porNome(agora);
    var par = function (o, nomes, k, p) { return o[k] ? k : nomes[norm((p || {}).nome)] || ''; };
    var conta = function () { return { tecnicos: 0, gestores: 0, diretores: 0, assessores: 0, semNivel: 0 }; };
    /* quem mudou a conta de cada nível: entrou/saiu da base ou trocou de nível */
    var nomes = function () { return { tecnicos: [], gestores: [], diretores: [], assessores: [], semNivel: [] }; };
    var out = { maisNivel: nomes(), menosNivel: nomes(), antes: Object.keys(antes).length, agora: Object.keys(agora).length, entraram: [], sairam: [], niveisAntes: conta(), niveisAgora: conta() };
    Object.keys(agora).forEach(function (k) {
      var nv = publicoDoNivel((agora[k] || {}).nivel) || 'semNivel', nome = String((agora[k] || {}).nome || k).trim();
      out.niveisAgora[nv]++;
      if (!par(antes, nAntes, k, agora[k])) { out.entraram.push(nome); out.maisNivel[nv].push(nome); }
    });
    Object.keys(antes).forEach(function (k) {
      var q = par(agora, nAgora, k, antes[k]);
      var na = q ? publicoDoNivel((agora[q] || {}).nivel) : '', nv = publicoDoNivel((antes[k] || {}).nivel) || na || 'semNivel', nome = String((antes[k] || {}).nome || k).trim();
      out.niveisAntes[nv]++;
      if (!q) { out.sairam.push(nome); out.menosNivel[nv].push(nome); }
      else if ((na || 'semNivel') !== nv) { out.maisNivel[na || 'semNivel'].push(nome); out.menosNivel[nv].push(nome); }
    });
    var alfa = function (a, b) { return a.localeCompare(b, 'pt-BR'); };
    out.entraram.sort(alfa); out.sairam.sort(alfa);
    Object.keys(out.maisNivel).forEach(function (n) { out.maisNivel[n].sort(alfa); out.menosNivel[n].sort(alfa); });
    return out;
  }

  /* Relatório de pessoas (aprovado pela dona, nov/2026): a situação considerando SÓ os eventos escolhidos, com a mesma
     ordem de prioridade do programa (realizou > inscrita > interessada > cadastrada sem engajamento > sem cadastro) e os
     mesmos registros (os de `lista[i].registros`, que já seguem as regras de calcular). Com todos os eventos do programa
     escolhidos, devolve exatamente a situação do painel. `turmas` = as turmas da situação, só dos eventos escolhidos. */
  function situacaoNosEventos(pessoa, eventosEscolhidos) {
    var sel = {}; (eventosEscolhidos || []).forEach(function (k) { sel[k] = true; });
    var regs = (pessoa.registros || []).filter(function (x) { return sel[x.eventoKey]; });
    var ordem = ['realizou', 'inscrita', 'interessada'];
    for (var i = 0; i < ordem.length; i++) {
      var doTipo = regs.filter(function (x) { return x.tipo === ordem[i]; });
      if (doTipo.length) return { situacao: ordem[i], turmas: doTipo.map(function (x) { return x.turma; }) };
    }
    return { situacao: pessoa.cadastro ? 'sem-engajamento' : 'sem-cadastro', turmas: [] };
  }

  var api = { situacaoNosEventos: situacaoNosEventos, PUBLICOS: PUBLICOS, publicoDoNivel: publicoDoNivel, calcular: calcular, previaBase: previaBase, cadastroXBase: cadastroXBase, comparaPublico: comparaPublico, maximoDeJanelas: maximoDeJanelas, gulosoJanelas: gulosoJanelas, diasUteis: diasUteis, emailKey: emailKey, grupoDoCargo: grupoDoCargo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (raiz) raiz.faProgramaCobertura = api;
})(typeof window !== 'undefined' ? window : null);
