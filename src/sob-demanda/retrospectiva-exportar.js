/* O carrossel da retrospectiva (docs/fases/retrospectiva-v2.md, fase 6): cada cartão vira uma
   imagem, no estilo escolhido, em 1080x1920 (story) ou 1080x1350 (post 4:5). Tudo desenhado aqui,
   num <canvas>, a partir dos dados do cartão; nada vai ao servidor e nada é baixado. As cores saem
   do próprio CSS do estilo (as fichas --r-* de cada cartão), para a imagem bater com a tela.
   Entra na peça "retrospectiva" depois da tela (build.mjs, PARTES_PECA). */
(function (CC) {
  'use strict';

  const R = CC.retrospectiva;
  const L = 1080;
  const FORMATOS = { story: { A: 1920, topo: 250, pe: 250 }, post: { A: 1350, topo: 70, pe: 60 } };
  const MARGEM = 84;
  const W = L - MARGEM * 2;
  // Fora da imagem: a abertura não diz "só você vê" (a pessoa está compartilhando), nem "toque para
  // seguir"; a célula com menos de 3 pessoas não tem números para mostrar.
  const fora = (k) => k.id === 'celula' && !k.valor;

  // ---------- letras de cada estilo (só as que o app já leva) ----------
  const LETRAS = {
    salvia: { num: (t) => '800 ' + t + 'px Manrope, sans-serif', texto: (t) => '600 ' + t + 'px Manrope, sans-serif', forte: (t) => '800 ' + t + 'px Manrope, sans-serif',
      rotulo: (t) => '800 ' + t + 'px Manrope, sans-serif', pergunta: (t) => '800 ' + t + 'px Manrope, sans-serif', caixaAlta: false },
    papel: { num: (t) => '800 ' + t + 'px Manrope, sans-serif', texto: (t) => '500 ' + t + 'px Literata, Georgia, serif', forte: (t) => '800 ' + t + 'px Manrope, sans-serif',
      rotulo: (t) => '800 ' + t + 'px Manrope, sans-serif', pergunta: (t) => '500 ' + t + 'px Literata, Georgia, serif', caixaAlta: false },
    noite: { num: (t) => '700 ' + t + 'px Oswald, sans-serif', texto: (t) => '600 ' + t + 'px Manrope, sans-serif', forte: (t) => '800 ' + t + 'px Manrope, sans-serif',
      rotulo: (t) => '600 ' + t + 'px Oswald, sans-serif', pergunta: (t) => '700 ' + t + 'px Oswald, sans-serif', caixaAlta: true },
  };
  let fontes = null;
  const prepararFontes = () => (fontes = fontes || Promise.all([CC.story.prepararFontes(),
    ...['600 100px Manrope', '600 100px Oswald', '500 100px Literata'].map((f) => (document.fonts && document.fonts.load ? document.fonts.load(f, 'AÉgjçã1').catch(() => null) : null))]));

  // as fichas de cor do cartão, como o CSS do estilo as calcula
  function cores(secao) {
    const cs = getComputedStyle(secao);
    const v = (n) => cs.getPropertyValue('--r-' + n).trim();
    return { fundo: v('fundo'), tinta: v('tinta'), fraca: v('fraca'), acento: v('acento'), vazio: v('vazio'), c: Array.from({ length: 8 }, (_, i) => v('c' + i)) };
  }

  // um número pseudoaleatório que se repete (a textura sai igual toda vez)
  function sorteio(semente) {
    let x = semente >>> 0 || 1;
    return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
  }

  // ---------- texto ----------
  function escrever(ctx, txt, x, y, fonte, cor, { alinhar = 'left', espaco = 0 } = {}) {
    ctx.font = fonte;
    ctx.fillStyle = cor;
    ctx.textAlign = alinhar;
    ctx.textBaseline = 'alphabetic';
    try { ctx.letterSpacing = espaco + 'px'; } catch (e) { /* sem suporte: sem espaço */ }
    ctx.fillText(txt, x, y);
    try { ctx.letterSpacing = '0px'; } catch (e) { /* idem */ }
  }
  function quebrar(ctx, texto, fonte, largura) {
    ctx.font = fonte;
    const linhas = [];
    for (const p of String(texto).split(/\s+/).filter(Boolean)) {
      const tenta = linhas.length ? linhas[linhas.length - 1] + ' ' + p : p;
      if (linhas.length && ctx.measureText(tenta).width <= largura) linhas[linhas.length - 1] = tenta;
      else linhas.push(p);
    }
    return linhas;
  }
  function bloco(ctx, x, y, w, h, r, cor) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = cor;
    ctx.fill();
  }

  // ---------- os desenhos (cada um devolve a altura; seco: só mede) ----------
  const D = {};
  D.mapa = (ctx, x, y, m, k, c, seco) => {
    const passo = (W - 44) / 31;
    const lado = passo - 6;
    if (seco) return 12 * passo;
    const lidas = new Set(m.datas);
    for (let mes = 0; mes < 12; mes++) {
      escrever(ctx, R.MESES[mes][0].toUpperCase(), x, y + mes * passo + lado * 0.8, '800 22px Manrope, sans-serif', c.fraca);
      const total = new Date(Date.UTC(m.ano, mes + 1, 0)).getUTCDate();
      for (let d = 1; d <= total; d++) {
        const iso = m.ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        if (iso > m.ate) break;
        bloco(ctx, x + 44 + (d - 1) * passo, y + mes * passo, lado, lado, 4, lidas.has(iso) ? c.tinta : c.vazio);
      }
    }
    return 12 * passo;
  };
  const barras = (valores, rotulos, destaque) => (ctx, x, y, m, k, c, seco) => {
    const h = 300;
    if (seco) return h + 50;
    const n = valores.length;
    const gap = 14;
    const w = (W - gap * (n - 1)) / n;
    const maior = Math.max(1, ...valores);
    valores.forEach((v, i) => {
      const alto = Math.max(8, (v / maior) * h);
      bloco(ctx, x + i * (w + gap), y + h - alto, w, alto, 12, i === destaque ? (['salvia', 'palido'].includes(k.fundo) && c.acento === c.tinta ? c.tinta : c.acento) : c.vazio);
      escrever(ctx, rotulos[i], x + i * (w + gap) + w / 2, y + h + 42, '800 28px Manrope, sans-serif', i === destaque ? c.tinta : c.fraca, { alinhar: 'center' });
    });
    return h + 50;
  };
  D.mes = (ctx, x, y, m, k, c, seco) => barras(m.porMes, R.MESES.map((s) => s[0].toUpperCase()), m.mes)(ctx, x, y, m, k, c, seco);
  D.semana = (ctx, x, y, m, k, c, seco) => barras(m.porDiaDaSemana, R.DIAS_CURTOS, m.diaDaSemana)(ctx, x, y, m, k, c, seco);
  D.plano = (ctx, x, y, m, k, c, seco) => {
    const gap = 12;
    const w = (W - gap * 11) / 12;
    const h = 64;
    if (seco) return 3 * h + 2 * gap;
    m.porTemporada.forEach((t, i) => {
      const bx = x + (i % 12) * (w + gap);
      const by = y + Math.floor(i / 12) * (h + gap);
      bloco(ctx, bx, by, w, h, 10, c.vazio);
      const f = t.lidos / t.total;
      if (f > 0) { ctx.save(); ctx.beginPath(); ctx.rect(bx, by + h * (1 - f), w, h * f); ctx.clip(); bloco(ctx, bx, by, w, h, 10, c.acento); ctx.restore(); }
    });
    return 3 * h + 2 * gap;
  };
  D.capitulos = (ctx, x, y, m, k, c, seco) => {
    const s = 700 / 220;
    if (seco) return 120 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const d of ['M110 22C88 8 46 6 12 14v94c34-8 76-6 98 8z', 'M110 22c22-14 64-16 98-8v94c-34-8-76-6-98 8z']) {
      const p = new Path2D(d);
      ctx.fillStyle = '#fbf8f0';
      ctx.fill(p);
      ctx.strokeStyle = '#1b1712';
      ctx.lineWidth = 3;
      ctx.stroke(p);
    }
    ctx.stroke(new Path2D('M110 22v94'));
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 2.5;
    for (const yy of [30, 44, 58, 72, 86]) ctx.stroke(new Path2D('M28 ' + yy + 'c22-4 48-3 66 4M126 ' + (yy + 4) + 'c18-7 44-8 66-4'));
    ctx.restore();
    return 120 * s;
  };
  D.sequencia = (ctx, x, y, m, k, c, seco) => {
    const alto = 320;
    if (seco) return alto;
    const f = CC.CAMINHOS_FOGO;
    const s = alto / 16.8;
    ctx.save();
    ctx.translate(x - 6.3 * s, y - 1.9 * s);
    ctx.scale(s, s);
    ctx.fillStyle = c.acento;
    ctx.fill(new Path2D(f.fora));
    ctx.fillStyle = c.fundo;
    ctx.fill(new Path2D(f.dentro));
    ctx.restore();
    return alto;
  };
  D.livros = (ctx, x, y, m, k, c, seco) => {
    const h = 400;
    if (seco) return h + 10;
    const mostrar = m.livros.slice(0, 12);
    const maisLido = m.livroMaisLido ? m.livroMaisLido.livro : '';
    mostrar.forEach((l, i) => {
      const alto = h * (0.78 + ((i * 7) % 5) * 0.055);
      const bx = x + i * 74;
      const destaque = l === maisLido;
      bloco(ctx, bx, y + h - alto, 64, alto, 10, destaque ? c.acento : c.vazio);
      ctx.save();
      ctx.translate(bx + 42, y + h - 20);
      ctx.rotate(-Math.PI / 2);
      ctx.beginPath();
      ctx.rect(0, -40, alto - 40, 60);
      ctx.clip();
      escrever(ctx, l, 0, 0, '800 30px Manrope, sans-serif', destaque ? '#151615' : c.tinta);
      ctx.restore();
    });
    if (m.livros.length > mostrar.length) escrever(ctx, '+' + (m.livros.length - mostrar.length), x + mostrar.length * 74 + 4, y + h - 12, '800 34px Manrope, sans-serif', c.fraca);
    return h + 10;
  };
  D.temporadas = (ctx, x, y, m, k, c, seco) => {
    const mostrar = m.temporadas.slice(-12);
    const linhas = Math.ceil(mostrar.length / 6);
    if (seco) return linhas * 180;
    mostrar.forEach((t, i) => {
      const cx = x + 70 + (i % 6) * 150;
      const cy = y + 70 + Math.floor(i / 6) * 180;
      ctx.fillStyle = c.vazio;
      ctx.beginPath(); ctx.moveTo(cx - 34, cy + 30); ctx.lineTo(cx - 52, cy + 100); ctx.lineTo(cx - 26, cy + 88); ctx.lineTo(cx - 12, cy + 108); ctx.lineTo(cx, cy + 50); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 34, cy + 30); ctx.lineTo(cx + 52, cy + 100); ctx.lineTo(cx + 26, cy + 88); ctx.lineTo(cx + 12, cy + 108); ctx.lineTo(cx, cy + 50); ctx.fill();
      ctx.fillStyle = c.acento;
      ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c.fundo; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.stroke();
      escrever(ctx, String(t.numero), cx, cy + 15, '800 42px Manrope, sans-serif', c.fundo, { alinhar: 'center' });
    });
    if (m.temporadas.length > mostrar.length) escrever(ctx, '+' + (m.temporadas.length - mostrar.length), x, y + linhas * 180 - 4, '800 34px Manrope, sans-serif', c.fraca);
    return linhas * 180;
  };
  const RARIDADE = { linho: '#e9e3d3', bronze: '#c8894f', prata: '#c9ced3', ouro: '#e0b84a', gloria: '#e8b4d8' };
  D.cartas = (ctx, x, y, m, k, c, seco) => {
    if (seco) return 440;
    const cores3 = [RARIDADE.linho, RARIDADE.prata, RARIDADE[m.cartas.melhor || 'bronze'] || RARIDADE.bronze];
    [[-14, -110], [-2, -10], [11, 90]].forEach(([g, dx], i) => {
      ctx.save();
      ctx.translate(L / 2 + dx, y + 420);
      ctx.rotate((g * Math.PI) / 180);
      bloco(ctx, -125, -390, 250, 350, 30, c.tinta);
      bloco(ctx, -117, -382, 234, 334, 24, cores3[i]);
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 8; ctx.strokeRect(-100, -365, 200, 300);
      ctx.restore();
    });
    return 440;
  };
  D.versiculos = (ctx, x, y, m, k, c, seco) => {
    if (!m.primeiroVersiculo) return 0;
    if (seco) return 120;
    ctx.font = '600 78px Literata, Georgia, serif';
    const w = ctx.measureText(m.primeiroVersiculo).width;
    bloco(ctx, x - 8, y + 50, Math.min(W, w + 16), 52, 8, 'rgba(255,255,255,.7)');
    escrever(ctx, m.primeiroVersiculo, x, y + 88, '600 78px Literata, Georgia, serif', c.tinta);
    return 120;
  };
  const legenda = (ctx, x, y, itens, total, c, largura) => {
    itens.forEach((g, i) => {
      bloco(ctx, x, y + i * 56 + 10, 32, 32, 8, c.c[i % 8]);
      escrever(ctx, g.nome, x + 50, y + i * 56 + 38, '700 34px Manrope, sans-serif', c.tinta);
      escrever(ctx, Math.max(1, Math.round((g.capitulos / total) * 100)) + '%', x + largura, y + i * 56 + 38, '800 34px Manrope, sans-serif', c.tinta, { alinhar: 'right' });
    });
    return itens.length * 56;
  };
  D.generos = (ctx, x, y, m, k, c, seco) => {
    const h = 90 + 40 + m.generos.length * 56;
    if (seco) return h;
    let xx = x;
    const livre = W - (m.generos.length - 1) * 8;
    m.generos.forEach((g, i) => {
      const w = Math.max(10, (g.capitulos / m.capitulosDoAno) * livre);
      bloco(ctx, xx, y, w, 90, 14, c.c[i % 8]);
      xx += w + 8;
    });
    legenda(ctx, x, y + 130, m.generos, m.capitulosDoAno, c, W);
    return h;
  };
  D.lugares = (ctx, x, y, m, k, c, seco) => {
    const r = 190;
    const h = Math.max(2 * r, m.regioes.length * 56);
    if (seco) return h;
    let soma = 0;
    const cx = x + r;
    const cy = y + h / 2;
    m.regioes.forEach((g, i) => {
      const de = (soma / m.capitulosComRegiao) * Math.PI * 2 - Math.PI / 2;
      soma += g.capitulos;
      const ate = (soma / m.capitulosComRegiao) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, de, ate); ctx.closePath();
      ctx.fillStyle = c.c[i % 8]; ctx.fill();
      if (m.regioes.length > 1) { ctx.strokeStyle = c.fundo; ctx.lineWidth = 6; ctx.stroke(); }
    });
    legenda(ctx, x + 2 * r + 40, y + (h - m.regioes.length * 56) / 2, m.regioes, m.capitulosComRegiao, c, W - 2 * r - 40);
    return h;
  };
  D.pessoas = (ctx, x, y, m, k, c, seco) => {
    const h = m.pessoas.length * 84;
    if (seco) return h;
    const max = m.pessoas[0].capitulos;
    m.pessoas.forEach((p, i) => {
      const yy = y + i * 84;
      ctx.save(); ctx.beginPath(); ctx.rect(x, yy, 400, 84); ctx.clip();
      escrever(ctx, p.nome, x, yy + 52, '700 38px Manrope, sans-serif', c.tinta);
      ctx.restore();
      bloco(ctx, x + 420, yy + 28, Math.max(14, (p.capitulos / max) * 360), 28, 14, c.acento);
      escrever(ctx, p.capitulos.toLocaleString('pt-BR'), x + W, yy + 52, '800 38px Manrope, sans-serif', c.tinta, { alinhar: 'right' });
    });
    return h;
  };
  const CAPAS = ['#c8da8c', '#8fa24e', '#dfe8c1', '#5a6b2a', '#eef0ea', '#b4b9ac', '#a9c06a', '#e9e3d3'];
  D['livros-do-ano'] = (ctx, x, y, m, k, c, seco, estilo) => {
    const n = m.livrosDoAno.length;
    const w = (W - 4 * 22) / 5;
    const hc = w * 1.5;
    const h = hc + 30 + n * 60;
    if (seco) return h;
    const nomes = (CC.LIVROS || []).map(([l]) => l);
    const sigla = (l) => ((CC.LIVROS || []).find(([z]) => z === l) || [l, 0, l])[2];
    const genero = (l) => CC.RETRO_DADOS.GENEROS.findIndex(([, de, ate]) => nomes.indexOf(l) >= nomes.indexOf(de) && nomes.indexOf(l) <= nomes.indexOf(ate));
    m.livrosDoAno.forEach((b, i) => {
      const bx = x + i * (w + 22);
      const cor = estilo === 'noite' ? '#f5f5f5' : estilo === 'papel' ? ['#e8d3b0', '#c58b54', '#e8d3b0', '#a24a22', '#fffaf0', '#c58b54', '#e8d3b0', '#a24a22'][genero(b.livro)] : CAPAS[genero(b.livro)];
      bloco(ctx, bx, y, w, hc, 14, cor);
      ctx.fillStyle = estilo === 'noite' ? c.acento : 'rgba(0,0,0,.18)';
      ctx.fillRect(bx, y + 6, 12, hc - 12);
      const escura = ['#5a6b2a', '#a24a22'].includes(cor);
      escrever(ctx, String(i + 1), bx + 24, y + 42, '800 28px Manrope, sans-serif', escura ? '#f2f5e6' : '#151615');
      escrever(ctx, sigla(b.livro), bx + 24, y + hc - 24, '800 56px Manrope, sans-serif', escura ? '#f2f5e6' : '#151615');
    });
    m.livrosDoAno.forEach((b, i) => {
      const yy = y + hc + 30 + i * 60 + 42;
      escrever(ctx, (i + 1) + '. ' + b.livro, x, yy, '800 38px Manrope, sans-serif', c.tinta);
      escrever(ctx, CC.plural(b.capitulos, 'capítulo', 'capítulos'), x + W, yy, '700 34px Manrope, sans-serif', c.fraca, { alinhar: 'right' });
    });
    return h;
  };
  D.autor = (ctx, x, y, m, k, c, seco) => {
    if (seco) return 300;
    ctx.strokeStyle = c.acento; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(x + 150, y + 150, 140, 0, Math.PI * 2); ctx.stroke();
    escrever(ctx, m.autor.nome[0], x + 150, y + 205, '800 170px Literata, Georgia, serif', c.acento, { alinhar: 'center' });
    return 300;
  };
  D.numeros = (ctx, x, y, ls, c, seco, letras) => {
    const w = (W - 24) / 2;
    const linhas = Math.ceil(ls.length / 2);
    if (seco) return linhas * 200 + (linhas - 1) * 24;
    ls.forEach(([v, r], i) => {
      const bx = x + (i % 2) * (w + 24);
      const by = y + Math.floor(i / 2) * 224;
      bloco(ctx, bx, by, w, 200, 36, c.vazio);
      escrever(ctx, v, bx + 34, by + 92, letras.num(78), c.tinta);
      quebrar(ctx, r, '700 30px Manrope, sans-serif', w - 68).slice(0, 2).forEach((l, j) => escrever(ctx, l, bx + 34, by + 136 + j * 36, '700 30px Manrope, sans-serif', c.fraca));
    });
    return linhas * 200 + (linhas - 1) * 24;
  };

  // ---------- as texturas e os enfeites ----------
  const texturas = new Map();
  function textura(tipo) {
    if (texturas.has(tipo)) return texturas.get(tipo);
    const t = document.createElement('canvas');
    t.width = t.height = 256;
    const x = t.getContext('2d');
    const img = x.createImageData(256, 256);
    const acaso = sorteio(tipo === 'papel' ? 7 : 11);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = acaso();
      if (tipo === 'papel') { img.data[i] = 120; img.data[i + 1] = 90; img.data[i + 2] = 60; img.data[i + 3] = Math.round(v * 40); }
      else { img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(v * 14); }
    }
    x.putImageData(img, 0, 0);
    texturas.set(tipo, t);
    return t;
  }
  function fundoDoEstilo(ctx, A, estilo, c, k) {
    ctx.fillStyle = c.fundo;
    ctx.fillRect(0, 0, L, A);
    if (estilo === 'salvia') return;
    if (estilo === 'noite') {
      // o papel amassado: dobras claras e sombras largas, sempre nos mesmos lugares
      const acaso = sorteio(31 + k.id.length);
      for (let i = 0; i < 9; i++) {
        const gx = acaso() * L;
        const gy = acaso() * A;
        const r = 260 + acaso() * 420;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
        g.addColorStop(0, i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.18)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, L, A);
      }
    }
    ctx.fillStyle = ctx.createPattern(textura(estilo), 'repeat');
    ctx.fillRect(0, 0, L, A);
    // as linhas curvas (Papel antigo) ou os rabiscos (Noite), os mesmos da tela, esticados
    ctx.save();
    ctx.scale(L / 390, A / 844);
    ctx.strokeStyle = c.tinta;
    ctx.globalAlpha = estilo === 'papel' ? 0.35 : 0.55;
    ctx.lineWidth = estilo === 'papel' ? 0.5 : 0.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // no post (mais baixo), só os do alto: os de baixo cairiam em cima da marca e dos pontinhos
    for (const d of R.ENFEITES[estilo === 'papel' ? 'ondas' : 'rabisco']) if (A > 1600 || Number(d.split(/[ a-zA-Z]/)[2]) < 400) ctx.stroke(new Path2D(d));
    ctx.restore();
  }
  // o ano grande: listrado em contorno (Papel antigo), contorno sobre listras (Noite), cheio (Sálvia)
  function ano(ctx, txt, x, y, fonte, estilo, c) {
    ctx.font = fonte;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const w = ctx.measureText(txt).width;
    if (estilo === 'salvia') { ctx.fillStyle = c.acento; ctx.fillText(txt, x, y); return; }
    if (estilo === 'noite') {
      const m = ctx.measureText(txt);
      const topo = y - m.actualBoundingBoxAscent - 14;
      ctx.fillStyle = c.tinta;
      for (let sx = x - 10; sx < x + w + 10; sx += 30) ctx.fillRect(sx, topo, 8, m.actualBoundingBoxAscent + 28);
      ctx.fillStyle = c.fundo;
      ctx.fillText(txt, x, y);
      ctx.strokeStyle = c.tinta; ctx.lineWidth = 6; ctx.strokeText(txt, x, y);
      return;
    }
    const p = document.createElement('canvas');
    p.width = p.height = 32;
    const px = p.getContext('2d');
    px.strokeStyle = c.acento; px.lineWidth = 12;
    for (let i = -32; i <= 64; i += 32) { px.beginPath(); px.moveTo(i, 32); px.lineTo(i + 32, 0); px.stroke(); }
    ctx.fillStyle = ctx.createPattern(p, 'repeat');
    ctx.fillText(txt, x, y);
    ctx.strokeStyle = c.acento; ctx.lineWidth = 7; ctx.strokeText(txt, x, y);
  }

  // ---------- um cartão inteiro ----------
  function desenharCartao(ctx, { k, m, c, estilo, formato, pos, total, arroba }) {
    const F = FORMATOS[formato];
    const A = F.A;
    const letras = LETRAS[estilo];
    fundoDoEstilo(ctx, A, estilo, c, k);
    // os blocos do cartão, medidos antes, para centrar e, se não couber, encolher
    const blocos = [];
    const rotulo = k.id === 'abertura' ? 'Meu ano na Palavra' : k.rotulo;
    blocos.push({ h: 64, d: (y) => {
      const t = rotulo.toUpperCase();
      if (estilo === 'noite') {
        ctx.font = letras.rotulo(36);
        const w = ctx.measureText(t).width + t.length * 3 + 40;
        ctx.save(); ctx.translate(MARGEM, y); ctx.rotate(-0.026); bloco(ctx, 0, 0, w, 58, 2, c.tinta); escrever(ctx, t, 20, 44, letras.rotulo(36), c.fundo, { espaco: 3 }); ctx.restore();
      } else escrever(ctx, t, MARGEM, y + 44, letras.rotulo(34), c.fraca, { espaco: 3 });
    } });
    if (k.titulo) blocos.push({ h: 70, d: (y) => escrever(ctx, k.titulo, MARGEM, y + 54, letras.forte(54), c.tinta) });
    if (k.pergunta) {
      const fonte = letras.pergunta(estilo === 'noite' ? 120 : 100);
      const linhas = quebrar(ctx, letras.caixaAlta ? k.pergunta.toUpperCase() : k.pergunta, fonte, W);
      blocos.push({ h: linhas.length * 118 + 20, d: (y) => linhas.forEach((l, i) => escrever(ctx, l, MARGEM, y + 100 + i * 118, fonte, c.tinta)) });
    } else if (k.valor) {
      let t = estilo === 'noite' ? 400 : 330;
      ctx.font = letras.num(t);
      while (ctx.measureText(k.valor).width > W && t > 120) { t -= 10; ctx.font = letras.num(t); }
      const alto = t * 0.78;
      blocos.push({ h: alto + 30, d: (y) => (k.ano ? ano(ctx, k.valor, MARGEM - 6, y + alto + 10, letras.num(t), estilo, c) : escrever(ctx, k.valor, MARGEM - 6, y + alto + 10, letras.num(t), c.tinta, { espaco: estilo === 'noite' ? 0 : -8 })) });
      // a abertura não leva a legenda da tela ("Só você vê"): na imagem, quem compartilha é a pessoa
      const legenda = k.id === 'abertura' ? '' : k.legenda;
      if (legenda) {
        const linhas = quebrar(ctx, legenda, letras.forte(58), W);
        blocos.push({ h: linhas.length * 70, d: (y) => linhas.forEach((l, i) => escrever(ctx, l, MARGEM, y + 54 + i * 70, letras.forte(58), c.tinta)) });
      }
    }
    if (k.numeros) blocos.push({ h: D.numeros(ctx, 0, 0, k.numeros, c, true, letras), d: (y) => D.numeros(ctx, MARGEM, y, k.numeros, c, false, letras) });
    // o mapa do ano só com 7 dias ou mais, como no cartão
    const desenho = k.id === 'dias' ? (m.diasComAPalavra >= 7 ? D.mapa : null) : D[k.id];
    if (desenho && !['abertura', 'resumo', 'celula', 'encerramento'].includes(k.id)) {
      const h = desenho(ctx, MARGEM, 0, m, k, c, true, estilo);
      if (h) blocos.push({ h, d: (y) => desenho(ctx, MARGEM, y, m, k, c, false, estilo) });
    }
    const frases = k.id === 'abertura' ? [] : k.frases;
    for (const f of frases) {
      const linhas = quebrar(ctx, f, letras.texto(44), W);
      blocos.push({ h: linhas.length * 58, d: (y) => linhas.forEach((l, i) => escrever(ctx, l, MARGEM, y + 44 + i * 58, letras.texto(44), c.tinta)) });
    }
    const GAP = 40;
    const altura = blocos.reduce((s, b) => s + b.h, 0) + GAP * (blocos.length - 1);
    const topo = F.topo + (arroba ? 90 : 50);
    const fundo = A - F.pe - 190;
    const cabe = fundo - topo;
    const escala = Math.min(1, cabe / altura);
    ctx.save();
    let y = topo + Math.max(0, (cabe - altura * escala) / 2);
    ctx.translate(MARGEM, y);
    ctx.scale(escala, escala);
    ctx.translate(-MARGEM, 0);
    y = 0;
    for (const b of blocos) { b.d(y); y += b.h + GAP; }
    ctx.restore();
    // o @ no alto, a marca e os pontinhos de página embaixo
    if (arroba) escrever(ctx, '@' + arroba, L / 2, F.topo + 50, '800 34px Manrope, sans-serif', c.fraca, { alinhar: 'center' });
    CC.story.marca(ctx, A - F.pe - 110, { cor: c.tinta, corFraca: c.fraca, tamanho: 30 });
    const larg = (i) => (i === pos ? 42 : 12);
    let x = L / 2 - (total * 12 + (total - 1) * 14 + 30) / 2;
    for (let i = 0; i < total; i++) { bloco(ctx, x, A - F.pe - 40, larg(i), 12, 6, i === pos ? c.tinta : c.vazio); x += larg(i) + 14; }
    return { escala };
  }

  // Todas as imagens do carrossel, uma por cartão, na ordem da tela. el: o .retro da tela (as cores
  // vêm dele); lista: os cartões; m: o ano da pessoa.
  async function imagens({ el, lista, m, formato = 'story' }) {
    await prepararFontes();
    const estilo = el.dataset.estilo || 'salvia';
    const secoes = [...el.querySelectorAll('.retro-cartao')];
    const arroba = R.mostrarArroba() ? R.meuArroba() : '';
    const vale = lista.map((k, i) => [k, secoes[i]]).filter(([k]) => !fora(k));
    return vale.map(([k, secao], pos) => {
      const tela = document.createElement('canvas');
      tela.width = L;
      tela.height = FORMATOS[formato].A;
      const r = desenharCartao(tela.getContext('2d'), { k, m, c: cores(secao), estilo, formato, pos, total: vale.length, arroba });
      return { tela, id: k.id, escala: r.escala };
    });
  }
  const paraArquivo = (tela, nome) => new Promise((ok, falha) => tela.toBlob((b) => (b ? ok(new File([b], nome, { type: 'image/png' })) : falha(new Error('sem imagem'))), 'image/png'));
  // Gera e compartilha tudo: a folha do sistema com todos os arquivos, onde ela aceita; senão, baixa
  // uma imagem por vez. Os arquivos ficam guardados até mudar o estilo, o formato ou o @: o segundo
  // toque (quando a folha pede um toque novo) não gera tudo de novo.
  let pronto = { chave: '', arquivos: null };
  async function compartilharTudo({ el, lista, m, ano, formato }) {
    const chave = [el.dataset.estilo, formato, R.mostrarArroba(), ano, lista.map((k) => k.id).join()].join('|');
    if (pronto.chave !== chave) {
      const imgs = await imagens({ el, lista, m, formato });
      const arquivos = await Promise.all(imgs.map((x, i) => paraArquivo(x.tela, 'geracao-eleita-' + ano + '-' + String(i + 1).padStart(2, '0') + '-' + x.id + (formato === 'post' ? '-post' : '') + '.png')));
      pronto = { chave, arquivos };
    }
    const arquivos = pronto.arquivos;
    const texto = 'Meu ano na Palavra, no Geração Eleita. https://' + CC.story.ENDERECO;
    if (navigator.share && navigator.canShare && navigator.canShare({ files: arquivos })) {
      try {
        await navigator.share(navigator.canShare({ files: arquivos, text: texto }) ? { files: arquivos, text: texto } : { files: arquivos });
        return 'compartilhado';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelado';
        if (e && e.name === 'NotAllowedError') { CC.avisar('Imagens prontas. Toque de novo para compartilhar.'); return 'de-novo'; }
      }
    }
    for (const a of arquivos) {
      const url = URL.createObjectURL(a);
      const link = document.createElement('a');
      link.href = url;
      link.download = a.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 8000);
      await new Promise((r) => setTimeout(r, 350));
    }
    CC.avisar(arquivos.length + ' imagens baixadas: elas ficam nos Downloads, na ordem do carrossel.');
    return 'baixado';
  }

  R.exportar = { FORMATOS, imagens, compartilharTudo, desenharCartao };
})(window.CC);
