/* AS 12 TELAS do Episódio III: O Império do "Sempre Foi Assim" e a Missão da Galáxia (Nova Aurora).
   Rodada 1: cada mesa pensa na sua área (folhas da Rodada 1). Rodada 2: cada mesa pensa na cidade inteira (cartão da
   facilitadora). Revisão e fechamento são a mesa redonda, numa tela só e sem frase. Nenhum tempo escrito nas telas. Nada avança sozinho. */
(function (r) {
  var FRENTES = ['ENERGIA', 'COMUNICAÇÃO', 'MOBILIDADE', 'ABASTECIMENTO'];
  var CRENCAS = ['Sempre fizemos assim.', 'Isso não é da minha área.', 'Precisa subir para decidir.', 'Não podemos errar.', 'Vamos esperar ter certeza.', 'Não estava planejado.'];
  /* os 16 itens das folhas da Rodada 1, na ordem das frentes */
  var ITENS = [
    [['E1', 'Restabelecer energia do hospital'], ['E2', 'Iluminar as principais ruas'], ['E3', 'Ativar geradores dos abrigos'], ['E4', 'Montar uma central móvel de energia']],
    [['C1', 'Restaurar a rede de comunicação'], ['C2', 'Criar pontos de informação nos abrigos'], ['C3', 'Usar equipes de comunicação itinerantes'], ['C4', 'Ativar um canal de rádio de emergência']],
    [['M1', 'Retirar primeiro as pessoas vulneráveis'], ['M2', 'Liberar as principais vias da cidade'], ['M3', 'Criar transporte emergencial para abrigos'], ['M4', 'Reservar veículos para emergências médicas']],
    [['A1', 'Distribuir alimentos para todos os bairros'], ['A2', 'Priorizar medicamentos e insumos hospitalares'], ['A3', 'Criar pontos de distribuição de água nos abrigos'], ['A4', 'Organizar um estoque central de emergência']]
  ];
  var C = [
    { id: 'titulo', parte: 'A', tempo: '—', nome: 'Título', tela: 'titulo', a: 'A REBELIÃO SE ESPALHA', b: 'Episódio III · O Império e a Missão da Galáxia' },
    { id: 'mindfulness', parte: 'A', tempo: '10 min', nome: 'Mindfulness', tela: 'mindfulness', a: 'MINDFULNESS' },
    { id: 'teaser', parte: 'A', tempo: '4 min 30', nome: 'Teaser: a jornada até aqui', tela: 'teaser', etapas: 2, video: 1, a: 'A JORNADA ATÉ AQUI', b: 'ASSISTIR AO TEASER' },
    { id: 'imperio', parte: 'A', tempo: '—', nome: 'O Império do “Sempre Foi Assim”', tela: 'capitulo', rot: 'PRIMEIRA PARTE', a: 'O IMPÉRIO DO', a2: '“SEMPRE FOI ASSIM”', b: 'As crenças que mantêm tudo como está' },
    { id: 'crencas', parte: 'A', tempo: '13 min', nome: 'As seis crenças', tela: 'crencas', titulo: 'AS CRENÇAS DO IMPÉRIO', cartas: 6, instr: 'Escolham as 2 crenças que mais dificultam a agilidade', sub: 'Cada porta-voz: 1 crença e a razão', grupo: 'sempre' },
    { id: 'provocacao', parte: 'A', tempo: '2 min', nome: 'Quem mantém esse Império vivo?', tela: 'provocacao', etapas: 2, q: 'Quem mantém esse Império vivo?', r1: 'Não apenas nós.', r2: 'Mas também nós.' },
    { id: 'briefing', parte: 'B', tempo: '3 min', nome: 'Briefing: a tempestade cósmica', tela: 'tempestade', falas: ['R_BRIEF'], sfx: 'interferencia', instr: 'Cada mesa cuida de uma frente' },
    { id: 'rodada1', parte: 'B', tempo: '8 min', nome: 'Rodada 1: cada mesa, a sua área', tela: 'regras', titulo: 'RODADA 1', sub: 'Cada mesa, uma frente', regras: ['Conversem só com o seu grupo', 'Leiam as 4 propostas da sua frente', 'Escolham 2 e definam qual vem primeiro', 'Registrem a decisão e o porquê'], grupo: 'sempre' },
    { id: 'apresentacoes', parte: 'B', tempo: '2 min', nome: 'Apresentações', tela: 'frentes', titulo: 'AS QUATRO DECISÕES', instr: 'Cada mesa: a prioridade 1 e a razão', sub: 'As outras mesas escutam' },
    { id: 'virada', parte: 'B', tempo: '2 min', nome: 'Rodada 2: a virada', tela: 'virada', falas: ['R_VIRADA'], alerta1: 'SÓ DUAS GRANDES AÇÕES', alerta2: 'PARA TODA NOVA AURORA', instr: 'AGORA A MISSÃO É DA CIDADE INTEIRA', sub: 'As mesas ficam fixas. Cada mesa fala quando for chamada.', sfx: 'alerta' },
    { id: 'prioridades', parte: 'B', tempo: '5 min', nome: 'Rodada 2: prioridades', tela: 'itens', titulo: 'NOVA AURORA · RODADA 2', instr: 'Quais duas ações vocês priorizam para Nova Aurora?', sub2: 'Podem escolher de qualquer área · Discutam na mesa. Ninguém precisa circular.', grupo: 'sempre' },
    { id: 'roda', parte: 'C', tempo: '30 min ou mais', nome: 'Mesa redonda', tela: 'roda', grupo: 'sempre', sfx: 'encerramento' }
  ];
  /* a folha "Nova Aurora | Rodada 2": os mesmos 16 códigos com os nomes curtos, e o que o Conselho informa */
  var CURTOS = [
    ['Energia para o hospital', 'Iluminar ruas principais', 'Geradores dos abrigos', 'Central móvel de energia'],
    ['Restaurar a rede da cidade', 'Informações nos abrigos', 'Equipes itinerantes', 'Rádio de emergência'],
    ['Retirar pessoas vulneráveis', 'Liberar vias principais', 'Transporte para abrigos', 'Veículos para emergências médicas'],
    ['Alimentos para os bairros', 'Medicamentos para o hospital', 'Água nos abrigos', 'Estoque central de emergência']
  ];
  var CONSELHO = ['Há recursos para iniciar somente 2 grandes ações emergenciais.', 'O hospital precisa funcionar. Há reservas para 48 horas e comunicação temporária.', 'Pessoas vulneráveis precisam de deslocamento; energia é crítica no centro médico e abrigo.'];
  var API = { CENAS: C, FRENTES: FRENTES, CRENCAS: CRENCAS, ITENS: ITENS, CURTOS: CURTOS, CONSELHO: CONSELHO };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else r.MISSAO = API;
})(typeof window !== 'undefined' ? window : globalThis);
