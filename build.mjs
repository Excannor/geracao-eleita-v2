// Monta o aplicativo em dist/: um index.html autocontido (funciona offline, num arquivo só)
// e, ao lado, o que o torna instalável quando servido: manifesto, ícones e service worker.
// Uso: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { copyFileSync } from 'node:fs';
import { montarAbertura } from './ferramentas/abertura.mjs';
import { lerCatalogo, validarCatalogo, esqueletoDoCatalogo } from './ferramentas/cartas-catalogo.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const src = (...p) => join(AQUI, 'src', ...p);
const dist = (...p) => join(AQUI, 'dist', ...p);

let dados = readFileSync(join(AQUI, 'conteudo', 'conteudo.json'), 'utf8');
const conteudo = JSON.parse(dados);
console.log('conteúdo:', conteudo.totalNotas, 'notas ·', conteudo.plano.length, 'dias ·',
  conteudo.unidades.length, 'unidades');

// O Conhecer Jesus (14 dias) e as perguntas honestas nascem em arquivos à parte, prontos e
// revisados por fora: aqui só entram debaixo de uma chave nova, para o app ler tudo como
// CC.D.conhecer. "dados" é regravado porque é ele, e não "conteudo", que vira o hash e o
// arquivo publicado logo abaixo.
const conhecer = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'conhecer.json'), 'utf8'));
const perguntasHonestas = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'perguntas-honestas.json'), 'utf8'));
conteudo.conhecer = { ...conhecer, perguntas: perguntasHonestas };
// O que a pessoa vê antes de ler nos primeiros dias (o mapa da história, o contexto do dia, o
// "procure", o gancho de amanhã e os guias dos trechos de lista): CC.D.primeirosDias.
conteudo.primeirosDias = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'primeiros-dias.json'), 'utf8'));
// As palavras de cada trecho na NBV, a tradução padrão: é daí que sai a estimativa de tempo
// honesta de cada dia (CC.minutosDoDia, a 200 palavras por minuto). "Cerca de 10 min" no dia 2,
// que tem 5, fazia o segundo dia parecer tão pesado quanto o primeiro.
{
  const arquivoNbv = join(AQUI, 'conteudo', 'biblias', 'nbv.json');
  const livros = existsSync(arquivoNbv) ? JSON.parse(readFileSync(arquivoNbv, 'utf8')).livros : null;
  if (livros) {
    for (const d of conteudo.plano) {
      for (const t of d.trechos || []) {
        let n = 0;
        for (let c = t.de; c <= t.ate; c++) for (const v of (livros[t.livro] || [])[c - 1] || []) n += String(v).split(/\s+/).filter(Boolean).length;
        t.palavras = n;
      }
    }
    // O Conhecer Jesus vai por versículo (cap, de, ate): a mesma conta, só dos versículos do trecho.
    for (const d of conteudo.conhecer.dias) {
      for (const t of d.trechos || []) {
        let n = 0;
        for (const v of ((livros[t.livro] || [])[t.cap - 1] || []).slice(t.de - 1, t.ate)) n += String(v).split(/\s+/).filter(Boolean).length;
        t.palavras = n;
      }
    }
  }
}
dados = JSON.stringify(conteudo);
console.log('conhecer jesus:', conteudo.conhecer.dias.length, 'dias ·', conteudo.conhecer.perguntas.length, 'perguntas honestas');
console.log('primeiros dias:', Object.keys(conteudo.primeirosDias.dias).length, 'dias com contexto ·', Object.keys(conteudo.primeirosDias.guias).length, 'guias de leitura');

// Os módulos do app são concatenados na ordem do nome do arquivo: 01 antes de 02.
const pastaApp = src('app');
// Os modelos de story com arte própria (01e-story-artes.js) ficam fora: vão num arquivo
// separado, pedido só na hora de gerar um story desses (veja "artes de story" mais abaixo).
const SO_SOB_DEMANDA = (f) => /story-artes\.js$/.test(f);
const modulos = readdirSync(pastaApp).filter((f) => f.endsWith('.js') && !SO_SOB_DEMANDA(f)).sort();
// O que é só para quem lê o fonte sai do app entregue (o index.html tem teto de 1 MB):
// - os comentários de linha inteira ("// ...", uns 80 KB) e os de bloco que começam numa
//   linha e terminam no fim de outra ("/* ... */"), a documentação do código;
// - o recuo do começo de cada linha e as linhas em branco: fora de um texto,
//   espaço no começo da linha não muda nada em JavaScript (a quebra de linha, que conta para
//   a inserção automática de ponto e vírgula, fica).
// Nada dentro de um texto entre crases de várias linhas muda (lá o recuo e a linha em branco
// são texto): a contagem de crases das linhas de código diz quando se está dentro de um, e
// um módulo que termine "dentro" de um texto para o build (a contagem se perdeu). Nenhuma
// linha do app termina em "\" (texto continuado na linha seguinte): o build confere.
// Os comentários de bloco, o recuo e as linhas em branco somavam 83 KB (o JS foi de 719 para
// 636 KB em 03/10/2026, e a folga do index.html de 42 para 123 KB, sem mudar o que a pessoa
// vê). A equivalência se prova com ferramentas/provar-enxugar.mjs (o acorn monta a árvore
// sintática do fonte e do enxugado e as compara; rode ao mexer aqui); a CSP não muda de regra, porque os hashes saem do index.html na subida.
const enxugarJs = (codigo, arquivo) => {
  let dentroDeCrases = false;
  let dentroDeBloco = false;
  const saida = [];
  for (const linha of codigo.split('\n')) {
    if (dentroDeBloco) {
      if (/\*\/\s*$/.test(linha)) dentroDeBloco = false;
      else if (linha.includes('*/')) throw new Error(arquivo + ': comentário de bloco que termina no meio de uma linha');
      continue;
    }
    if (!dentroDeCrases) {
      if (/^\s*\/\//.test(linha) || /^\s*$/.test(linha)) continue;
      if (/^\s*\/\*/.test(linha)) {
        const fim = linha.indexOf('*/', linha.indexOf('/*') + 2);
        if (fim < 0) { dentroDeBloco = true; continue; }
        if (/^\s*$/.test(linha.slice(fim + 2))) continue;
      }
      if (/\\$/.test(linha)) throw new Error(arquivo + ': linha que termina em "\\" (o enxugamento do build não a trata)');
    }
    saida.push(dentroDeCrases ? linha : linha.replace(/^\s+/, ''));
    if ((linha.match(/`/g) || []).length % 2) dentroDeCrases = !dentroDeCrases;
  }
  if (dentroDeCrases || dentroDeBloco) throw new Error(arquivo + ': a contagem de crases ou de comentários se perdeu no enxugamento');
  return saida.join('\n');
};
const js = modulos.map((f) => '/* ' + f + ' */\n' + enxugarJs(readFileSync(join(pastaApp, f), 'utf8'), f)).join('\n');
console.log('módulos:', modulos.join(', '));

// As fontes vêm embutidas em src/fontes.css, mas saem do index.html para arquivos próprios
// (fonte-<nome>.<resumo>.woff2), uns 140 KB a menos na página que tem teto de 1 MB. O resumo
// no nome faz o arquivo só mudar quando a fonte muda: o servidor o entrega com cache longo,
// e o service worker o guarda para o app abrir sem rede.
const arquivosFontes = [];
const fontes = readFileSync(src('fontes.css'), 'utf8')
  .replace(/font-family:\s*'([^']+)'([\s\S]*?)url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/g, (_, familia, meio, b64) => {
    const bin = Buffer.from(b64, 'base64');
    const arquivo = 'fonte-' + familia.toLowerCase().replace(/\s+/g, '-') + '.'
      + createHash('sha256').update(bin).digest('hex').slice(0, 10) + '.woff2';
    arquivosFontes.push({ arquivo, bin, familia });
    return "font-family: '" + familia + "'" + meio + 'url(./' + arquivo + ')';
  });
// As fontes do nome original nos mapas (hebraico e grego, src/fontes-originais/) não vão
// para a página nem para a lista que o service worker baixa na instalação: só a regra
// @font-face, com unicode-range, entra no estilo. O navegador baixa o arquivo quando um texto
// usa a letra (a tela do mapa), e o service worker o guarda nessa hora, como os mapas.
const pastaOriginais = src('fontes-originais');
const fontesOriginais = [];
const fontesOriginaisCss = readFileSync(join(pastaOriginais, 'originais.css'), 'utf8')
  .replace(/url\(\.\/([a-z-]+)\.woff2\)/g, (_, nome) => {
    const bin = readFileSync(join(pastaOriginais, nome + '.woff2'));
    const arquivo = 'fonte-original-' + nome + '.' + createHash('sha256').update(bin).digest('hex').slice(0, 10) + '.woff2';
    fontesOriginais.push({ arquivo, bin });
    return 'url(./' + arquivo + ')';
  });
if (/data:font/.test(fontes)) throw new Error('src/fontes.css tem fonte em formato que o build não separa: use woff2');
// Os comentários do estilo.css são a documentação de design: ficam no fonte e saem do
// app entregue (economizam uns 30 KB do index.html, que tem teto de 1 MB). O espaço em
// volta de chaves, dois-pontos, ponto e vírgula e vírgulas sai também (mais uns 20 KB),
// sem encostar no que está entre aspas (content, url("data:..."), nomes de fonte).
const enxugarCss = (css) => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/)
  .map((trecho, i) => (i % 2 ? trecho : trecho
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/([{;]\s*[-a-z]+):\s+/g, '$1:')
    .replace(/;}/g, '}')))
  .join('')
  .trim();
// Depois do estilo.css entram, em ordem alfabética, as camadas do redesenho em
// src/estilo-v2/ (00-tokens, 01-base, uma por grupo de telas). As que terminam em
// "-avulsas.css" são das páginas avulsas (entrada, privacidade, termos) e ficam fora do app.
const pastaEstiloV2 = src('estilo-v2');
const camadasV2 = (existsSync(pastaEstiloV2) ? readdirSync(pastaEstiloV2) : [])
  .filter((f) => f.endsWith('.css')).sort();
const lerCamada = (f) => readFileSync(join(pastaEstiloV2, f), 'utf8');
const estilo = enxugarCss([readFileSync(src('estilo.css'), 'utf8')]
  .concat(camadasV2.filter((f) => !f.endsWith('-avulsas.css')).map(lerCamada)).join('\n'));
// As páginas avulsas não carregam o estilo.css (têm o próprio, dentro delas): recebem só a
// camada delas, no marcador /*ESTILO_V2*/, depois do estilo de dentro da página.
const estiloAvulsas = enxugarCss(camadasV2.filter((f) => f.endsWith('-avulsas.css')).map(lerCamada).join('\n'));
// Um "</style>" escrito dentro do CSS (até num comentário) fecharia o bloco no meio da página.
if (/<\/style/i.test(estilo + estiloAvulsas)) throw new Error('um arquivo de estilo tem "</style>" dentro: tire do texto');
const kb = (texto) => (Buffer.byteLength(texto) / 1024).toFixed(1) + ' KB';
console.log('estilo: estilo.css ' + kb(enxugarCss(readFileSync(src('estilo.css'), 'utf8'))) + ' · '
  + camadasV2.map((f) => f + ' ' + kb(enxugarCss(lerCamada(f)))).join(' · '));
const molde = readFileSync(src('index.html'), 'utf8');

mkdirSync(dist(), { recursive: true });
for (const velho of readdirSync(dist()).filter((f) => /^fonte-.*\.woff2$/.test(f))) rmSync(dist(velho));
for (const f of arquivosFontes.concat(fontesOriginais)) writeFileSync(dist(f.arquivo), f.bin);
// A fonte do texto (Manrope) é pedida junto com a página, para o texto não piscar trocando de letra.
const preloadFontes = arquivosFontes.filter((f) => f.familia === 'Manrope')
  .map((f) => '<link rel="preload" href="./' + f.arquivo + '" as="font" type="font/woff2" crossorigin>').join('');

// ---------- bíblias ----------
// Cada tradução vai num arquivo próprio ao lado do index.html, e não dentro dele: são
// uns 4 MB cada, e embuti-las faria o aparelho baixar tudo de novo a cada atualização
// do aplicativo. O nome leva um resumo do texto, então só muda quando o texto muda.
// A versão .gz sai junto: o servidor a entrega a quem aceita, e 4 MB viram pouco mais de 1.
const ORDEM_BIBLIAS = ['nbv', 'blivre'];
const posicao = (sigla) => (ORDEM_BIBLIAS.includes(sigla) ? ORDEM_BIBLIAS.indexOf(sigla) : 99);
const pastaBiblias = join(AQUI, 'conteudo', 'biblias');
for (const velho of readdirSync(dist()).filter((f) => f.startsWith('biblia-'))) rmSync(dist(velho));
const biblias = (existsSync(pastaBiblias) ? readdirSync(pastaBiblias) : [])
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    const bruto = readFileSync(join(pastaBiblias, f));
    // só a descrição vai para o app; o texto fica no arquivo
    const { livros, versiculos, ...descricao } = JSON.parse(bruto.toString('utf8'));
    const resumo = createHash('sha256').update(bruto).digest('hex').slice(0, 10);
    const arquivo = 'biblia-' + descricao.sigla + '.' + resumo + '.json';
    writeFileSync(dist(arquivo), bruto);
    writeFileSync(dist(arquivo + '.gz'), gzipSync(bruto, { level: 9 }));
    return { ...descricao, arquivo };
  })
  .sort((a, b) => posicao(a.sigla) - posicao(b.sigla));
console.log('bíblias:', biblias.map((b) => b.abreviatura).join(', ') || 'nenhuma');

// ---------- mapas dos livros ----------
// Um arquivo por livro publicado (conteudo/mapas/indice.json diz quais vão ao ar), com os
// desenhos (conteudo/mapas/desenhos/<id>.svg) embutidos e o resumo no nome, como as bíblias:
// o index.html só leva a lista (window.MAPAS), e o service worker guarda cada mapa quando
// ele é aberto. Os 66 mapas não caberiam no index.html (teto de 1 MB). O <style> e os
// comentários de cada SVG servem só para vê-lo sozinho e saem aqui: na tela, as classes de
// traço (.k .h .p .s .e) vêm do 27-mapas.css, que segue o tema claro e o escuro.
const pastaMapas = join(AQUI, 'conteudo', 'mapas');
for (const velho of readdirSync(dist()).filter((f) => /^mapa-.*\.json(\.gz)?$/.test(f))) rmSync(dist(velho));
const lerDesenho = (id) => {
  const arquivo = join(pastaMapas, 'desenhos', id + '.svg');
  if (!/^[a-z0-9-]+$/.test(id) || !existsSync(arquivo)) throw new Error('falta o desenho conteudo/mapas/desenhos/' + id + '.svg');
  return readFileSync(arquivo, 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+xmlns="[^"]*"/, '').replace(/\n\s*/g, '').trim();
};
const indiceMapas = existsSync(join(pastaMapas, 'indice.json'))
  ? JSON.parse(readFileSync(join(pastaMapas, 'indice.json'), 'utf8')) : { publicados: [] };
const mapas = (indiceMapas.publicados || []).map((slug) => {
  const arquivoFonte = join(pastaMapas, slug + '.json');
  if (!/^[a-z0-9-]+$/.test(slug) || !existsSync(arquivoFonte)) throw new Error('conteudo/mapas/indice.json publica "' + slug + '", mas falta conteudo/mapas/' + slug + '.json');
  const mapa = JSON.parse(readFileSync(arquivoFonte, 'utf8'));
  const ids = new Set([(mapa.autoria || {}).desenho].concat((mapa.ramos || []).map((r) => r.desenho), (mapa.cristo || {}).desenho).filter(Boolean));
  mapa.desenhos = Object.fromEntries([...ids].map((id) => [id, lerDesenho(id)]));
  const texto = JSON.stringify(mapa);
  const arquivo = 'mapa-' + slug + '.' + createHash('sha256').update(texto).digest('hex').slice(0, 10) + '.json';
  writeFileSync(dist(arquivo), texto, 'utf8');
  writeFileSync(dist(arquivo + '.gz'), gzipSync(Buffer.from(texto, 'utf8'), { level: 9 }));
  return { slug, nome: mapa.nome, grupo: mapa.grupo, numero: mapa.numero, capitulos: mapa.capitulos, arquivo };
});
console.log('mapas dos livros:', mapas.map((m) => m.nome).join(', ') || 'nenhum');

// ---------- parábolas ----------
// Como os mapas: um arquivo por parábola publicada (parabola-<slug>.<resumo>.json), com os
// desenhos embutidos, guardado pelo service worker quando é aberto. Os desenhos da lista
// (um por parábola) vão juntos num arquivo só (parabolas-desenhos.<resumo>.json), pedido
// quando a lista abre: dezenas de SVGs no index.html comeriam a folga do teto de 1 MB. No
// index.html fica só o mínimo da lista (window.PARABOLAS). Publicada com erro no checador
// (ferramentas/checar-parabola.mjs) para o build.
const pastaParabolas = join(AQUI, 'conteudo', 'parabolas');
for (const velho of readdirSync(dist()).filter((f) => /^parabola(-|s-desenhos\.).*\.(json|js)(\.gz)?$/.test(f))) rmSync(dist(velho));
const parabolas = { desenhos: '', tela: '', grupos: [], itens: [] };
if (existsSync(join(pastaParabolas, 'indice.json'))) {
  const { checarParabola, checarIndice } = await import('./ferramentas/checar-parabola.mjs');
  const indiceParabolas = JSON.parse(readFileSync(join(pastaParabolas, 'indice.json'), 'utf8'));
  const errosIndice = checarIndice(indiceParabolas);
  if (errosIndice.length) throw new Error('conteudo/parabolas/indice.json: ' + errosIndice.join(' · '));
  const publicadas = new Set(indiceParabolas.publicadas || []);
  const gravar = (arquivo, texto) => {
    writeFileSync(dist(arquivo), texto, 'utf8');
    writeFileSync(dist(arquivo + '.gz'), gzipSync(Buffer.from(texto, 'utf8'), { level: 9 }));
  };
  const resumo = (texto) => createHash('sha256').update(texto).digest('hex').slice(0, 10);
  const desenhosDaLista = {};
  for (const g of indiceParabolas.grupos) {
    const slugs = (g.parabolas || []).filter((s) => publicadas.has(s));
    if (!slugs.length) continue;
    parabolas.grupos.push({ id: g.id, nome: g.nome, curto: g.curto, ...(g.sub ? { sub: g.sub } : {}) });
    for (const slug of slugs) {
      const p = JSON.parse(readFileSync(join(pastaParabolas, slug + '.json'), 'utf8'));
      const { erros } = checarParabola(slug, p);
      if (erros.length) throw new Error('a parábola publicada ' + slug + ' não passa no checador: ' + erros.slice(0, 3).join(' · '));
      const ids = new Set([p.desenho, p.desenhoLista].concat(p.secoes.flatMap((s) => s.blocos.flatMap((b) => (b.itens || []).map((it) => it.desenho)))));
      // o cartão de uma parecida que leva a outra parábola mostra o desenho da lista dela
      for (const x of p.parecidas || []) if (x.slug) ids.add(JSON.parse(readFileSync(join(pastaParabolas, x.slug + '.json'), 'utf8')).desenhoLista);
      p.desenhos = Object.fromEntries([...ids].map((id) => [id, lerDesenho(id)]));
      desenhosDaLista[p.desenhoLista] = p.desenhos[p.desenhoLista];
      const texto = JSON.stringify(p);
      const arquivo = 'parabola-' + slug + '.' + resumo(texto) + '.json';
      gravar(arquivo, texto);
      parabolas.itens.push({ slug, titulo: p.titulo, ref: p.ref, linha: p.linha, grupo: g.id, desenho: p.desenhoLista, arquivo });
    }
  }
  if (parabolas.itens.length) {
    const texto = JSON.stringify(desenhosDaLista);
    parabolas.desenhos = 'parabolas-desenhos.' + resumo(texto) + '.json';
    gravar(parabolas.desenhos, texto);    // A página da parábola (código e estilo) também fica fora do index.html: só quem abre uma
    // parábola a baixa. O estilo entra no lugar da marca, já enxuto como o resto.
    const css = enxugarCss(readFileSync(src('sob-demanda', 'parabola-tela.css'), 'utf8'));
    if (/<\/style/i.test(css)) throw new Error('src/sob-demanda/parabola-tela.css tem "</style>" dentro');
    const tela = enxugarJs(readFileSync(src('sob-demanda', 'parabola-tela.js'), 'utf8'), 'parabola-tela.js')
      .replace("'/*ESTILO_PARABOLA*/'", () => JSON.stringify(css));
    if (tela.includes('/*ESTILO_PARABOLA*/')) throw new Error('parabola-tela.js perdeu a marca do estilo');
    parabolas.tela = 'parabola-tela.' + resumo(tela) + '.js';
    gravar(parabolas.tela, tela);
  }
}
console.log('parábolas:', parabolas.itens.map((p) => p.titulo).join(', ') || 'nenhuma');

// ---------- mapas bíblicos (o atlas) ----------
// Mapas geográficos (#/atlas), não o mapa mental de cada livro. Como as parábolas: um arquivo
// por mapa publicado (atlas-<slug>.<resumo>.json), com os caminhos SVG já projetados por
// ferramentas/atlas.mjs, e o relevo pronto (conteudo/atlas/relevo/<slug>.webp, gerado fora do
// build por ferramentas/atlas-relevo.py) em atlas-relevo-<slug>.<resumo>.webp. No index.html
// fica só a lista mínima (window.ATLAS); a tela vem na peça sob demanda "atlas".
const pastaAtlas = join(AQUI, 'conteudo', 'atlas');
for (const velho of readdirSync(dist()).filter((f) => /^atlas-[a-z0-9-]+\.[0-9a-f]{10}\.(json|webp)(\.gz)?$/.test(f))) rmSync(dist(velho));
const atlas = { grupos: [], itens: [] };
if (existsSync(join(pastaAtlas, 'indice.json'))) {
  const { montarMapa } = await import('./ferramentas/atlas.mjs');
  const indiceAtlas = JSON.parse(readFileSync(join(pastaAtlas, 'indice.json'), 'utf8'));
  const publicados = new Set(indiceAtlas.publicados || []);
  const resumo = (dado) => createHash('sha256').update(dado).digest('hex').slice(0, 10);
  for (const g of indiceAtlas.grupos) {
    const slugs = (g.mapas || []).filter((s) => publicados.has(s));
    if (!slugs.length) continue;
    atlas.grupos.push({ id: g.id, nome: g.nome });
    for (const slug of slugs) {
      const m = montarMapa(slug);
      const caminhoRelevo = join(pastaAtlas, 'relevo', slug + '.webp');
      if (!existsSync(caminhoRelevo)) throw new Error('falta conteudo/atlas/relevo/' + slug + '.webp: rode ferramentas/atlas-relevo.py ' + slug);
      const relevo = readFileSync(caminhoRelevo);
      m.imagem = 'atlas-relevo-' + slug + '.' + resumo(relevo) + '.webp';
      writeFileSync(dist(m.imagem), relevo);
      const texto = JSON.stringify(m);
      const arquivo = 'atlas-' + slug + '.' + resumo(texto) + '.json';
      writeFileSync(dist(arquivo), texto, 'utf8');
      writeFileSync(dist(arquivo + '.gz'), gzipSync(Buffer.from(texto, 'utf8'), { level: 9 }));
      atlas.itens.push({ slug, titulo: m.titulo, linha: m.linha, ref: m.ref, grupo: g.id, arquivo, imagem: m.imagem });
    }
  }
}
console.log('mapas bíblicos:', atlas.itens.map((m) => m.titulo).join(', ') || 'nenhum');

// ---------- artes de story ----------
// Os desenhos dos stories das frases com arte própria (src/app/01e-story-artes.js, umas
// dezenas de KB) não cabem no index.html (teto de 1 MB) e só servem na hora de compartilhar:
// saem num arquivo com resumo no nome (story-artes.<resumo>.js), que o app carrega sob
// demanda (01d-story.js) e o service worker guarda no cache próprio na primeira vez. Sem
// ele (sem rede na primeira vez), o story sai no modelo de sempre. Exige sessão, como o app.
// As fotos de alguns modelos (src/story-fotos/<nome>.webp, já tratadas: P&B, contraste, até
// 150 KB; a estampa do dono em impossivel é a exceção, colorida e com transparência) saem como story-foto-<nome>.<resumo>.webp; os nomes entram no começo do arquivo das
// artes (window.STORY_FOTOS), nunca no index.html, e vão no mesmo cache do service worker.
for (const velho of readdirSync(dist()).filter((f) => /^story-(artes\..*\.js(\.gz)?|foto-.*\.webp)$/.test(f))) rmSync(dist(velho));
const pastaFotosStory = src('story-fotos');
const fotosStory = {};
for (const f of existsSync(pastaFotosStory) ? readdirSync(pastaFotosStory).filter((x) => /^[a-z0-9-]+\.webp$/.test(x)) : []) {
  const bin = readFileSync(join(pastaFotosStory, f));
  const arquivo = 'story-foto-' + f.replace(/\.webp$/, '') + '.' + createHash('sha256').update(bin).digest('hex').slice(0, 10) + '.webp';
  writeFileSync(dist(arquivo), bin);
  fotosStory[f.replace(/\.webp$/, '')] = arquivo;
}
const artesStory = (Object.keys(fotosStory).length ? 'window.STORY_FOTOS=' + JSON.stringify(fotosStory) + ';\n' : '')
  + readdirSync(pastaApp).filter(SO_SOB_DEMANDA).sort()
    .map((f) => enxugarJs(readFileSync(join(pastaApp, f), 'utf8'), f)).join('\n');
const arquivoArtesStory = artesStory ? 'story-artes.' + createHash('sha256').update(artesStory).digest('hex').slice(0, 10) + '.js' : '';
if (arquivoArtesStory) {
  writeFileSync(dist(arquivoArtesStory), artesStory, 'utf8');
  writeFileSync(dist(arquivoArtesStory + '.gz'), gzipSync(Buffer.from(artesStory, 'utf8'), { level: 9 }));
  console.log('artes de story:', arquivoArtesStory, kb(artesStory), Object.values(fotosStory).join(' '));
}

// ---------- a tela do aviso do administrador ----------
// Painel > Enviar aviso: só o administrador abre, então código e estilo saem do index.html
// (teto de 1 MB) num arquivo com resumo no nome (aviso-tela.<resumo>.js), pedido na hora
// (src/sob-demanda/painel-tela.js). O estilo entra no lugar da marca, já enxuto. Sem cache próprio no service
// worker: é uma tela de quem administra, sempre com rede.
for (const velho of readdirSync(dist()).filter((f) => /^aviso-tela\..*\.js(\.gz)?$/.test(f))) rmSync(dist(velho));
const cssAviso = enxugarCss(readFileSync(src('sob-demanda', 'aviso-tela.css'), 'utf8'));
if (/<\/style/i.test(cssAviso)) throw new Error('src/sob-demanda/aviso-tela.css tem "</style>" dentro');
const telaAviso = enxugarJs(readFileSync(src('sob-demanda', 'aviso-tela.js'), 'utf8'), 'aviso-tela.js')
  .replace("'/*ESTILO_AVISO*/'", () => JSON.stringify(cssAviso));
if (telaAviso.includes('/*ESTILO_AVISO*/')) throw new Error('aviso-tela.js perdeu a marca do estilo');
const arquivoAvisoTela = 'aviso-tela.' + createHash('sha256').update(telaAviso).digest('hex').slice(0, 10) + '.js';
writeFileSync(dist(arquivoAvisoTela), telaAviso, 'utf8');
writeFileSync(dist(arquivoAvisoTela + '.gz'), gzipSync(Buffer.from(telaAviso, 'utf8'), { level: 9 }));
console.log('tela do aviso:', arquivoAvisoTela, kb(telaAviso));

// ---------- cartas do baú ----------
// O catálogo (conteudo/cartas/indice.json, docs/cartas.md) é conferido aqui: forma errada para o
// build. No index.html vai só o esqueleto do sorteio (álbum, id e raridade, perto de 1 KB); o
// catálogo inteiro entra na peça "album" no lugar da marca '/*CATALOGO_CARTAS*/'.
const catalogoCartas = lerCatalogo(AQUI);
{
  const erros = validarCatalogo(catalogoCartas, AQUI);
  if (erros.length) throw new Error('conteudo/cartas/indice.json: ' + erros.slice(0, 5).join('; '));
}
const esqueletoCartas = esqueletoDoCatalogo(catalogoCartas);
console.log('cartas:', catalogoCartas.cartas.length, 'em', catalogoCartas.albuns.length, 'álbuns');

// ---------- peças sob demanda ----------
// O que pesa e pouca gente usa (o gerador de QR, a tela do mapa, o painel do administrador,
// as cartas do baú)
// sai do index.html (teto de 1 MB) para src/sob-demanda/<nome>.js e vira <nome>.<resumo>.js,
// pedido pelo app na primeira vez que a tela abre (CC.pedirPeca, 01-nucleo.js). O estilo da
// peça, quando há (<nome>.css), entra já enxuto no lugar da marca '/*ESTILO_PECA*/'. O service
// worker guarda cada uma no cache "caminho-telas" quando é pedida: depois, abre sem rede. Como
// todo .js do app, o servidor só as entrega com sessão.
// Função nova e pesada já nasce aqui, e não em src/app/.
// Uma peça pode juntar vários arquivos (PARTES_PECA), na ordem: o estudo da célula leva as regras
// puras (estudo-regras.js, que o teste.mjs roda sozinho) antes da tela, e o preparo leva o leitor
// de marcas (estudo-marcas.js, que o servidor também carrega) antes do editor. O padrão é <nome>.js.
const NOMES_PECAS = ['qrcode', 'mapa-tela', 'painel-tela', 'atlas', 'estudo-celula', 'estudo-preparo', 'cartas', 'cartas-regras', 'album', 'apoiar', 'historia', 'dia-lido', 'chama', 'toque', 'volta', 'praticar', 'temporadas', 'retrospectiva', 'oracao'];
// As peças que o service worker guarda já na instalação (DE_ANTEMAO, no sw.js): telas que saíram do
// index.html para a folga, mas que precisam continuar abrindo sem rede mesmo nunca abertas.
const PECAS_DE_ANTEMAO = ['praticar', 'temporadas'];
const PARTES_PECA = { retrospectiva: ['retrospectiva-dados.js', 'retrospectiva.js', 'retrospectiva-exportar.js'], 'estudo-celula': ['estudo-regras.js', 'estudo-celula.js', 'celula-conduz.js'], 'estudo-preparo': ['estudo-marcas.js', 'estudo-preparo.js'] };
for (const velho of readdirSync(dist()).filter((f) => /^[a-z-]+\.[0-9a-f]{10}\.js(\.gz)?$/.test(f) && NOMES_PECAS.includes(f.split('.')[0]))) rmSync(dist(velho));
const pecas = Object.fromEntries(NOMES_PECAS.map((nome) => {
  let codigo = (PARTES_PECA[nome] || [nome + '.js']).map((f) => enxugarJs(readFileSync(src('sob-demanda', f), 'utf8'), f)).join('\n');
  if (existsSync(src('sob-demanda', nome + '.css'))) {
    const css = enxugarCss(readFileSync(src('sob-demanda', nome + '.css'), 'utf8'));
    if (/<\/style/i.test(css)) throw new Error('src/sob-demanda/' + nome + '.css tem "</style>" dentro');
    if (!codigo.includes("'/*ESTILO_PECA*/'")) throw new Error('src/sob-demanda/' + nome + '.js não tem a marca do estilo');
    codigo = codigo.replace("'/*ESTILO_PECA*/'", () => JSON.stringify(css));
  }
  if (nome === 'album') {
    if (!codigo.includes("'/*CATALOGO_CARTAS*/'")) throw new Error('src/sob-demanda/album.js não tem a marca do catálogo');
    codigo = codigo.replace("'/*CATALOGO_CARTAS*/'", () => JSON.stringify(catalogoCartas).replace(/</g, '\\u003c'));
  }
  const arquivo = nome + '.' + createHash('sha256').update(codigo).digest('hex').slice(0, 10) + '.js';
  writeFileSync(dist(arquivo), codigo, 'utf8');
  writeFileSync(dist(arquivo + '.gz'), gzipSync(Buffer.from(codigo, 'utf8'), { level: 9 }));
  console.log('peça sob demanda:', arquivo, kb(codigo));
  return [nome, arquivo];
}));

// ---------- ícones ----------
// Vêm prontos de src/icones/, gerados da arte em arte/icone-app.png por
// ferramentas/icones.ps1. Reduzir um PNG exige decodificá-lo, e o build roda no Docker
// sem dependência nenhuma: aqui os ícones só são copiados. A arte é só do ícone da
// tela de início e do favicon; dentro do app a marca aparece como o símbolo GE.
const iconesProntos = readdirSync(src('icones')).filter((f) => f.endsWith('.png')).sort();
for (const f of iconesProntos) copyFileSync(src('icones', f), dist(f));

// Duas famílias no manifesto: a normal, com cantos transparentes, e a "mascara", de
// fundo cheio e desenho dentro da zona segura que o Android recorta.
const icones = [192, 512].flatMap((tamanho) => [
  { arquivo: 'icone-' + tamanho + '.png', tamanho, proposito: 'any' },
  { arquivo: 'icone-mascara-' + tamanho + '.png', tamanho, proposito: 'maskable' },
]);
for (const f of icones.map((i) => i.arquivo).concat('apple-touch-icon.png', 'icone-48.png')) {
  if (!iconesProntos.includes(f)) throw new Error('falta src/icones/' + f + ': rode ferramentas/icones.ps1');
}

// A versão entra no endereço de cada ícone. O Cloudflare guarda PNG em cache por horas
// e o iPhone guarda o ícone da tela de início: com o mesmo endereço, a arte nova
// demoraria a aparecer para quem já tinha visitado.
const hashIcones = createHash('sha256');
for (const f of iconesProntos) hashIcones.update(readFileSync(src('icones', f)));
const versaoIcones = hashIcones.digest('hex').slice(0, 10);

// O favicon vai embutido: é pequeno e funciona até com o index.html aberto como arquivo.
const iconeEmbutido = 'data:image/png;base64,' + readFileSync(src('icones', 'icone-48.png')).toString('base64');

// ---------- manifesto ----------
const manifesto = {
  name: 'Geração Eleita',
  short_name: 'Geração Eleita',
  description: 'A Bíblia inteira em um ano, com os amigos e a sua célula: uma leitura por dia e reflexões para quem está começando.',
  lang: 'pt-BR',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  // A tela de abertura do Android pinta este fundo com o ícone no meio: o mesmo preto do
  // ícone (#0b0b0b), para a abertura ser igual ao app instalado. O creme era da paleta antiga.
  background_color: '#0b0b0b',
  theme_color: '#0b0b0b',
  // O próprio app como "aplicativo relacionado": no Android, o Chrome responde por
  // navigator.getInstalledRelatedApps() se ele já está instalado, e o tutorial deixa de
  // mandar procurar "Instalar app" num menu que só mostra "Abrir app" (07c-instalar.js).
  related_applications: [{ platform: 'webapp', url: './manifest.webmanifest' }],
  icons: icones.map(({ tamanho, arquivo, proposito }) => ({
    src: './' + arquivo + '?v=' + versaoIcones,
    sizes: tamanho + 'x' + tamanho,
    type: 'image/png',
    purpose: proposito,
  })),
};
writeFileSync(dist('manifest.webmanifest'), JSON.stringify(manifesto, null, 2), 'utf8');

// ---------- conteúdo ----------
// O plano, as reflexões e as notas (4 MB) moram num arquivo à parte, com um resumo no nome,
// como as bíblias. Dentro do index.html, qualquer mudança de código fazia todo mundo baixar
// o conteúdo de novo; separado, ele só é baixado quando muda de verdade.
for (const velho of readdirSync(dist()).filter((f) => /^conteudo\.[0-9a-f]+\.json(\.gz)?$/.test(f))) rmSync(dist(velho));
const resumoConteudo = createHash('sha256').update(dados).digest('hex').slice(0, 10);
const arquivoConteudo = 'conteudo.' + resumoConteudo + '.json';
writeFileSync(dist(arquivoConteudo), dados, 'utf8');
writeFileSync(dist(arquivoConteudo + '.gz'), gzipSync(Buffer.from(dados, 'utf8'), { level: 9 }));

// ---------- página ----------
// O app roda só depois que o conteúdo chega: o código inteiro vira a função iniciarApp,
// chamada pelo carregador logo abaixo dela.
const carregador = `(function () {
  function falhou() {
    var a = document.getElementById('abertura');
    if (!a) return;
    a.classList.add('falhou');
    // sem onclick no HTML: a CSP não deixa rodar código escrito dentro da marcação
    a.insertAdjacentHTML('beforeend', '<p class="abertura-erro">Não consegui carregar o conteúdo agora.<br><button type="button">Tentar de novo</button></p>');
    a.querySelector('.abertura-erro button').addEventListener('click', function () { location.reload(); });
  }
  fetch(window.CONTEUDO_ARQUIVO)
    .then(function (r) { if (!r.ok || (r.headers.get('content-type') || '').indexOf('json') < 0) throw new Error('conteúdo'); return r.json(); })
    .then(function (d) { window.DADOS = d; window.iniciarApp(); })
    .catch(falhou);
})();`;
const html = molde
  .replace('<style>/*FONTES*/</style>', () => preloadFontes + '<style>/*FONTES*/</style>')
  .replace(/\/\*FONTES\*\//g, () => fontes + enxugarCss(fontesOriginaisCss))
  .replace(/\/\*ESTILO\*\//g, () => estilo)
  .replace(/\/\*CONTEUDO_ARQUIVO\*\//g, () => arquivoConteudo)
  // window.BIBLIAS fica por último: os testes leem a lista de traduções até o ";</script>".
  .replace(/\/\*DADOS\*\//g, () => 'window.CONTEUDO_ARQUIVO=' + JSON.stringify(arquivoConteudo) + ';'
    + 'window.STORY_ARTES=' + JSON.stringify(arquivoArtesStory) + ';'
    + 'window.AVISO_TELA=' + JSON.stringify(arquivoAvisoTela) + ';'
    + 'window.QR_GERADOR=' + JSON.stringify(pecas.qrcode) + ';'
    + 'window.MAPA_TELA=' + JSON.stringify(pecas['mapa-tela']) + ';'
    + 'window.PAINEL_TELA=' + JSON.stringify(pecas['painel-tela']) + ';'
    + 'window.APOIAR_TELA=' + JSON.stringify(pecas.apoiar) + ';'
    + 'window.HISTORIA_TELA=' + JSON.stringify(pecas.historia) + ';'
    + 'window.ATLAS_TELA=' + JSON.stringify(pecas.atlas) + ';'
    + 'window.ESTUDO_CELULA=' + JSON.stringify(pecas['estudo-celula']) + ';'
    + 'window.ESTUDO_PREPARO=' + JSON.stringify(pecas['estudo-preparo']) + ';'
    + 'window.ATLAS=' + JSON.stringify(atlas).replace(/</g, '\\u003c') + ';'
    + 'window.CARTAS=' + JSON.stringify(pecas.cartas) + ';'
    + 'window.ALBUM_CARTAS=' + JSON.stringify(pecas.album) + ';'
    + 'window.CARTAS_REGRAS=' + JSON.stringify(pecas['cartas-regras']) + ';'
    + 'window.DIA_LIDO=' + JSON.stringify(pecas['dia-lido']) + ';'
    + 'window.CHAMA=' + JSON.stringify(pecas.chama) + ';'
    + 'window.TOQUE=' + JSON.stringify(pecas.toque) + ';'
    + 'window.VOLTA=' + JSON.stringify(pecas.volta) + ';'
    + 'window.PRATICAR=' + JSON.stringify(pecas.praticar) + ';'
    + 'window.TEMPORADAS=' + JSON.stringify(pecas.temporadas) + ';'
    + 'window.RETROSPECTIVA=' + JSON.stringify(pecas.retrospectiva) + ';'
    + 'window.ORACAO=' + JSON.stringify(pecas.oracao) + ';'
    + 'window.CARTAS_INDICE=' + JSON.stringify(esqueletoCartas).replace(/</g, '\\u003c') + ';'
    + 'window.PARABOLAS=' + JSON.stringify(parabolas).replace(/</g, '\\u003c') + ';'
    + 'window.MAPAS=' + JSON.stringify(mapas).replace(/</g, '\\u003c') + ';'
    + 'window.BIBLIAS=' + JSON.stringify(biblias).replace(/</g, '\\u003c') + ';')
  // O cartão dos mapas no Explorar leva um desenho só (o rolo com a pena): ele entra no código
  // no lugar da marca '@@DESENHO:<id>@@', sem o <style>, como nos mapas.
  .replace(/\/\*APP\*\//g, () => 'window.iniciarApp = function () {\n' + js.replace(/'@@DESENHO:([a-z0-9-]+)@@'/g, (_, id) => JSON.stringify(lerDesenho(id))) + '\n};\n' + carregador)
  .replace(/\/\*ICONE\*\//g, () => iconeEmbutido)
  .replace(/\/\*VERSAO_ICONES\*\//g, () => versaoIcones)
  .replace(/\/\*ABERTURA\*\//g, () => montarAbertura());

// A versão sai do conteúdo da página, com o marcador ainda no lugar, e depois entra nela:
// assim o app compara a versão que está rodando com a que o servidor publicou.
// O conteúdo entra na conta: mudou só o texto de uma reflexão, muda a versão também.
const versao = createHash('sha256').update(html).update(resumoConteudo).digest('hex').slice(0, 12);
const paginaFinal = html.replace(/\/\*VERSAO_APP\*\//g, versao);
writeFileSync(dist('index.html'), paginaFinal, 'utf8');
// Comprimida ao lado, como as bíblias e o conteúdo.
writeFileSync(dist('index.html.gz'), gzipSync(Buffer.from(paginaFinal, 'utf8'), { level: 9 }));

// ---------- tela de entrada ----------
// Vive fora do index.html porque o servidor a entrega antes de saber quem é a
// pessoa: mandar os 4 MB do aplicativo para quem ainda não entrou seria absurdo.
// A privacidade e os termos também são públicos: quem recebe um convite pode ler antes de criar conta.
const simboloSvg = montarAbertura()
  .replace(/^[\s\S]*?(<svg)/, '$1').replace(/<\/svg>[\s\S]*$/, '</svg>');
// As fotos da página de boas-vindas (src/landing/<nome>.webp ou .jpg) saem como
// landing-<nome>.<resumo>.<ext>, como as fontes: o servidor as entrega sem sessão e com cache
// longo, e a página as pede pelo marcador /*LANDING:<nome>*/. Não vão para o service worker:
// quem já entrou nunca vê a página, e sem rede o texto dela continua legível sem as fotos.
const pastaLanding = src('landing');
const fotosLanding = {};
for (const velho of readdirSync(dist()).filter((f) => /^landing-.*\.(webp|jpg)$/.test(f))) rmSync(dist(velho));
for (const f of existsSync(pastaLanding) ? readdirSync(pastaLanding).filter((x) => /^[a-z0-9-]+\.(webp|jpg)$/.test(x)) : []) {
  const bin = readFileSync(join(pastaLanding, f));
  const [, nome, ext] = /^(.+)\.(webp|jpg)$/.exec(f);
  const arquivo = 'landing-' + nome + '.' + createHash('sha256').update(bin).digest('hex').slice(0, 10) + '.' + ext;
  writeFileSync(dist(arquivo), bin);
  fotosLanding[nome] = arquivo;
}
const comFotos = (html, pagina) => html.replace(/\/\*LANDING:([a-z0-9-]+)\*\//g, (_, nome) => {
  if (!fotosLanding[nome]) throw new Error(pagina + ': a foto "' + nome + '" não está em src/landing/');
  return './' + fotosLanding[nome];
});
for (const pagina of ['entrar.html', 'privacidade.html', 'termos.html']) {
  const html = comFotos(readFileSync(src(pagina), 'utf8'), pagina)
    .replace(/\/\*FONTES\*\//g, () => fontes)
    .replace(/\/\*ESTILO_V2\*\//g, () => estiloAvulsas)
    .replace(/\/\*SIMBOLO\*\//g, () => simboloSvg)
    .replace(/\/\*ICONE\*\//g, () => iconeEmbutido)
    .replace(/\/\*VERSAO_ICONES\*\//g, () => versaoIcones);
  writeFileSync(dist(pagina), html, 'utf8');
}

// ---------- service worker ----------
// A versão vem do conteúdo: mudou o app, muda o cache, sem precisar lembrar de subir número.
// A mesma versão da página: mudou o app, muda o cache, sem precisar lembrar de subir número.
const sw = `// Gerado por build.mjs. Não editar à mão.
const CACHE = 'caminho-${versao}';
// As bíblias têm cache próprio, que sobrevive às atualizações do aplicativo: o nome de
// cada arquivo só muda quando o texto muda, e baixar 4 MB a cada versão seria desperdício.
const CACHE_BIBLIAS = 'caminho-biblias';
// Os mapas dos livros também têm cache próprio: um arquivo por livro, com resumo no nome,
// guardado quando o mapa é aberto pela primeira vez.
const CACHE_MAPAS = 'caminho-mapas';
// As parábolas, como os mapas: um arquivo por parábola e o dos desenhos da lista, guardados
// quando são pedidos pela primeira vez.
const CACHE_PARABOLAS = 'caminho-parabolas';
// As artes de story (story-artes.<resumo>.js): guardadas na primeira vez que alguém
// compartilha um story desses, para o próximo sair sem rede.
const CACHE_STORY = 'caminho-story';
// Os mapas bíblicos (o atlas): o desenho de cada mapa e o relevo dele, guardados na primeira vez.
const CACHE_ATLAS = 'caminho-atlas';
const ARQUIVOS = ${JSON.stringify(
  ['./', './index.html', './' + arquivoConteudo, './manifest.webmanifest', './apple-touch-icon.png', './icone-48.png']
    .concat(icones.map((i) => './' + i.arquivo), arquivosFontes.map((f) => './' + f.arquivo)))};
// As páginas avulsas vêm primeiro da rede e só do cache sem rede: o app guardado, aberto sem
// sessão, vai para a página de entrada, e ela precisa abrir também longe do Wi-Fi.
const AVULSAS = ['entrar.html', 'privacidade.html', 'termos.html'];
const BIBLIAS = ${JSON.stringify(biblias.map((b) => b.arquivo))};
// As fontes do nome original (fonte-original-*) vão no cache dos mapas: só a tela do mapa as usa.
const MAPAS = ${JSON.stringify(mapas.map((m) => m.arquivo).concat(fontesOriginais.map((f) => f.arquivo)))};
// As peças sob demanda (src/sob-demanda/: o gerador de QR, a tela do mapa, o painel), guardadas
// na primeira vez que o app as pede: a tela abre sem rede daí em diante.
const CACHE_TELAS = 'caminho-telas';
const TELAS = ${JSON.stringify(Object.values(pecas))};
// As peças de telas que antes moravam no index.html e abriam sem rede mesmo nunca abertas (o
// Praticar): guardadas já na instalação, para continuarem assim. Só entra o que é script (sem
// sessão o servidor responde com a tela de entrada), e uma falha não impede a instalação.
const DE_ANTEMAO = ${JSON.stringify(PECAS_DE_ANTEMAO.map((n) => pecas[n]))};
const STORY = ${JSON.stringify((arquivoArtesStory ? [arquivoArtesStory] : []).concat(Object.values(fotosStory)))};
const PARABOLAS = ${JSON.stringify(parabolas.itens.map((p) => p.arquivo).concat(parabolas.desenhos ? [parabolas.desenhos, parabolas.tela] : []))};
const ATLAS = ${JSON.stringify(atlas.itens.flatMap((m) => [m.arquivo, m.imagem]))};
const GUARDADOS = [[CACHE_BIBLIAS, BIBLIAS], [CACHE_MAPAS, MAPAS], [CACHE_PARABOLAS, PARABOLAS], [CACHE_STORY, STORY], [CACHE_TELAS, TELAS], [CACHE_ATLAS, ATLAS]];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ARQUIVOS.concat(AVULSAS.map((a) => './' + a)).map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => caches.open(CACHE_TELAS))
    .then((c) => Promise.all(DE_ANTEMAO.map((a) => fetch(new Request('./' + a, { cache: 'reload' }))
      .then((r) => (r.ok && /javascript/.test(r.headers.get('content-type') || '') ? c.put('./' + a, r) : null)).catch(() => null))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes
      .filter((n) => n !== CACHE && !GUARDADOS.some(([nome]) => nome === n))
      .map((n) => caches.delete(n))))
    // dos caches das bíblias e dos mapas sai só o que o build deixou de gerar
    .then(() => Promise.all(GUARDADOS.map(([nome, lista]) => caches.open(nome)
      .then((c) => c.keys().then((pedidos) => Promise.all(pedidos
        .filter((p) => !lista.includes(new URL(p.url).pathname.split('/').pop()))
        .map((p) => c.delete(p))))))))
    .then(() => self.clients.claim()));
});

// O estado nunca vem do cache: é o que sincroniza entre aparelhos.
self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.pathname.includes('/api/')) return;
  const guardado = GUARDADOS.find(([, lista]) => lista.includes(url.pathname.split('/').pop()));
  if (guardado) {
    // Guardada na primeira vez que é pedida: daí em diante a leitura abre sem rede.
    // Só entra no cache o que é JSON (ou fonte, ou o script e as fotos das artes), porque sem sessão o servidor responde com a
    // tela de entrada, e ela não pode ficar guardada no lugar do texto.
    ev.respondWith(caches.open(guardado[0]).then((c) => c.match(ev.request, { ignoreSearch: true })
      .then((achado) => achado || fetch(ev.request).then((r) => {
        if (r.ok && /json|font|javascript|webp/.test(r.headers.get('content-type') || '')) c.put(ev.request, r.clone());
        return r;
      }))));
    return;
  }
  if (AVULSAS.includes(url.pathname.split('/').pop())) {
    ev.respondWith(fetch(ev.request).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(new Request(url.pathname), copia)); }
      return r;
    }).catch(() => caches.match(ev.request, { ignoreSearch: true }).then((achado) => achado || Response.error())));
    return;
  }
  ev.respondWith(
    caches.match(ev.request, { ignoreSearch: true })
      .then((achado) => achado || fetch(ev.request))
  );
});

// ---------- notificações ----------
// O servidor manda o texto criptografado; aqui ele vira a notificação do sistema.
self.addEventListener('push', (ev) => {
  let d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (e) { d = { corpo: ev.data ? ev.data.text() : '' }; }
  ev.waitUntil(self.registration.showNotification(d.titulo || 'Geração Eleita', {
    body: d.corpo || '',
    icon: './icone-192.png',
    tag: d.tag || 'caminho',
    renotify: Boolean(d.tag),
    data: { url: d.url || './' },
    // A foto do aviso do administrador: o Android mostra grande; o iPhone ignora.
    ...(d.image ? { image: new URL(d.image, self.registration.scope).href } : {}),
  }));
});

// Tocar na notificação abre o app no lugar certo, reaproveitando a janela que estiver aberta.
self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  const alvo = new URL((ev.notification.data && ev.notification.data.url) || './', self.registration.scope).href;
  ev.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
    const aberta = janelas.find((j) => j.url.startsWith(self.registration.scope));
    if (!aberta) return self.clients.openWindow(alvo);
    return aberta.focus().then((j) => (j && j.navigate ? j.navigate(alvo) : j)).catch(() => self.clients.openWindow(alvo));
  }));
});
`;
writeFileSync(dist('sw.js'), sw, 'utf8');

const mb = (Buffer.byteLength(html) / 1048576).toFixed(2);
// O teste.mjs exige o index.html abaixo de 1 MB: quanto ainda cabe (as camadas de estilo contam).
const folga = ((1024 * 1024 - Buffer.byteLength(paginaFinal)) / 1024).toFixed(1);
console.log('gerado: dist/index.html (' + mb + ' MB, folga de ' + folga + ' KB até 1 MB) · manifest · sw ' + versao
  + ' · ' + icones.length + ' ícones · ' + biblias.length + ' bíblias · ' + mapas.length + ' mapas · ' + parabolas.itens.length + ' parábolas');
