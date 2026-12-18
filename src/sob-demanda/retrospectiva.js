/* A retrospectiva de dezembro (R3.4, docs/fases/r3-temporadas.md). Peça sob demanda: o index.html
   tem teto de 1 MB. Duas partes, na tela "#/perfil/retrospectiva":
   - "Seu ano na Palavra": contado aqui, no aparelho, só do estado da própria pessoa. Nada vai ao
     servidor e ninguém mais vê;
   - "O ano da célula": os números que o servidor já manda somados (desafios-grupo.mjs,
     anoDaCelula), sem nomes, e só para células com 3 pessoas ou mais.
   Cada parte tem a sua imagem para story, desenhada no aparelho (01d-story.js). */
(function (CC) {
  'use strict';

  const D = CC.D;
  const ESTILO = '/*ESTILO_PECA*/';
  if (!document.querySelector('style[data-retrospectiva]')) {
    const s = document.createElement('style');
    s.dataset.retrospectiva = '';
    s.textContent = ESTILO;
    document.head.appendChild(s);
  }

  // A época: de 1º de dezembro a 7 de janeiro (em janeiro, o ano que acabou). A mesma regra do
  // servidor (anoDaRetrospectiva). Fora dela, a tela mostra o ano de agora, "até hoje".
  const ATE_JANEIRO = 7;
  function anoDaRetrospectiva(hoje) {
    const ano = Number(hoje.slice(0, 4));
    if (hoje.slice(5, 7) === '12') return ano;
    if (hoje.slice(5, 7) === '01' && Number(hoje.slice(8, 10)) <= ATE_JANEIRO) return ano - 1;
    return 0;
  }

  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const numero = (n) => Number(n || 0).toLocaleString('pt-BR');

  const DIAS_DA_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const RARIDADES = ['linho', 'bronze', 'prata', 'ouro', 'gloria'];
  // Abaixo disso, "o dia da semana em que mais leu" é sorte de calendário, não hábito.
  const DATAS_PARA_DIA_DA_SEMANA = 7;

  // A maior chama do ano: o maior número que a chama mostrou num dia do ano, contada como o app
  // conta (CC.simularOfensiva: escudos, escudo do iniciante e reacender). Uma sequência que vem de
  // dezembro do ano anterior entra com os dias de antes, como a chama mostrava. A conta de um dia
  // não depende do que vem depois dele, então basta simular até o fim de cada trecho de datas
  // seguidas (o pico de cada trecho) e ficar com o maior.
  function maiorSequenciaNoAno(ano, e, ate) {
    const feitas = CC.datasFeitas(e);
    const reacesos = CC.reacesosDe(e);
    let maior = 0;
    for (const d of feitas) {
      if (d.slice(0, 4) !== String(ano) || d > ate) continue;
      if (d !== ate && feitas.has(CC.somaDias(d, 1))) continue;
      maior = Math.max(maior, CC.simularOfensiva(feitas, d, reacesos).atual);
    }
    return maior;
  }

  // ---------- fase 4: gêneros, lugares, pessoas, livros e autor do ano ----------
  const TOPO = 5;
  // conta, para cada nome da tabela, quantos dos capítulos lidos caem nos trechos dele
  function contarNaTabela(caps, tabela) {
    const porLivro = new Map();
    for (const [livro, c] of caps) { if (!porLivro.has(livro)) porLivro.set(livro, []); porLivro.get(livro).push(c); }
    return tabela.map(({ nome, trechos }) => {
      let n = 0;
      for (const [livro, de, ate] of trechos) for (const c of porLivro.get(livro) || []) if (c >= de && c <= ate) n++;
      return { nome, capitulos: n };
    }).filter((x) => x.capitulos > 0);
  }
  // do maior para o menor; no empate, a ordem da tabela (que segue a Bíblia)
  const ordenar = (lista) => lista.map((x, i) => ({ ...x, i })).sort((a, b) => b.capitulos - a.capitulos || a.i - b.i).map(({ i, ...x }) => x);
  function detalhesDosCapitulos(caps, ordem) {
    const T = CC.RETRO_DADOS;
    const total = caps.length;
    // gêneros: todos os capítulos têm um
    const generos = T.GENEROS.map(([nome, de, ate]) => {
      const a = ordem.indexOf(de);
      const b = ordem.indexOf(ate);
      return { nome, capitulos: caps.filter(([l]) => { const i = ordem.indexOf(l); return i >= a && i <= b; }).length };
    }).filter((g) => g.capitulos > 0);
    const regioes = ordenar(contarNaTabela(caps, T.REGIOES));
    const pessoas = ordenar(contarNaTabela(caps, T.PESSOAS)).slice(0, TOPO);
    const autores = ordenar(contarNaTabela(caps, T.AUTORES));
    // o autor do ano só sem empate no topo
    const autor = autores.length && (autores.length === 1 || autores[0].capitulos > autores[1].capitulos) ? autores[0] : null;
    if (autor) {
      const livrosDoAutor = new Set(T.AUTORES.find((a) => a.nome === autor.nome).trechos.map(([l]) => l));
      autor.livros = ordem.filter((l) => livrosDoAutor.has(l) && caps.some(([x]) => x === l));
    }
    const porLivro = new Map();
    for (const [l] of caps) porLivro.set(l, (porLivro.get(l) || 0) + 1);
    const livrosDoAno = [...porLivro].map(([livro, capitulos]) => ({ livro, capitulos }))
      .sort((a, b) => b.capitulos - a.capitulos || ordem.indexOf(a.livro) - ordem.indexOf(b.livro)).slice(0, TOPO);
    return { capitulosDoAno: total, generos, regioes, capitulosComRegiao: regioes.reduce((s, r) => s + r.capitulos, 0), pessoas, autor, livrosDoAno, livrosAbertos: porLivro.size };
  }

  // O ano da pessoa, só do estado dela (as mesmas datas da chama e dos dias com a Palavra).
  // hoje: para o teste; sem ele, a data deste aparelho. Só conta o que tem data guardada: a hora
  // do dia não é guardada, e nada aqui a usa.
  function meuAno(ano, e, hoje) {
    e = e || CC.estado();
    hoje = hoje || CC.hojeIso();
    const fimDoAno = ano + '-12-31';
    const ate = hoje < fimDoAno ? hoje : fimDoAno;
    const doAno = (d) => typeof d === 'string' && d.slice(0, 4) === String(ano) && d <= ate;
    const doAnoMs = (ms) => Number(ms) > 0 && doAno(CC.isoDe(new Date(Number(ms))));
    const marcado = e.marcadoEm || {};
    const lidos = new Set((e.lidos || []).map(Number));
    const diasDoPlano = [...lidos].filter((n) => n >= 1 && n <= D.plano.length && doAno(marcado[n])).sort((a, b) => a - b);
    const capitulos = diasDoPlano.reduce((s, n) => s + CC.capitulosDoDia(n), 0);
    // os minutos: a mesma estimativa que a Trilha mostra em cada dia ("cerca de 9 min")
    const minutos = CC.minutosDoDia ? diasDoPlano.reduce((s, n) => s + CC.minutosDoDia(D.plano[n - 1]), 0) : 0;
    // "Li na minha Bíblia": os dias do plano lidos no papel
    const naBiblia = diasDoPlano.filter((n) => (e.origens || {})[n] === 'papel').length;
    const datas = [...new Set([...CC.datasFeitas(e), ...(e.diasComPalavra || [])].filter(doAno))].sort();
    // o mês com mais dias com a Palavra (no empate, o primeiro) e os dias de cada mês
    const porMes = new Array(12).fill(0);
    for (const d of datas) porMes[Number(d.slice(5, 7)) - 1]++;
    const maior = Math.max(...porMes);
    const mes = maior ? porMes.indexOf(maior) : -1;
    // o dia da semana com mais dias com a Palavra: só com 7 datas ou mais e sem empate
    const porSemana = new Array(7).fill(0);
    for (const d of datas) porSemana[new Date(d + 'T12:00:00Z').getUTCDay()]++;
    const topoSemana = Math.max(...porSemana);
    const diaDaSemana = datas.length >= DATAS_PARA_DIA_DA_SEMANA && porSemana.filter((n) => n === topoSemana).length === 1 ? porSemana.indexOf(topoSemana) : -1;
    // semanas completas: 5 dias com a Palavra, de segunda a domingo, contadas pela segunda-feira
    const semanas = new Map();
    for (const d of datas) { const s = CC.segundaDaSemana(d); semanas.set(s, (semanas.get(s) || 0) + 1); }
    const completas = [...semanas].filter(([s, n]) => doAno(s) && n >= CC.DIAS_DA_SEMANA_COMPLETA).length;
    // o que fechou no ano: todos os dias lidos, e o último deles marcado neste ano
    const fechouNoAno = (dias) => {
      let ultima = '';
      for (const n of dias) { if (!lidos.has(n) || !marcado[n]) return false; if (marcado[n] > ultima) ultima = marcado[n]; }
      return dias.length > 0 && doAno(ultima);
    };
    const diasDoLivro = new Map();
    for (const d of D.plano) for (const l of d.livros) { if (!diasDoLivro.has(l)) diasDoLivro.set(l, []); diasDoLivro.get(l).push(d.numero); }
    // na ordem da Bíblia
    const ordem = (CC.LIVROS || []).map(([l]) => l);
    const livros = [...diasDoLivro].filter(([, dias]) => fechouNoAno(dias)).map(([l]) => l).sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
    const temporadas = (D.temporadas || []).filter((t) => fechouNoAno(Array.from({ length: t.ate - t.de + 1 }, (_, i) => t.de + i)));
    // o livro mais lido: os capítulos de cada livro nos dias do plano lidos no ano (no empate, nenhum)
    const capsPorLivro = new Map();
    for (const n of diasDoPlano) for (const t of D.plano[n - 1].trechos || []) capsPorLivro.set(t.livro, (capsPorLivro.get(t.livro) || 0) + t.ate - t.de + 1);
    const topoLivro = Math.max(0, ...capsPorLivro.values());
    const livrosNoTopo = [...capsPorLivro].filter(([, c]) => c === topoLivro);
    const livroMaisLido = topoLivro && livrosNoTopo.length === 1 ? { livro: livrosNoTopo[0][0], capitulos: topoLivro } : null;
    // as cartas que entraram no álbum no ano (cada evento é uma cópia), as que eram novas (a
    // primeira cópia dela é deste ano) e a versão mais alta entre elas
    const eventos = Object.values(((e.cartas || {}).eventos) || {}).filter((v) => v && v.carta);
    const primeira = new Map();
    for (const v of eventos) if (!primeira.has(v.carta) || v.em < primeira.get(v.carta)) primeira.set(v.carta, v.em);
    const doAnoCartas = eventos.filter((v) => doAnoMs(v.em));
    const cartas = {
      copias: doAnoCartas.length,
      novas: [...primeira].filter(([, em]) => doAnoMs(em)).length,
      melhor: doAnoCartas.reduce((m, v) => (RARIDADES.indexOf(v.raridade) > RARIDADES.indexOf(m) ? v.raridade : m), ''),
    };
    // os versículos marcados: a marca guarda a data da última mudança (cor trocada conta de novo)
    const marcas = Object.entries(e.marcas || {}).filter(([, v]) => v && v.cor && doAnoMs(v.em)).sort((a, b) => a[1].em - b[1].em);
    const anotacoes = Object.values(e.notas || {}).filter((n) => n && !n.apagadaEm && doAnoMs(n.criadaEm)).length;
    // os dias do plano lidos no ano, temporada por temporada (o desenho do trecho percorrido)
    const noAno = new Set(diasDoPlano);
    const porTemporada = (D.temporadas || []).map((t) => {
      let lidosNoAno = 0;
      for (let n = t.de; n <= t.ate; n++) if (noAno.has(n)) lidosNoAno++;
      return { numero: t.numero, titulo: t.titulo, total: t.ate - t.de + 1, lidos: lidosNoAno };
    });
    // Fase 4: os capítulos lidos no ano, um a um, e o que as tabelas da Bíblia dizem deles
    // (retrospectiva-dados.js): gênero, região da história, autor pela tradição e pessoas.
    const caps = [];
    for (const n of diasDoPlano) for (const t of D.plano[n - 1].trechos || []) for (let c = t.de; c <= t.ate; c++) caps.push([t.livro, c]);
    const extras = detalhesDosCapitulos(caps, ordem);
    return {
      ...extras,
      porDiaDaSemana: porSemana, porTemporada,
      ano, ate, diasComAPalavra: datas.length, diasDoPlano: diasDoPlano.length, totalDoPlano: D.plano.length, capitulos, minutos, naBiblia,
      semanas: completas, livros, temporadas, mes, diasNoMes: maior, porMes, datas, primeiroDia: datas[0] || '',
      diaDaSemana, diasNoDiaDaSemana: diaDaSemana >= 0 ? topoSemana : 0, livroMaisLido,
      maiorSequencia: datas.length ? maiorSequenciaNoAno(ano, e, ate) : 0,
      cartas, versiculos: marcas.length, primeiroVersiculo: marcas.length ? marcas[0][0].replace(':', '.') : '', anotacoes,
    };
  }

  // ---------- as imagens para story ----------
  // 1080x1920, no visual dos cartões: fundo grafite, o rótulo pequeno, o ano grande em sálvia, o
  // mapa do ano (só na imagem da pessoa, com 7 dias ou mais) e até 5 números em blocos: o primeiro
  // largo, em sálvia, e os outros dois a dois. Tudo alinhado à esquerda, como nos cartões, e tudo
  // dentro da área segura do Instagram (250px em cima e embaixo); a marca fica logo acima da faixa
  // de baixo.
  const STORY_NUMEROS = 5;
  // Com poucos dias, o mapa do ano (no cartão e na imagem) seria quase todo vazio: aí ele não aparece.
  const DATAS_NO_MAPA = 7;
  const ESQ = 90;
  const LARGURA = 900;
  // Os 5 números da imagem da pessoa: os dias com a Palavra na frente, depois o que mais diz do ano.
  // Faltando algum (zero), entra o seguinte da reserva. O tempo vai em horas a partir de 2 horas.
  function numerosDoStory(m) {
    const por = Object.fromEntries(linhasMinhas(m).map(([v, r, d]) => [d, [v, r]]));
    if (m.minutos >= 120) por.minutos = [numero(Math.round(m.minutos / 60)), 'horas de leitura, estimadas'];
    return ['dias-palavra', 'capitulos', 'sequencia', 'livros', 'temporadas', 'dias-plano', 'minutos', 'semanas']
      .filter((d) => por[d]).slice(0, STORY_NUMEROS).map((d) => por[d]);
  }
  const dadosMeus = (m) => ({ titulo: 'Meu ano na Palavra', ano: m.ano, linhas: numerosDoStory(m), mapa: m.diasComAPalavra >= DATAS_NO_MAPA ? m : null });
  const dadosDaCelula = (c, ano) => ({ titulo: 'O ano da célula', sub: c.titulo, ano, linhas: linhasDaCelula(c.anoDaCelula) });

  // um retângulo de cantos redondos (sem depender de ctx.roundRect, que é recente)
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
  // o rótulo de um número, em até 2 linhas na largura dada (encolhe se precisar)
  function rotuloEmLinhas(ctx, texto, largura, tamanho) {
    for (let t = tamanho; t >= 24; t -= 2) {
      ctx.font = CC.story.Mn(700, t);
      const linhas = [];
      for (const p of texto.split(' ')) {
        const tenta = linhas.length ? linhas[linhas.length - 1] + ' ' + p : p;
        if (linhas.length && ctx.measureText(tenta).width <= largura) linhas[linhas.length - 1] = tenta;
        else linhas.push(p);
      }
      if (linhas.length <= 2 && linhas.every((l) => ctx.measureText(l).width <= largura)) return { t, linhas };
    }
    return { t: 24, linhas: [texto] };
  }
  // o mapa do ano no story: uma linha por mês, um quadrado por dia, os dias lidos em sálvia
  function mapaNoStory(ctx, m, x, y) {
    const lado = 18;
    const passo = 23;
    const lidas = new Set(m.datas);
    for (let mes = 0; mes < 12; mes++) {
      CC.story.escrever(ctx, MESES[mes][0].toUpperCase(), x + 8, y + mes * passo + 15, CC.story.Mn(800, 16), '#a4a99d');
      const total = new Date(Date.UTC(m.ano, mes + 1, 0)).getUTCDate();
      for (let d = 1; d <= total; d++) {
        const iso = m.ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        if (iso > m.ate) break;
        bloco(ctx, x + 30 + (d - 1) * passo, y + mes * passo, lado, lado, 4, lidas.has(iso) ? '#c9d98f' : 'rgba(238,240,234,.09)');
      }
    }
    return 12 * passo;
  }
  function desenharAno(ctx, { titulo, sub, ano, linhas, mapa }) {
    const S = CC.story;
    const { L, A, SEGURA } = S;
    ctx.fillStyle = '#1b1c1a';
    ctx.fillRect(0, 0, L, A);
    const ls = linhas.slice(0, STORY_NUMEROS);
    // as alturas, para centrar o conjunto entre a faixa de cima e a marca
    const altoTitulo = 60 + (sub ? 70 : 0);
    const altoAno = 220;
    const altoMapa = mapa ? 276 + 56 : 0;
    const altoHeroi = ls.length ? 180 : 0;
    const pares = Math.ceil((ls.length - 1) / 2);
    const altoPares = pares > 0 ? pares * 180 + (pares - 1) * 20 : 0;
    const topo = SEGURA + 40;
    const fundo = A - SEGURA - 190;
    let y = topo + Math.max(0, (fundo - topo - (altoTitulo + altoAno + altoMapa + altoHeroi + altoPares)) / 2);
    // o rótulo pequeno, em maiúsculas, e o nome da célula
    let t = 38;
    ctx.font = S.Mn(800, t);
    S.escrever(ctx, titulo.toUpperCase(), ESQ, y + 36, S.Mn(800, t), '#a4a99d', { alinhar: 'left', espaco: 5 });
    y += 60;
    if (sub) {
      t = 56;
      ctx.font = S.Mn(800, t);
      while (ctx.measureText(sub).width > LARGURA && t > 32) { t -= 2; ctx.font = S.Mn(800, t); }
      S.escrever(ctx, sub, ESQ, y + 56, S.Mn(800, t), '#eef0ea', { alinhar: 'left' });
      y += 70;
    }
    // o ano
    S.escrever(ctx, String(ano), ESQ - 8, y + 186, S.Mn(800, 230), '#c9d98f', { alinhar: 'left', espaco: -8 });
    y += altoAno;
    if (mapa) { y += 10; y += mapaNoStory(ctx, mapa, ESQ, y); y += 46; }
    // o primeiro número, largo, em sálvia
    if (ls.length) {
      const [v, r] = ls[0];
      bloco(ctx, ESQ, y, LARGURA, 160, 36, '#c8da8c');
      ctx.font = S.Mn(800, 116);
      const wv = ctx.measureText(v).width;
      S.escrever(ctx, v, ESQ + 40, y + 122, S.Mn(800, 116), '#151615', { alinhar: 'left', espaco: -3 });
      const rr = rotuloEmLinhas(ctx, r, LARGURA - 40 - wv - 70, 40);
      const meio = y + 80 - ((rr.linhas.length - 1) * rr.t * 1.2) / 2 + rr.t * 0.35;
      rr.linhas.forEach((l, i) => S.escrever(ctx, l, ESQ + 40 + wv + 30, meio + i * rr.t * 1.2, S.Mn(700, rr.t), '#151615', { alinhar: 'left' }));
      y += 180;
    }
    // os outros, dois a dois
    const w = (LARGURA - 20) / 2;
    ls.slice(1).forEach(([v, r], i) => {
      const x = ESQ + (i % 2) * (w + 20);
      const y0 = y + Math.floor(i / 2) * 200;
      bloco(ctx, x, y0, w, 180, 32, '#2e302c');
      S.escrever(ctx, v, x + 34, y0 + 88, S.Mn(800, 80), '#eef0ea', { alinhar: 'left', espaco: -2 });
      const rr = rotuloEmLinhas(ctx, r, w - 68, 32);
      rr.linhas.forEach((l, j) => S.escrever(ctx, l, x + 34, y0 + 128 + j * rr.t * 1.2, S.Mn(700, rr.t), '#b4b9ac', { alinhar: 'left' }));
    });
    S.marca(ctx, A - SEGURA - 80, { cor: '#c9d98f', corFraca: '#a4a99d' });
  }
  async function compartilhar(dados, nomeArquivo, texto) {
    try {
      await CC.story.prepararFontes();
      const c = CC.story.tela();
      desenharAno(c.getContext('2d'), dados);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      if (!blob) throw new Error('sem imagem');
      return CC.compartilharImagem(new File([blob], nomeArquivo, { type: 'image/png' }), texto + ' https://' + CC.story.ENDERECO);
    } catch (e) {
      CC.avisar('Não consegui gerar a imagem agora.');
      return 'falhou';
    }
  }

  // ---------- a tela ----------
  const linha = (valor, rotulo, dado) => '<div class="numero-ano"' + (dado ? ' ' + dado : '') + '><b>' + valor + '</b><span>' + CC.esc(rotulo) + '</span></div>';
  const plural = (n, um, muitos) => (n === 1 ? um : muitos);
  // os números da pessoa, na ordem da tela e da imagem (sem zeros: um "0 livros" não diz nada)
  function linhasMinhas(m) {
    return [
      [numero(m.diasComAPalavra), plural(m.diasComAPalavra, 'dia com a Palavra', 'dias com a Palavra'), 'dias-palavra'],
      [numero(m.diasDoPlano), plural(m.diasDoPlano, 'dia do plano lido', 'dias do plano lidos'), 'dias-plano'],
      [numero(m.capitulos), plural(m.capitulos, 'capítulo', 'capítulos'), 'capitulos'],
      [numero(m.minutos), plural(m.minutos, 'minuto de leitura, estimado', 'minutos de leitura, estimados'), 'minutos'],
      // uma sequência de 1 dia não é sequência
      [m.maiorSequencia > 1 ? numero(m.maiorSequencia) : '0', 'dias seguidos, a maior sequência do ano', 'sequencia'],
      [numero(m.livros.length), plural(m.livros.length, 'livro terminado', 'livros terminados'), 'livros'],
      [numero(m.temporadas.length), plural(m.temporadas.length, 'temporada concluída', 'temporadas concluídas'), 'temporadas'],
      [numero(m.semanas), plural(m.semanas, 'semana completa', 'semanas completas'), 'semanas'],
    ].filter(([v]) => v !== '0');
  }
  const dataPorExtenso = (d) => (d.slice(8) === '01' ? '1º' : String(Number(d.slice(8)))) + ' de ' + MESES[Number(d.slice(5, 7)) - 1];
  function linhasDaCelula(c) {
    return [
      [numero(c.diasLidos), plural(c.diasLidos, 'dia do plano lido, somando todos', 'dias do plano lidos, somando todos'), 'dias-plano'],
      [numero(c.capitulos), plural(c.capitulos, 'capítulo', 'capítulos'), 'capitulos'],
      [numero(c.temporadas), plural(c.temporadas, 'temporada concluída', 'temporadas concluídas'), 'temporadas'],
      [numero(c.encontros), plural(c.encontros, 'encontro registrado', 'encontros registrados'), 'encontros'],
      [c.metas + ' de ' + c.momentos, 'metas do calendário da célula', 'metas'],
    // as metas do calendário só entram quando alguma foi batida: "0 de 5" seria cobrança
    ].filter(([v], i) => v !== '0' && !(i === 4 && !c.metas));
  }

  // ---------- a tela: cartões em tela cheia ----------
  // Um cartão por assunto, cada um com um número grande, uma frase curta e um desenho próprio, num
  // fundo de cor cheia da paleta do app. Toque à direita avança, à esquerda volta (e as setas do
  // teclado); o X e o voltar do aparelho fecham (a tela é uma rota, então o gesto de voltar é o do
  // sistema). Nada avança sozinho: cada um lê no seu tempo. Os desenhos são enfeite (aria-hidden):
  // o que eles mostram está sempre escrito na frase do cartão.
  const DIAS_CURTOS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const NOME_RARIDADE = { linho: 'Linho', bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro', gloria: 'Glória' };
  const SELOS_NO_CARTAO = 12;
  const LOMBADAS_NO_CARTAO = 12;
  const diasNoMes = (ano, m) => new Date(Date.UTC(ano, m + 1, 0)).getUTCDate();
  const tempoDeLeitura = (min) => (min < 120 ? CC.plural(min, 'minuto', 'minutos') : CC.plural(Math.round(min / 60), 'hora', 'horas'));

  // o mapa do ano: uma linha por mês, um quadradinho por dia; o dia lido fica cheio
  function mapaDoAno(m) {
    const lidas = new Set(m.datas);
    let h = '';
    for (let mes = 0; mes < 12; mes++) {
      h += '<span class="mapa-mes">' + MESES[mes][0].toUpperCase() + '</span>';
      const total = diasNoMes(m.ano, mes);
      for (let d = 1; d <= 31; d++) {
        const iso = m.ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const classe = d > total || iso > m.ate ? 'fora' : lidas.has(iso) ? 'cheio' : '';
        h += '<i' + (classe ? ' class="' + classe + '"' : '') + '></i>';
      }
    }
    return '<div class="retro-mapa entra" style="--i:3" aria-hidden="true">' + h + '</div>';
  }
  // barras simples (meses ou dias da semana), com a maior em destaque
  function barras(valores, rotulos, destaque) {
    const maior = Math.max(1, ...valores);
    return '<div class="retro-barras entra" style="--i:3; --n:' + valores.length + '" aria-hidden="true">'
      + valores.map((v, i) => '<span class="' + (i === destaque ? 'destaque' : '') + '"><i style="--h:' + (v / maior).toFixed(3) + '"></i><small>' + rotulos[i] + '</small></span>').join('') + '</div>';
  }
  // o plano em 36 blocos, um por temporada, cheios na medida dos dias lidos no ano
  const trechoDoPlano = (m) => '<div class="retro-plano entra" style="--i:3" aria-hidden="true">'
    + m.porTemporada.map((t) => '<i style="--f:' + (t.lidos / t.total).toFixed(3) + '"></i>').join('') + '</div>';
  const LIVRO_ABERTO = '<svg class="retro-livro entra" style="--i:3" viewBox="0 0 220 120" aria-hidden="true">'
    + '<path class="pagina" d="M110 22C88 8 46 6 12 14v94c34-8 76-6 98 8z"/><path class="pagina" d="M110 22c22-14 64-16 98-8v94c-34-8-76-6-98 8z"/>'
    + '<path class="dobra" d="M110 22v94"/>'
    + [30, 44, 58, 72, 86].map((y) => '<path class="linha" d="M28 ' + y + 'c22-4 48-3 66 4M126 ' + (y + 4) + 'c18-7 44-8 66-4"/>').join('') + '</svg>';
  const CHAMA = '<span class="retro-chama entra" style="--i:3" aria-hidden="true">' + CC.ico('chama') + '</span>';
  function lombadas(livros, maisLido) {
    const mostrar = livros.slice(0, LOMBADAS_NO_CARTAO);
    return '<div class="retro-estante entra" style="--i:3" aria-hidden="true">'
      + mostrar.map((l, i) => '<span class="' + (l === maisLido ? 'destaque' : '') + '" style="--a:' + (0.78 + ((i * 7) % 5) * 0.055).toFixed(3) + '">' + CC.esc(l) + '</span>').join('')
      + (livros.length > mostrar.length ? '<b>+' + (livros.length - mostrar.length) + '</b>' : '') + '</div>';
  }
  function selos(temporadas) {
    const mostrar = temporadas.slice(-SELOS_NO_CARTAO);
    return '<div class="retro-selos entra" style="--i:3" aria-hidden="true">' + mostrar.map((t) => CC.arte.trofeu(t.cor, true, 1, 'selo', t.numero)).join('')
      + (temporadas.length > mostrar.length ? '<b>+' + (temporadas.length - mostrar.length) + '</b>' : '') + '</div>';
  }
  const leque = (melhor) => '<div class="retro-leque entra" style="--i:3" aria-hidden="true"><i class="r-linho"></i><i class="r-prata"></i><i class="r-' + (melhor || 'bronze') + '"></i></div>';

  // os gêneros: uma barra só, dividida, e a legenda com a porcentagem de cada um
  const DE_GENERO = { 'Lei': 'Lei', 'Históricos': 'livros históricos', 'Poéticos e de sabedoria': 'livros poéticos e de sabedoria', 'Profetas': 'Profetas',
    'Evangelhos': 'Evangelhos', 'Atos': 'Atos', 'Cartas': 'Cartas', 'Apocalipse': 'Apocalipse' };
  // as cores dos gráficos: 8 por estilo e por fundo (--r-c0 a --r-c7, no .css), bem distintas entre si
  const tom = (i) => 'var(--r-c' + (i % 8) + ')';
  const porcento = (n, total) => Math.max(1, Math.round((n / total) * 100)) + '%';
  function blocosDeGenero(generos, total) {
    return '<div class="retro-pilha entra" style="--i:3"><div class="retro-pilha-barra" aria-hidden="true">'
      + generos.map((g, i) => '<i style="flex:' + g.capitulos + '; background:' + tom(i) + '"></i>').join('') + '</div><ul class="retro-legenda">'
      + generos.map((g, i) => '<li><i aria-hidden="true" style="background:' + tom(i) + '"></i>' + CC.esc(g.nome) + '<b>' + porcento(g.capitulos, total) + '</b></li>').join('') + '</ul></div>';
  }
  // os lugares: uma pizza em SVG (fatias com um fio da cor do fundo entre elas) e a legenda ao lado
  function pizza(regioes, total) {
    let soma = 0;
    const ponto = (f) => [Math.sin(f * 2 * Math.PI).toFixed(4), (-Math.cos(f * 2 * Math.PI)).toFixed(4)].join(' ');
    const fatias = regioes.length === 1 ? '<circle r="1" fill="' + tom(0) + '"/>' : regioes.map((r, i) => {
      const de = soma / total;
      soma += r.capitulos;
      const ate = soma / total;
      return '<path d="M0 0L' + ponto(de) + 'A1 1 0 ' + (ate - de > 0.5 ? 1 : 0) + ' 1 ' + ponto(ate) + 'Z" fill="' + tom(i) + '"/>';
    }).join('');
    return '<div class="retro-pizza entra" style="--i:3"><svg viewBox="-1.02 -1.02 2.04 2.04" aria-hidden="true">' + fatias + '</svg><ul class="retro-legenda">'
      + regioes.map((r, i) => '<li><i aria-hidden="true" style="background:' + tom(i) + '"></i>' + CC.esc(r.nome) + '<b>' + porcento(r.capitulos, total) + '</b></li>').join('') + '</ul></div>';
  }
  const listaDePessoas = (pessoas) => '<ol class="retro-pessoas entra" style="--i:3">'
    + pessoas.map((p) => '<li><span>' + CC.esc(p.nome) + '</span><i style="--f:' + (p.capitulos / pessoas[0].capitulos).toFixed(3) + '" aria-hidden="true"></i><b>' + numero(p.capitulos) + '<span class="so-leitor"> ' + plural(p.capitulos, 'capítulo', 'capítulos') + '</span></b></li>').join('') + '</ol>';
  // as capas: um retângulo com a cor do gênero e a sigla do livro; embaixo, a lista com o nome
  // inteiro e os capítulos (o nome inteiro não cabe numa capa estreita: "Deuteronômio")
  function capas(livros) {
    const ordem = (CC.LIVROS || []).map(([l]) => l);
    const sigla = (l) => ((CC.LIVROS || []).find(([x]) => x === l) || [l, 0, l])[2];
    const genero = (l) => CC.RETRO_DADOS.GENEROS.findIndex(([, de, ate]) => ordem.indexOf(l) >= ordem.indexOf(de) && ordem.indexOf(l) <= ordem.indexOf(ate));
    return '<div class="retro-capas entra" style="--i:3"><div class="fila" aria-hidden="true">'
      + livros.map((x, i) => '<span class="capa g-' + genero(x.livro) + '"><small>' + (i + 1) + '</small><b>' + CC.esc(sigla(x.livro)) + '</b></span>').join('') + '</div>'
      + '<ol>' + livros.map((x) => '<li><b>' + CC.esc(x.livro) + '</b><span>' + CC.plural(x.capitulos, 'capítulo', 'capítulos') + '</span></li>').join('') + '</ol></div>';
  }
  const juntar = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '');

  // A lista de cartões de um ano (só os que têm o que mostrar). Cada um: { id, fundo, rotulo
  // (o pequeno, no alto), valor, legenda, desenho, frases[] }.
  function cartoes(m, cels, ano, ate) {
    const c = [];
    const tem = m.diasComAPalavra > 0;
    c.push({ id: 'abertura', fundo: 'grafite', rotulo: 'Seu ano na Palavra', valor: String(ano), ano: true,
      legenda: tem ? (ate ? 'Até hoje. ' : '') + 'Contado no seu aparelho. Só você vê.' : 'Em ' + ano + ' ainda não há leitura marcada. O plano continua de onde você está.',
      frases: tem ? ['Toque para seguir.'] : [] });
    if (tem) {
      const f = [];
      if (m.primeiroDia) f.push('O primeiro foi ' + dataPorExtenso(m.primeiroDia) + '.');
      if (m.semanas) f.push(CC.plural(m.semanas, 'semana teve', 'semanas tiveram') + ' 5 dias ou mais.');
      c.push({ id: 'dias', fundo: 'salvia', rotulo: 'Dias com a Palavra', valor: numero(m.diasComAPalavra),
        legenda: plural(m.diasComAPalavra, 'dia com a Palavra em ', 'dias com a Palavra em ') + ano, desenho: m.diasComAPalavra >= DATAS_NO_MAPA ? mapaDoAno(m) : '', frases: f });
      if (m.porMes.filter(Boolean).length > 1) {
        c.push({ id: 'mes', fundo: 'oliva', rotulo: 'O mês com mais leitura', valor: numero(m.diasNoMes),
          legenda: plural(m.diasNoMes, 'dia em ', 'dias em ') + MESES[m.mes], desenho: barras(m.porMes, MESES.map((x) => x[0].toUpperCase()), m.mes), frases: [] });
      }
      if (m.diaDaSemana >= 0) {
        const numa = (m.diaDaSemana === 0 || m.diaDaSemana === 6 ? 'num ' : 'numa ') + DIAS_DA_SEMANA[m.diaDaSemana];
        c.push({ id: 'semana', fundo: 'palido', rotulo: 'O dia da semana', valor: numero(m.diasNoDiaDaSemana),
          legenda: 'dias de leitura ' + numa, desenho: barras(m.porDiaDaSemana, DIAS_CURTOS, m.diaDaSemana),
          frases: ['Foi o dia da semana em que você mais leu.'] });
      }
      if (m.maiorSequencia > 1) {
        c.push({ id: 'sequencia', fundo: 'chama', rotulo: 'A maior sequência', valor: numero(m.maiorSequencia),
          legenda: 'dias seguidos', desenho: CHAMA, frases: ['Contada como a chama conta, com os escudos.'] });
      }
    }
    if (m.diasDoPlano) {
      const parte = Math.floor((m.diasDoPlano / m.totalDoPlano) * 100);
      const f = [];
      if (parte >= 1) f.push('Você percorreu ' + parte + '% do plano.');
      if (m.naBiblia) f.push(m.naBiblia === 1 ? '1 deles foi lido na sua própria Bíblia.' : m.naBiblia + ' deles foram lidos na sua própria Bíblia.');
      c.push({ id: 'plano', fundo: 'grafite', rotulo: 'O plano', valor: numero(m.diasDoPlano), legenda: plural(m.diasDoPlano, 'dia do plano lido', 'dias do plano lidos'), desenho: trechoDoPlano(m), frases: f });
    }
    if (m.capitulos) {
      c.push({ id: 'capitulos', fundo: 'salvia', rotulo: 'Capítulos', valor: numero(m.capitulos), legenda: plural(m.capitulos, 'capítulo lido', 'capítulos lidos'), desenho: LIVRO_ABERTO,
        frases: m.minutos ? ['Cerca de ' + tempoDeLeitura(m.minutos) + ' de leitura, pela estimativa de cada dia.'] : [] });
    }
    const maisLido = m.livroMaisLido ? m.livroMaisLido.livro : '';
    if (m.capitulosDoAno) {
      const pc = (n) => Math.max(1, Math.round((n / m.capitulosDoAno) * 100)) + '%';
      const g = ordenar(m.generos)[0];
      c.push({ id: 'generos', fundo: 'palido', rotulo: 'Gêneros da Bíblia', valor: pc(g.capitulos), legenda: 'dos capítulos foram de ' + DE_GENERO[g.nome],
        desenho: blocosDeGenero(m.generos, m.capitulosDoAno), frases: [m.generos.length === 1 ? 'Um gênero só neste ano.' : CC.plural(m.generos.length, 'gênero', 'gêneros') + ' da Bíblia no seu ano.'] });
      c.push({ id: 'livros-do-ano', fundo: 'grafite', rotulo: 'Os livros do ano', valor: numero(m.livrosAbertos), legenda: plural(m.livrosAbertos, 'livro aberto no ano', 'livros abertos no ano'),
        desenho: capas(m.livrosDoAno), frases: [m.livrosDoAno.length === 1 ? 'Por capítulos lidos.' : 'Os ' + m.livrosDoAno.length + ' com mais capítulos lidos.'] });
    }
    if (m.livros.length) {
      c.push({ id: 'livros', fundo: 'oliva', rotulo: 'Livros terminados', valor: numero(m.livros.length), legenda: plural(m.livros.length, 'livro terminado', 'livros terminados'), desenho: lombadas(m.livros, maisLido),
        frases: [m.livros.length === 1 ? 'Todos os dias do plano dele lidos.' : 'Todos os dias do plano de cada um lidos.'] });
    }
    if (m.temporadas.length) {
      const ultima = m.temporadas[m.temporadas.length - 1];
      c.push({ id: 'temporadas', fundo: 'grafite', rotulo: 'Temporadas', valor: numero(m.temporadas.length), legenda: plural(m.temporadas.length, 'temporada concluída', 'temporadas concluídas'), desenho: selos(m.temporadas),
        frases: [(m.temporadas.length === 1 ? 'Foi ' : 'A última foi ') + ultima.titulo + ', com o selo ' + ultima.selo + '.'] });
    }
    if (m.regioes.length) {
      const r = m.regioes[0];
      c.push({ id: 'lugares', fundo: 'salvia', rotulo: 'Onde as histórias se passam', valor: numero(m.regioes.length), legenda: plural(m.regioes.length, 'região', 'regiões'),
        desenho: pizza(m.regioes, m.capitulosComRegiao),
        frases: ['A maior parte do que você leu se passa em ' + r.nome + '.', 'Pela região onde se passa a maior parte de cada livro; nas cartas, onde estavam os que receberam.'] });
    }
    if (m.pessoas.length) {
      const p = m.pessoas[0];
      c.push({ id: 'pessoas', fundo: 'oliva', rotulo: 'Personagens do ano', valor: numero(p.capitulos), legenda: plural(p.capitulos, 'capítulo com ', 'capítulos com ') + p.nome,
        desenho: listaDePessoas(m.pessoas), frases: ['Pelos capítulos onde a história de cada um aparece.'] });
    }
    if (m.autor) {
      const a = m.autor;
      c.push({ id: 'autor', fundo: 'grafite', rotulo: 'Autor do ano', valor: numero(a.capitulos), legenda: plural(a.capitulos, 'capítulo escrito por ', 'capítulos escritos por ') + a.nome,
        desenho: '<span class="retro-inicial entra" style="--i:3" aria-hidden="true">' + CC.esc(a.nome[0]) + '</span>',
        frases: ['Pela tradição: ' + juntar(a.livros) + '.', 'Livros de autoria incerta ficam fora desta conta.'] });
    }
    if (m.cartas.copias) {
      const k = m.cartas;
      const f = [];
      if (k.novas && k.novas < k.copias) f.push(CC.plural(k.novas, 'delas era nova', 'delas eram novas') + ' para você.');
      if (k.melhor) f.push('A versão mais alta foi ' + NOME_RARIDADE[k.melhor] + '.');
      c.push({ id: 'cartas', fundo: 'palido', rotulo: 'Álbum', valor: numero(k.copias), legenda: k.novas === k.copias ? plural(k.copias, 'carta nova no álbum', 'cartas novas no álbum') : plural(k.copias, 'carta no álbum', 'cartas no álbum'), desenho: leque(k.melhor), frases: f });
    }
    if (m.versiculos || m.anotacoes) {
      const f = [];
      if (m.versiculos && m.anotacoes) f.push('E ' + CC.plural(m.anotacoes, 'anotação escrita', 'anotações escritas') + '.');
      c.push(m.versiculos
        ? { id: 'versiculos', fundo: 'salvia', rotulo: 'Versículos', valor: numero(m.versiculos), legenda: plural(m.versiculos, 'versículo marcado', 'versículos marcados'),
          desenho: '<p class="retro-ref entra" style="--i:3"><mark>' + CC.esc(m.primeiroVersiculo) + '</mark></p>', frases: [m.versiculos === 1 ? 'Foi o versículo que você marcou no ano.' : 'Foi o primeiro que você marcou no ano.'].concat(f) }
        : { id: 'versiculos', fundo: 'salvia', rotulo: 'Anotações', valor: numero(m.anotacoes), legenda: plural(m.anotacoes, 'anotação escrita', 'anotações escritas'), frases: ['Elas continuam só com você.'] });
    }
    for (const cel of cels) {
      const a = cel.anoDaCelula;
      if (a.poucos) {
        c.push({ id: 'celula', celula: cel, fundo: 'oliva', rotulo: 'O ano da célula', titulo: cel.titulo, valor: '', legenda: '',
          frases: ['O ano da célula aparece quando ela tem 3 pessoas ou mais, para que ninguém seja reconhecido pelos números.'] });
      } else {
        c.push({ id: 'celula', celula: cel, fundo: 'oliva', rotulo: 'O ano da célula', titulo: cel.titulo, valor: numero(a.diasLidos), legenda: plural(a.diasLidos, 'dia do plano lido, somando todos', 'dias do plano lidos, somando todos'),
          numeros: linhasDaCelula(a).slice(1), frases: ['Somados, sem nomes. ' + CC.plural(a.pessoas, 'pessoa conta', 'pessoas contam') + ' hoje.'] });
      }
    }
    if (tem) c.push({ id: 'encerramento', fundo: 'palido', rotulo: 'Para levar', valor: '', pergunta: 'Qual foi o livro que mais falou com você em ' + ano + '?', legenda: '', frases: [] });
    if (tem) c.push({ id: 'resumo', fundo: 'grafite', rotulo: ano + ' na Palavra', valor: '', legenda: '', numeros: linhasMinhas(m).slice(0, 6), frases: [] });
    return c;
  }

  // O enfeite de cada cartão, desenhado aqui (nada baixado): as linhas finas e curvas do Papel antigo
  // e o rabisco à mão da Noite. Cada estilo mostra só o seu (retrospectiva.css).
  const ENFEITES = {
    ondas: ['M-10 128C80 96 150 160 240 126S360 92 400 118', 'M-10 142C90 112 160 176 250 140S370 106 400 134', 'M-10 760C70 730 160 790 250 754S360 724 400 748'],
    rabisco: ['M300 92c22-14 52-8 56 12s-22 34-46 30-34-20-22-34c14-16 46-18 62-6', 'M24 790c40 8 90-10 130-2s70 14 100 4', 'M338 742l4 12 12 2-10 7 3 12-9-8-10 6 4-11-9-8 12-1z'],
  };
  const ENFEITE = '<svg class="retro-enfeite" viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">'
    + Object.entries(ENFEITES).map(([g, ds]) => '<g class="' + g + '">' + ds.map((d) => '<path d="' + d + '"/>').join('') + '</g>').join('') + '</svg>';
  // Os estilos: "Sálvia" (o do app, o primeiro), "Papel antigo" (bege e café, papel com grão, linhas
  // curvas, o ano listrado) e "Noite" (preto de papel amassado, letra condensada, etiquetas brancas, o
  // ano em contorno). A escolha e o "mostrar meu @" ficam neste aparelho (localStorage).
  const ESTILOS = [['salvia', 'Sálvia'], ['papel', 'Papel antigo'], ['noite', 'Noite']];
  const FORMATOS = [['story', 'Story 9:16'], ['post', 'Post 4:5']];
  const guardado = (chave) => { try { return localStorage.getItem(chave); } catch (e) { return null; } };
  const guardar = (chave, valor) => { try { localStorage.setItem(chave, valor); } catch (e) { /* sem armazenamento: vale só agora */ } };
  const estiloGuardado = () => { const v = guardado('cc.retro.estilo'); return ESTILOS.some(([id]) => id === v) ? v : 'salvia'; };
  // o @ é o usuário da conta; sem conta, não há @ e a opção nem aparece
  const meuArroba = () => (CC.quem && CC.quem.usuario ? String(CC.quem.usuario) : '');
  const mostrarArroba = () => !!meuArroba() && guardado('cc.retro.arroba') !== '0';
  const ajustes = () => '<div class="retro-ajustes entra" style="--i:5"><div role="group" aria-label="Estilo">'
    + ESTILOS.map(([id, nome]) => '<button type="button" data-retro-estilo="' + id + '" aria-pressed="false">' + nome + '</button>').join('') + '</div>'
    + (meuArroba() ? '<label><input type="checkbox" data-retro-arroba> Mostrar meu @</label>' : '') + '</div>';

  function cartaoHtml(k, i, total) {
    const idTitulo = 'retro-t-' + i;
    const numeros = (ls, dado) => '<div class="retro-numeros entra" style="--i:2">' + ls.map(([v, r, d]) => '<div ' + dado + d + '><b>' + v + '</b><span>' + CC.esc(r) + '</span></div>').join('') + '</div>';
    let corpo = ENFEITE + '<p class="retro-rotulo entra" style="--i:0"><span class="retro-etiqueta">' + CC.esc(k.rotulo) + '</span>' + (k.titulo ? '<span class="titulo">' + CC.esc(k.titulo) + '</span>' : '') + '</p>';
    if (k.pergunta) {
      corpo += '<h2 class="retro-pergunta entra" style="--i:1" id="' + idTitulo + '">' + CC.esc(k.pergunta) + '</h2>';
    } else if (k.valor) {
      corpo += '<h2 class="retro-valor entra' + (k.ano ? ' ano' : '') + '" style="--i:1" id="' + idTitulo + '"><b>' + k.valor + '</b>'
        + (k.legenda ? '<span>' + CC.esc(k.legenda) + '</span>' : '') + '</h2>';
    } else {
      corpo += '<h2 class="retro-so-leitor so-leitor" id="' + idTitulo + '">' + CC.esc(k.rotulo + (k.titulo ? ', ' + k.titulo : '')) + '</h2>';
    }
    if (k.id === 'resumo') corpo += numeros(k.numeros, 'data-meu-');
    if (k.id === 'celula' && k.numeros) corpo += numeros(k.numeros, 'data-celula-');
    if (k.desenho) corpo += k.desenho;
    corpo += k.frases.map((t, j) => '<p class="retro-frase entra" style="--i:' + (4 + j) + '">' + CC.esc(t) + '</p>').join('');
    if (k.id === 'celula' && k.numeros) corpo += '<button class="retro-botao entra" style="--i:6" data-story-celula="' + CC.esc(k.celula.id) + '">' + CC.ico('compartilhar') + 'Imagem para o story</button>';
    if (k.id === 'abertura') corpo += ajustes();
    if (k.id === 'resumo') {
      // fase 6: o carrossel inteiro (uma imagem por cartão, no estilo escolhido), em story ou post
      corpo += '<div class="retro-ajustes entra" style="--i:4"><div role="group" aria-label="Formato das imagens">'
        + FORMATOS.map(([id, nome]) => '<button type="button" data-retro-formato="' + id + '" aria-pressed="false">' + nome + '</button>').join('') + '</div></div>'
        + '<div class="retro-acoes entra" style="--i:5"><button class="retro-botao" data-retro-tudo>' + CC.ico('compartilhar') + 'Compartilhar tudo</button>'
        + '<button class="retro-botao contorno" data-story-meu>Só o resumo</button>'
        + '<button class="retro-botao contorno" data-retro-de-novo>Ver de novo</button></div>';
    }
    const dado = k.id === 'celula' ? ' data-ano-celula="' + CC.esc(k.celula.id) + '"' : k.id === 'abertura' && !k.frases.length ? ' data-ano-vazio' : '';
    return '<section class="retro-cartao fundo-' + k.fundo + '" data-cartao="' + k.id + '"' + dado + ' tabindex="-1" role="group" aria-roledescription="cartão"'
      + ' aria-labelledby="' + idTitulo + '" aria-label="' + (i + 1) + ' de ' + total + '" hidden>' + corpo + '</section>';
  }

  let lembrar = { chave: '', pos: 0 };
  function tela(raiz) {
    const hoje = CC.hojeIso();
    const naEpoca = anoDaRetrospectiva(hoje);
    const ano = naEpoca || Number(hoje.slice(0, 4));
    const m = meuAno(ano);
    const ate = naEpoca && String(naEpoca) !== hoje.slice(0, 4) ? '' : ', até hoje';
    const cels = (CC.minhasCelulas ? CC.minhasCelulas() : []).filter((c) => c.anoDaCelula && c.anoDaCelula.ano === ano);
    const lista = cartoes(m, cels, ano, ate);
    // um redesenho (o progresso que chega do servidor) mantém o cartão em que a pessoa está
    const chave = location.hash + '|' + ano;
    const continua = !!raiz.querySelector('[data-retro]') && lembrar.chave === chave;
    let pos = continua ? Math.min(lembrar.pos, lista.length - 1) : 0;
    raiz.innerHTML = '<div class="retro" data-retro data-meu-ano="' + ano + '" role="region" aria-label="Seu ano na Palavra ' + ano + '">'
      + '<p class="retro-arroba" data-retro-mostra-arroba>@' + CC.esc(meuArroba()) + '</p>'
      + '<div class="retro-progresso" data-progresso aria-hidden="true">' + lista.map(() => '<i></i>').join('') + '</div>'
      + '<button class="retro-fechar" data-fechar aria-label="Fechar">' + CC.ico('fechar') + '</button>'
      + '<button class="retro-toque anterior" data-anterior aria-label="Cartão anterior"></button>'
      + '<button class="retro-toque proximo" data-proximo aria-label="Próximo cartão"></button>'
      + lista.map((k, i) => cartaoHtml(k, i, lista.length)).join('')
      + '<p class="so-leitor" aria-live="polite" data-retro-aviso></p></div>';
    const el = raiz.querySelector('[data-retro]');
    const secoes = [...el.querySelectorAll('.retro-cartao')];
    const marcas = [...el.querySelectorAll('[data-progresso] i')];
    const aviso = el.querySelector('[data-retro-aviso]');
    const aplicarAjustes = () => {
      const estilo = estiloGuardado();
      el.dataset.estilo = estilo;
      el.querySelectorAll('[data-retro-estilo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.retroEstilo === estilo)));
      const com = mostrarArroba();
      el.querySelector('[data-retro-mostra-arroba]').hidden = !com;
      el.querySelectorAll('[data-retro-arroba]').forEach((x) => { x.checked = com; });
    };
    el.querySelectorAll('[data-retro-estilo]').forEach((b) => { b.onclick = () => { guardar('cc.retro.estilo', b.dataset.retroEstilo); aplicarAjustes(); }; });
    el.querySelectorAll('[data-retro-arroba]').forEach((x) => { x.onchange = () => { guardar('cc.retro.arroba', x.checked ? '1' : '0'); aplicarAjustes(); }; });
    aplicarAjustes();
    const mostrar = (n, focar) => {
      pos = Math.max(0, Math.min(lista.length - 1, n));
      lembrar = { chave, pos };
      secoes.forEach((s, i) => { s.hidden = i !== pos; s.classList.toggle('ativo', i === pos); });
      marcas.forEach((b, i) => { b.classList.toggle('feito', i <= pos); b.classList.toggle('atual', i === pos); });
      el.dataset.fundo = lista[pos].fundo;
      el.dataset.pos = pos;
      el.querySelector('[data-anterior]').disabled = pos === 0;
      el.querySelector('[data-proximo]').disabled = pos === lista.length - 1;
      aviso.textContent = 'Cartão ' + (pos + 1) + ' de ' + lista.length;
      if (focar) secoes[pos].focus({ preventScroll: true });
    };
    el.querySelector('[data-anterior]').onclick = () => mostrar(pos - 1, true);
    el.querySelector('[data-proximo]').onclick = () => mostrar(pos + 1, true);
    el.querySelector('[data-fechar]').onclick = () => {
      if (CC.anteriorNaPilha && CC.anteriorNaPilha()) history.back();
      else location.hash = '#/perfil';
    };
    const teclas = (ev) => {
      if (!document.body.contains(el)) { document.removeEventListener('keydown', teclas); return; }
      if (ev.key === 'ArrowRight') { ev.preventDefault(); mostrar(pos + 1, true); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); mostrar(pos - 1, true); }
      else if (ev.key === 'Escape') el.querySelector('[data-fechar]').click();
    };
    document.addEventListener('keydown', teclas);
    const formatoGuardado = () => (guardado('cc.retro.formato') === 'post' ? 'post' : 'story');
    const marcarFormato = () => el.querySelectorAll('[data-retro-formato]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.retroFormato === formatoGuardado())));
    el.querySelectorAll('[data-retro-formato]').forEach((b) => { b.onclick = () => { guardar('cc.retro.formato', b.dataset.retroFormato); marcarFormato(); }; });
    marcarFormato();
    const tudo = el.querySelector('[data-retro-tudo]');
    if (tudo) {
      tudo.onclick = () => CC.ocupado(tudo, () => CC.retrospectiva.exportar.compartilharTudo({ el, lista, m, ano, formato: formatoGuardado() })
        .catch(() => { CC.avisar('Não consegui gerar as imagens agora.'); return 'falhou'; }));
    }
    const deNovo = el.querySelector('[data-retro-de-novo]');
    if (deNovo) deNovo.onclick = () => mostrar(0, true);
    const meu = el.querySelector('[data-story-meu]');
    if (meu) meu.onclick = () => compartilhar(dadosMeus(m), 'geracao-eleita-meu-ano-' + ano + '.png', 'Meu ano na Palavra, no Geração Eleita.');
    el.querySelectorAll('[data-story-celula]').forEach((b) => {
      const c = cels.find((x) => x.id === b.dataset.storyCelula);
      b.onclick = () => compartilhar(dadosDaCelula(c, ano), 'geracao-eleita-ano-da-celula-' + ano + '.png', 'O ano da nossa célula, no Geração Eleita.');
    });
    mostrar(pos, !continua);
  }

  CC.retrospectivaTela = tela;
  CC.retrospectiva = { ESTILOS, ENFEITES, MESES, DIAS_CURTOS, NOME_RARIDADE, estiloGuardado, mostrarArroba, meuArroba, guardado, guardar, anoDaRetrospectiva, meuAno, linhasMinhas, linhasDaCelula, numerosDoStory, dadosMeus, dadosDaCelula, cartoes, desenharAno };
})(window.CC);
