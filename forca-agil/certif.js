/* ============================================================
   certif.js — Gerador de Certificados Força Ágil
   Versão: v1.2  |  Status: APROVADO PARA PRODUÇÃO
   ============================================================

   v1.2 — o template (cert-template-v4.png) teve o traço sob o
   calendário alongado, porque o texto por extenso da v1.1 passou a
   sair depois do fim dele ("2026" sobrando). Nenhuma coordenada de
   campo mudou — só a arte de fundo.

   v1.1 — dois ajustes de leitura, sem mexer em template nem em
   coordenada de campo:
     · periodoTurma passou a receber a data por extenso ("16 de
       setembro de 2026") em vez do texto do site ("16"). No site o
       mês está no rótulo ao lado; no certificado o campo fica sozinho
       numa linha comprida, e numa turma de UM dia o número solto não
       lia como data de curso. Vale de 1 a 5 dias.
     · cargaHoraria com fração ("3.5") sai como "3,5h", e o vão que o
       monoespaçado abre em volta da vírgula é fechado no desenho — em
       Courier o ponto ocupa uma célula inteira e a carga aparecia como
       "3 . 5 h".
   ============================================================

   ARQUITETURA — DUAS CAMADAS
   ─────────────────────────────────────────────────────────────
   CAMADA 1 — TEMPLATE FIXO (cert-template-v3.png, 1448 × 1086)
     Imagem-base imutável. O sistema NÃO redesenha nenhum desses
     elementos — eles vêm diretamente do PNG:
       • fundo preto espacial, estrelas, galáxias, planeta
       • moldura dourada completa e ornamentos
       • logo FORÇA ÁGIL, logo PREVI, símbolo circular
       • "UMA GALÁXIA MAIS ÁGIL"
       • "CERTIFICADO DE PARTICIPAÇÃO"
       • "A Força reconhece que" / "concluiu sua jornada na"
       • ícone de calendário
       • badge/moldura da carga horária
       • "DE IMERSÃO EM AGILIDADE" (texto fixo, não dinâmico)
       • identificação e frase institucional inferior
       • símbolo central inferior
       • "QUE A AGILIDADE ESTEJA COM VOCÊ."
       • demais decorações aprovadas

   CAMADA 2 — CAMPOS DINÂMICOS (desenhados pelo sistema)
     Apenas 6 valores variáveis são sobrepostos ao template:
       1. nomeParticipante  — x:724  y:385  maxW:1041  size:55/28
       2. nomeEvento        — x:724  y:535  maxW:920   size:29/13
       3. identificacaoTurma— x:724  y:581  maxW:680   size:19/12
       4. periodoTurma      — x:598  y:658  maxW:400   size:24/13
                              data por extenso ("16 de setembro de 2026")
       5. cargaHoraria      — x:613  y:757  maxW:160   size:48/24
                              sufixo fixo: "h" (o valor gravado é só o número)
       6. dataEmissao       — x:1055 y:922  maxW:360   size:19/10
                              prefixo fixo: "Emitido em "

   SISTEMA DE COORDENADAS
   ─────────────────────────────────────────────────────────────
     Canvas interno: 1448 × 1086 px (referência absoluta).
     NÃO usar viewport, largura do navegador ou componente pai.
     Responsividade = scale CSS único ao container completo.
     Proporção preservada: 4:3.

   REGRA DE TEXTOS LONGOS — por campo, independente
   ─────────────────────────────────────────────────────────────
     1. usar fonte padrão do campo
     2. medir largura real do texto (ctx.measureText)
     3. se > maxWidth → reduzir 0.5px e repetir
     4. parar ao atingir minSize (nunca abaixo)
     5. NÃO alterar outros campos

   EXPORTAÇÃO
   ─────────────────────────────────────────────────────────────
     PNG: resolução 2× (2896 × 2172), sem margens, proporção 4:3
     PDF: página customizada 864 × 648 pt (4:3), sem margens,
          certificado ocupa 100% da página

   TESTES DE REGRESSÃO — executar ao alterar qualquer campo
   ─────────────────────────────────────────────────────────────
     Curto:   ANA LIMA / SCRUM / Turma 1 / 11 ago 2026 / 8h
     Padrão:  ADRIANO CORREIA DE CAMARGO / FORÇA ÁGIL · JORNADA DE IMERSÃO
              Turma 1 — Agosto 2026 / 11,12,18,19 e 20 ago 2026 / 20h
     Longo:   MARIA EDUARDA ALBUQUERQUE DE OLIVEIRA SANTOS
     Pior:    todos os campos no limite máximo simultâneo

   REGRA FUNDAMENTAL — NÃO ALTERAR SEM VERSIONAMENTO
   ─────────────────────────────────────────────────────────────
     Qualquer mudança em template, coordenadas, fontes ou layout
     deve gerar versão v1.x ou v2.0 e executar checklist completo.
   ============================================================ */

(function () {
  'use strict';

  /* v3 = v2 com o símbolo da Previ do cabeçalho trocado pelo mesmo do site
     (assets/previ-symbol.png). O template trazia outra marca. As posições
     dos campos não mudaram: a arte é idêntica fora desse detalhe.

     v4 = v3 com o traço dourado sob o ícone de calendário mais longo e
     mais próximo do ícone. Ele era curto o bastante para "2026" sair
     escrito depois do fim do traço assim que o período passou a ir por
     extenso (v1.1) — visto no uso real. Esticado com o mesmo gradiente
     do original (a faixa foi recortada em rampa-de-entrada + platô +
     rampa-de-saída, e só o platô foi alongado), não desenhado do zero:
     nenhum outro elemento do template mudou. */
  var TEMPLATE_SRC = 'forca-agil/cert-template-v4.png';

  /* Dimensões do template (lidas do PNG ao carregar) */
  var TW = 1448, TH = 1086;

  /* ── CFG — layout final aprovado ────────────────────────────────────────
     Coordenadas medidas no template real 1448×1086.
     badge: x=473–909, cy=738 | calendário: x=556, cy=665               */
  var CFG = {
    nomeParticipante: {
      x: 724, y: 385, maxWidth: 1041, align: 'center',
      size: 55, minSize: 28, weight: 'italic',
      color: '#FFFFFF', family: 'Georgia,"Times New Roman",serif'
    },
    nomeEvento: {
      x: 724, y: 535, maxWidth: 920, align: 'center',
      size: 29, minSize: 13, weight: 'bold', upper: true, spacing: 3,
      color: '#f5c542', family: '"Courier New",Courier,monospace'
    },
    identificacaoTurma: {
      x: 724, y: 581, maxWidth: 680, align: 'center',
      size: 19, minSize: 12, weight: 'normal',
      color: '#c9a84c', family: 'Georgia,"Times New Roman",serif'
    },
    periodoTurma: {
      x: 598, y: 658, maxWidth: 400, align: 'left',
      size: 24, minSize: 13, weight: 'normal',
      color: '#e8e0d0', family: 'Georgia,"Times New Roman",serif'
    },
    cargaHoraria: {
      x: 613, y: 757, maxWidth: 160, align: 'center',
      size: 48, minSize: 24, weight: 'bold',
      color: '#f5c542', family: '"Courier New",Courier,monospace',
      suffix: 'h',      /* valor vem só como número ("20"); o "h" é do layout */
      decimalBr: true,  /* "3.5" → "3,5": o certificado é em português */
      apertar: 9        /* fecha o vão do monoespaçado em volta da vírgula */
    },
    /* "Emitido em" removido do template v2; frase completa renderizada como campo dinâmico */
    dataEmissao: {
      x: 1055, y: 922, maxWidth: 360, align: 'left',
      size: 19, minSize: 10, weight: 'italic',
      color: '#c9a030', family: 'Georgia,"Times New Roman",serif',
      prefix: 'Emitido em '
    }
  };

  /* ── Utilitários de texto ────────────────────────────────────────────── */

  /* Largura REAL do texto como ele vai ser desenhado. Campos com spacing
     (hoje só o nome do evento) são desenhados letra a letra por spacedText,
     que soma o espaçamento entre elas — medir só com measureText subestima
     a largura e deixava o texto estourar o maxWidth mesmo "cabendo". */
  /* Em fonte monoespaçada a vírgula ocupa uma célula inteira, quase toda
     vazia: "3,5h" aparece como "3 , 5 h". O aperto tira essa sobra dos
     dois lados do separador e não toca no resto do texto — inteiros
     ("20h") saem exatamente como antes. */
  var SEPARADOR = /[.,]/;
  function folgaEntre(cfg, a, b) {
    if (!cfg.apertar) return cfg.spacing || 0;
    return (SEPARADOR.test(a) || SEPARADOR.test(b)) ? -cfg.apertar : (cfg.spacing || 0);
  }
  function larguraComFolga(ctx, text, cfg) {
    var chars = text.split('');
    return chars.reduce(function (soma, c, i) {
      return soma + ctx.measureText(c).width +
        (i < chars.length - 1 ? folgaEntre(cfg, c, chars[i + 1]) : 0);
    }, 0);
  }
  function textoComFolga(ctx, text, cfg) {
    var chars = text.split('');
    var total = larguraComFolga(ctx, text, cfg);
    var cx = cfg.align === 'center' ? cfg.x - total / 2
           : cfg.align === 'right'  ? cfg.x - total : cfg.x;
    var antes = ctx.textAlign;
    ctx.textAlign = 'left';
    chars.forEach(function (c, i) {
      ctx.fillText(c, cx, cfg.y);
      cx += ctx.measureText(c).width + (i < chars.length - 1 ? folgaEntre(cfg, c, chars[i + 1]) : 0);
    });
    ctx.textAlign = antes;
  }

  function larguraReal(ctx, text, cfg) {
    if (cfg.apertar) return larguraComFolga(ctx, text, cfg);
    if (!cfg.spacing) return ctx.measureText(text).width;
    var chars = text.split('');
    return chars.reduce(function (s, c) {
      return s + ctx.measureText(c).width + cfg.spacing;
    }, 0) - cfg.spacing;
  }

  function fitFont(ctx, text, cfg) {
    var size = cfg.size;
    ctx.font = cfg.weight + ' ' + size + 'px ' + cfg.family;
    while (larguraReal(ctx, text, cfg) > cfg.maxWidth && size > cfg.minSize) {
      size -= 0.5;
      ctx.font = cfg.weight + ' ' + size + 'px ' + cfg.family;
    }
    return size;
  }

  function spacedText(ctx, text, x, y, spacing) {
    var chars = text.split('');
    var total = chars.reduce(function (s, c) {
      return s + ctx.measureText(c).width + spacing;
    }, 0) - spacing;
    var cx = x - total / 2;
    chars.forEach(function (c) {
      var cw = ctx.measureText(c).width;
      ctx.fillText(c, cx, y);
      cx += cw + spacing;
    });
  }

  /* O miolo do campo, antes de prefixo e sufixo. Fica numa função só
     porque a medição dos testes (medirCampo) tem de passar pelas mesmas
     regras do desenho — senão ela mede um texto que não é o desenhado. */
  function valorFormatado(raw, cfg) {
    var txt = String(raw);
    if (cfg.decimalBr) txt = txt.replace('.', ',');
    return cfg.upper ? txt.toUpperCase() : txt;
  }

  function drawFieldText(ctx, raw, cfg) {
    if (!raw) return;
    var text = (cfg.prefix || '') + valorFormatado(raw, cfg) + (cfg.suffix || '');
    fitFont(ctx, text, cfg);
    ctx.fillStyle    = cfg.color;
    ctx.textAlign    = cfg.align;
    ctx.textBaseline = 'middle';
    if (cfg.apertar) {
      textoComFolga(ctx, text, cfg);
    } else if (cfg.spacing) {
      spacedText(ctx, text, cfg.x, cfg.y, cfg.spacing);
    } else {
      ctx.fillText(text, cfg.x, cfg.y);
    }
  }

  /* ── Carregamento do template ────────────────────────────────────────── */

  var _templateImg  = null;
  var _loadPromise  = null;

  function loadTemplate() {
    if (_templateImg) return Promise.resolve(_templateImg);
    if (_loadPromise)  return _loadPromise;
    _loadPromise = new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        TW = img.naturalWidth;
        TH = img.naturalHeight;
        _templateImg = img;
        resolve(img);
      };
      img.onerror = function () {
        reject(new Error('Falha ao carregar ' + TEMPLATE_SRC));
      };
      img.src = TEMPLATE_SRC;
    });
    return _loadPromise;
  }

  /* ── Renderização ────────────────────────────────────────────────────── */

  function draw(canvas, data, scale) {
    scale = scale || 1;
    data  = data  || {};

    return loadTemplate().then(function (img) {
      var ctx = canvas.getContext('2d');

      canvas.width  = TW * scale;
      canvas.height = TH * scale;
      ctx.scale(scale, scale);

      ctx.drawImage(img, 0, 0, TW, TH);

      drawFieldText(ctx, data.nomeParticipante,  CFG.nomeParticipante);
      drawFieldText(ctx, data.nomeEvento,         CFG.nomeEvento);
      drawFieldText(ctx, data.identificacaoTurma, CFG.identificacaoTurma);
      drawFieldText(ctx, data.periodoTurma,       CFG.periodoTurma);
      drawFieldText(ctx, data.cargaHoraria,       CFG.cargaHoraria);
      if (data.dataEmissao) {
        drawFieldText(ctx, data.dataEmissao, CFG.dataEmissao);
      }
    });
  }

  /* ── Exportação PNG (2× resolução) ──────────────────────────────────── */

  function download(data, filename) {
    var canvas = document.createElement('canvas');
    return draw(canvas, data, 2).then(function () {
      return new Promise(function (resolve) {
        canvas.toBlob(function (blob) {
          _triggerDownload(blob, (filename || 'certificado') + '.png');
          resolve();
        }, 'image/png');
      });
    });
  }

  /* ── Exportação PDF (A4 landscape, imagem JPEG embutida) ────────────── */

  function downloadPDF(data, filename) {
    var canvas = document.createElement('canvas');
    return draw(canvas, data, 2).then(function () {
      var blob = _canvasToPDFBlob(canvas);
      _triggerDownload(blob, (filename || 'certificado') + '.pdf');
    });
  }

  /* ── Lote numa pasta (.zip) ──────────────────────────────────────────
     16/12/2026 (pedido da dona: "baixar todos (PDF) criar uma pasta com todos dentro"). O navegador não cria pasta
     no computador; o que ele entrega é UM arquivo .zip com uma pasta dentro e um PDF por participante — no Windows,
     abrir o zip já mostra a pasta, e "Extrair tudo" a cria. Antes, um download por pessoa (o navegador bloqueava ou
     perguntava a cada um). Os PDFs são gerados um de cada vez (um canvas por vez, sem acumular imagens na tela) e o
     zip é "armazenado" (sem compressão: PDF com JPEG já vem comprimido). Desenha por window.faCertif.draw — o mesmo
     caminho da prévia, para os testes conferirem os dados de cada certificado.
     itens: [{ data, nome }]; progresso(feitos, total) devolvendo false cancela (ex.: trocou a turma no meio). */
  function downloadPasta(pasta, itens, progresso) {
    var nomePasta = _nomeArquivo(pasta) || 'Certificados', usados = {}, arquivos = [], i = 0;
    function proximo() {
      if (progresso && progresso(i, itens.length) === false) return Promise.resolve(false);
      if (i >= itens.length) {
        _triggerDownload(_zip(nomePasta, arquivos), nomePasta + '.zip');
        return Promise.resolve(true);
      }
      var it = itens[i++], canvas = document.createElement('canvas');
      return window.faCertif.draw(canvas, it.data, 2).then(function () {
        var base = _nomeArquivo(it.nome) || 'certificado', nome = base, n = 2;
        while (usados[nome.toLowerCase()]) nome = base + '_' + (n++);   /* dois participantes com o mesmo nome */
        usados[nome.toLowerCase()] = true;
        arquivos.push({ nome: nome + '.pdf', u8: _canvasToPDFU8(canvas) });
        canvas.width = canvas.height = 0;
        return proximo();
      });
    }
    return proximo();
  }
  /* nome de arquivo válido no Windows, no Mac e no celular (acentos ficam: o zip marca os nomes como UTF-8) */
  function _nomeArquivo(s) {
    return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 120);
  }
  var _crcTab = null;
  function _crc32(u8) {
    if (!_crcTab) { _crcTab = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; _crcTab[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) crc = _crcTab[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function _utf8(s) { return new TextEncoder().encode(s); }
  /* zip "armazenado" (método 0), com a entrada da pasta e os arquivos dentro dela; nomes em UTF-8 (bit 11) */
  function _zip(pasta, arquivos) {
    var d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
        dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    var partes = [], central = [], pos = 0;
    var entradas = [{ nome: pasta + '/', u8: new Uint8Array(0), dir: true }].concat(arquivos.map(function (a) { return { nome: pasta + '/' + a.nome, u8: a.u8 }; }));
    entradas.forEach(function (e) {
      var nm = _utf8(e.nome), crc = _crc32(e.u8), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, hora, true); h.setUint16(12, dia, true); h.setUint32(14, crc, true);
      h.setUint32(18, e.u8.length, true); h.setUint32(22, e.u8.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, hora, true); c.setUint16(14, dia, true); c.setUint32(16, crc, true);
      c.setUint32(20, e.u8.length, true); c.setUint32(24, e.u8.length, true); c.setUint16(28, nm.length, true);
      c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
      c.setUint32(38, e.dir ? 0x10 : 0, true); c.setUint32(42, pos, true);
      partes.push(new Uint8Array(h.buffer), nm, e.u8); pos += 30 + nm.length + e.u8.length;
      central.push(new Uint8Array(c.buffer), nm);
    });
    var tamCentral = central.reduce(function (s, x) { return s + x.length; }, 0), fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, entradas.length, true); fim.setUint16(10, entradas.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
    return new Blob(partes.concat(central, [new Uint8Array(fim.buffer)]), { type: 'application/zip' });
  }

  function _triggerDownload(blob, name) {
    var url = URL.createObjectURL(blob);
    var a   = document.createElement('a');
    a.href     = url;
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 15000);
  }

  /* Gera PDF minimal com a imagem do canvas embutida como JPEG (DCTDecode).
     Página customizada 864 × 648 pt (proporção 4:3 = exata do certificado). */
  function _canvasToPDFBlob(canvas) { return new Blob([_canvasToPDFU8(canvas)], { type: 'application/pdf' }); }
  function _canvasToPDFU8(canvas) {
    var jpegUrl = canvas.toDataURL('image/jpeg', 0.93);
    var imgB64  = jpegUrl.split(',')[1];
    var imgU8   = _b64ToU8(imgB64);
    var iw = canvas.width, ih = canvas.height;

    /* página customizada 4:3 em pontos — certificado ocupa 100% da página */
    var PW = 864, PH = 648;
    var sc = Math.min(PW / iw, PH / ih);
    var dw = (iw * sc).toFixed(3);
    var dh = (ih * sc).toFixed(3);
    var ox = ((PW - iw * sc) / 2).toFixed(3);
    var oy = ((PH - ih * sc) / 2).toFixed(3);

    /* content stream: posiciona e renderiza a imagem */
    var cs  = 'q ' + dw + ' 0 0 ' + dh + ' ' + ox + ' ' + oy + ' cm /Im1 Do Q\n';
    var csU8 = _strToU8(cs);

    var hdr = _strToU8('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    var o1 = _strToU8('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    var o2 = _strToU8('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    var o3 = _strToU8('3 0 obj\n<< /Type /Page /Parent 2 0 R' +
      ' /MediaBox [0 0 ' + PW.toFixed(2) + ' ' + PH.toFixed(2) + ']' +
      ' /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >>\nendobj\n');
    var o4 = _strToU8('4 0 obj\n<< /Length ' + csU8.length + ' >>\nstream\n' +
      cs + 'endstream\nendobj\n');
    var o5h = _strToU8('5 0 obj\n<< /Type /XObject /Subtype /Image' +
      ' /Width ' + iw + ' /Height ' + ih +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode' +
      ' /Length ' + imgU8.length + ' >>\nstream\n');
    var o5f = _strToU8('\nendstream\nendobj\n');

    /* offsets para a xref table */
    var off = [0, 0, 0, 0, 0, 0];
    off[1] = hdr.length;
    off[2] = off[1] + o1.length;
    off[3] = off[2] + o2.length;
    off[4] = off[3] + o3.length;
    off[5] = off[4] + o4.length;
    var xrefOff = off[5] + o5h.length + imgU8.length + o5f.length;

    var xref = _strToU8(
      'xref\n0 6\n' +
      '0000000000 65535 f \n' +
      _pad10(off[1]) + ' 00000 n \n' +
      _pad10(off[2]) + ' 00000 n \n' +
      _pad10(off[3]) + ' 00000 n \n' +
      _pad10(off[4]) + ' 00000 n \n' +
      _pad10(off[5]) + ' 00000 n \n'
    );
    var trailer = _strToU8(
      'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefOff + '\n%%EOF\n'
    );

    /* montar buffer final */
    var total = hdr.length + o1.length + o2.length + o3.length + o4.length +
                o5h.length + imgU8.length + o5f.length + xref.length + trailer.length;
    var buf = new Uint8Array(total);
    var pos = 0;
    [hdr, o1, o2, o3, o4, o5h, imgU8, o5f, xref, trailer].forEach(function (part) {
      buf.set(part, pos); pos += part.length;
    });

    return buf;
  }

  function _strToU8(s) {
    var u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 0xFF;
    return u;
  }

  function _b64ToU8(b64) { return _strToU8(atob(b64)); }

  function _pad10(n) { return ('0000000000' + n).slice(-10); }

  /* ── Utilitário de formatação de data ───────────────────────────────── */

  function fmtDataEmissao(dateStr) {
    var meses = ['janeiro','fevereiro','março','abril','maio','junho',
                 'julho','agosto','setembro','outubro','novembro','dezembro'];
    var d = new Date(dateStr + 'T12:00:00');
    if (isNaN(d)) return dateStr;
    return d.getDate() + ' de ' + meses[d.getMonth()] + ' de ' + d.getFullYear();
  }

  /* ── API pública ─────────────────────────────────────────────────────── */

  window.faCertif = {
    draw:            draw,
    preview:         function (canvasId, data) {
      var canvas = document.getElementById(canvasId || 'certPreviewCanvas');
      if (!canvas) return Promise.resolve();
      return draw(canvas, data, 1);
    },
    download:        download,
    downloadPDF:     downloadPDF,
    downloadPasta:   downloadPasta,
    fmtDataEmissao:  fmtDataEmissao,
    CFG:             CFG,
    /* Mede um campo exatamente como drawFieldText vai desenhá-lo (com
       prefixo/sufixo, caixa alta e espaçamento entre letras), devolvendo o
       tamanho de fonte final e a largura ocupada. Usado pelos testes de
       regressão do certificado, que verificam se cada campo cabe na sua
       área sem depender de conferir a imagem no olho. */
    medirCampo:      function (raw, cfg) {
      var canvas = document.createElement('canvas');
      var ctx = canvas.getContext('2d');
      var text = (cfg.prefix || '') + valorFormatado(raw, cfg) + (cfg.suffix || '');
      var size = fitFont(ctx, text, cfg);
      return { texto: text, size: size, largura: larguraReal(ctx, text, cfg) };
    }
  };
})();
