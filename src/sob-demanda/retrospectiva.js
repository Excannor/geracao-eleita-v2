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
    return {
      ano, ate, diasComAPalavra: datas.length, diasDoPlano: diasDoPlano.length, totalDoPlano: D.plano.length, capitulos, minutos, naBiblia,
      semanas: completas, livros, temporadas, mes, diasNoMes: maior, porMes, datas, primeiroDia: datas[0] || '',
      diaDaSemana, diasNoDiaDaSemana: diaDaSemana >= 0 ? topoSemana : 0, livroMaisLido,
      maiorSequencia: datas.length ? maiorSequenciaNoAno(ano, e, ate) : 0,
      cartas, versiculos: marcas.length, primeiroVersiculo: marcas.length ? marcas[0][0].replace(':', '.') : '', anotacoes,
    };
  }

  // ---------- as imagens para story ----------
  // As duas no mesmo desenho: o fundo grafite das imagens do app, o título, o ano grande em sálvia e
  // até 4 números, um por linha, dentro da área segura do Instagram.
  function desenharAno(ctx, { titulo, sub, ano, linhas }) {
    const S = CC.story;
    const { L, A, SEGURA } = S;
    ctx.fillStyle = '#1b1c1a';
    ctx.fillRect(0, 0, L, A);
    const brilho = ctx.createRadialGradient(L / 2, SEGURA + 360, 0, L / 2, SEGURA + 360, 700);
    brilho.addColorStop(0, 'rgba(200,218,140,.16)');
    brilho.addColorStop(1, 'rgba(200,218,140,0)');
    ctx.fillStyle = brilho;
    ctx.fillRect(0, 0, L, A);
    let y = SEGURA + 110;
    // o título pode ser longo ("O ano da Célula Videira"): encolhe para caber em 920px
    let t = 64;
    ctx.font = S.Mn(800, t);
    while (ctx.measureText(titulo).width > 920 && t > 36) { t -= 2; ctx.font = S.Mn(800, t); }
    S.escrever(ctx, titulo, L / 2, y, S.Mn(800, t), '#eef0ea');
    if (sub) { y += 64; S.escrever(ctx, sub, L / 2, y, S.Mn(700, 44), '#a4a99d'); }
    y += sub ? 210 : 250;
    S.escrever(ctx, String(ano), L / 2, y, S.Mn(800, 230), '#c9d98f', { espaco: -6 });
    y += 180;
    for (const [valor, rotulo] of linhas.slice(0, 4)) {
      S.escrever(ctx, valor, L / 2, y, S.Mn(800, 120), '#eef0ea', { espaco: -3 });
      y += 66;
      S.escrever(ctx, rotulo, L / 2, y, S.Mn(700, 42), '#a4a99d');
      y += 140;
    }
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
  // O que o ano teve, em frases curtas, só com o que existe (nada sobre o que faltou).
  const dataPorExtenso = (d) => (d.slice(8) === '01' ? '1º' : String(Number(d.slice(8)))) + ' de ' + MESES[Number(d.slice(5, 7)) - 1];
  function frasesMinhas(m) {
    const f = [];
    if (m.primeiroDia) f.push(['primeiro-dia', 'O primeiro dia com a Palavra em ' + m.ano + ' foi ' + dataPorExtenso(m.primeiroDia) + '.']);
    if (m.mes >= 0) f.push(['mes', 'O mês com mais dias com a Palavra foi ' + MESES[m.mes] + ', com ' + CC.plural(m.diasNoMes, 'dia', 'dias') + '.']);
    if (m.diaDaSemana >= 0) {
      const artigo = m.diaDaSemana === 0 || m.diaDaSemana === 6 ? 'o ' : 'a ';
      f.push(['dia-da-semana', 'O dia da semana em que você mais leu foi ' + artigo + DIAS_DA_SEMANA[m.diaDaSemana] + ', com ' + CC.plural(m.diasNoDiaDaSemana, 'dia', 'dias') + '.']);
    }
    if (m.livroMaisLido) f.push(['livro-mais-lido', 'O livro que você mais leu foi ' + m.livroMaisLido.livro + ', com ' + CC.plural(m.livroMaisLido.capitulos, 'capítulo', 'capítulos') + '.']);
    const parte = Math.floor((m.diasDoPlano / m.totalDoPlano) * 100);
    if (parte >= 1) f.push(['plano', 'Neste ano você percorreu ' + parte + '% do plano.']);
    if (m.naBiblia) f.push(['na-biblia', m.naBiblia === 1 ? '1 desses dias foi lido na sua própria Bíblia.' : m.naBiblia + ' desses dias foram lidos na sua própria Bíblia.']);
    const c = m.cartas;
    if (c.copias === 1) f.push(['cartas', c.novas ? 'Entrou 1 carta nova no seu álbum.' : 'Entrou 1 carta no seu álbum.']);
    else if (c.copias) {
      f.push(['cartas', 'Entraram ' + c.copias + ' cartas' + (c.novas === c.copias ? ' novas no seu álbum.' : ' no seu álbum' + (c.novas ? ', ' + c.novas + plural(c.novas, ' delas nova.', ' delas novas.') : '.'))]);
    }
    if (m.versiculos) f.push(['versiculos', m.versiculos === 1 ? 'Você marcou 1 versículo: ' + m.primeiroVersiculo + '.' : 'Você marcou ' + m.versiculos + ' versículos. O primeiro foi ' + m.primeiroVersiculo + '.']);
    if (m.anotacoes) f.push(['anotacoes', 'Você escreveu ' + CC.plural(m.anotacoes, 'anotação', 'anotações') + '.']);
    return f;
  }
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

  function tela(raiz) {
    const hoje = CC.hojeIso();
    const naEpoca = anoDaRetrospectiva(hoje);
    const ano = naEpoca || Number(hoje.slice(0, 4));
    const m = meuAno(ano);
    const ate = naEpoca && String(naEpoca) !== hoje.slice(0, 4) ? '' : ', até hoje';
    const minhas = linhasMinhas(m);
    const cels = (CC.minhasCelulas ? CC.minhasCelulas() : []).filter((c) => c.anoDaCelula && c.anoDaCelula.ano === ano);
    const celula = (c) => {
      const a = c.anoDaCelula;
      if (a.poucos) {
        return '<section class="bloco-ano" data-ano-celula="' + CC.esc(c.id) + '"><h2>O ano da célula</h2><p class="nome-celula-ano">' + CC.esc(c.titulo) + '</p>'
          + '<p class="passo-dica">O ano da célula aparece quando ela tem 3 pessoas ou mais, para que ninguém seja reconhecido pelos números.</p></section>';
      }
      const ls = linhasDaCelula(a);
      return '<section class="bloco-ano" data-ano-celula="' + CC.esc(c.id) + '"><h2>O ano da célula</h2><p class="nome-celula-ano">' + CC.esc(c.titulo) + '</p>'
        + '<p class="passo-dica">Os números da célula em ' + ano + ', somados, sem nomes. ' + CC.plural(a.pessoas, 'pessoa conta', 'pessoas contam') + ' hoje.</p>'
        + '<div class="numeros-ano">' + ls.map(([v, r, d]) => linha(v, r, 'data-celula-' + d)).join('') + '</div>'
        + '<button class="botao contorno" data-story-celula="' + CC.esc(c.id) + '">' + CC.ico('compartilhar') + 'Imagem para o story</button></section>';
    };
    raiz.innerHTML = '<div class="folha-perfil titulo-frase">' + CC.botaoVoltar('Perfil') + '<h1>Seu ano na Palavra</h1>'
      + '<p class="passo-dica">' + ano + ate + '. Só você vê esta parte: ela é contada no seu aparelho.</p></div>'
      + '<section class="bloco-ano" data-meu-ano="' + ano + '">'
      + (minhas.length
        ? '<div class="numeros-ano">' + minhas.map(([v, r, d]) => linha(v, r, 'data-meu-' + d)).join('') + '</div>'
          + '<ul class="frases-ano" data-frases-ano>' + frasesMinhas(m).map(([d, t]) => '<li data-frase-' + d + '>' + CC.esc(t) + '</li>').join('') + '</ul>'
          + (m.livros.length ? '<p class="lista-ano" data-livros-ano>' + plural(m.livros.length, 'Livro terminado: ', 'Livros terminados: ') + CC.esc(m.livros.join(', ')) + '.</p>' : '')
          + '<button class="botao contorno" data-story-meu>' + CC.ico('compartilhar') + 'Imagem para o story</button>'
        : '<p class="passo-dica" data-ano-vazio>Em ' + ano + ' ainda não há leitura marcada. O plano continua de onde você está.</p>')
      + '</section>'
      + cels.map(celula).join('');
    CC.ligarVoltarDoTopo(raiz);
    const meu = raiz.querySelector('[data-story-meu]');
    if (meu) meu.onclick = () => compartilhar({ titulo: 'Meu ano na Palavra', ano, linhas: minhas }, 'geracao-eleita-meu-ano-' + ano + '.png', 'Meu ano na Palavra, no Geração Eleita.');
    raiz.querySelectorAll('[data-story-celula]').forEach((b) => {
      const c = cels.find((x) => x.id === b.dataset.storyCelula);
      b.onclick = () => compartilhar({ titulo: 'O ano da célula', sub: c.titulo, ano, linhas: linhasDaCelula(c.anoDaCelula) }, 'geracao-eleita-ano-da-celula-' + ano + '.png', 'O ano da nossa célula, no Geração Eleita.');
    });
  }

  CC.retrospectivaTela = tela;
  CC.retrospectiva = { anoDaRetrospectiva, meuAno, linhasMinhas, frasesMinhas, linhasDaCelula, desenharAno };
})(window.CC);
