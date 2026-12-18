// Verificação do conteúdo congelado, do arquivo gerado, das regras de progresso e das
// contas, amizades e propósitos.
// Uso: node teste.mjs
import { readFileSync, existsSync, statSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { tmpdir } from 'node:os';
import { createHmac } from 'node:crypto';
import { fecharBanco, arquivoDoBanco } from './db.mjs';
import {
  Contas, diasDeProposito, resumoDeAmigo, somaDias, nascimentoValido,
  somaAnos, idadeMinimaOk, hojeNoFuso, FUSO_PADRAO, IDADE_MINIMA,
  menorDeIdade, podeConduzir, aguardandoAprovacao, LIMIARES_SEMEADORES, conferirCartasDoServidor,
  datasFeitas as datasFeitasDoServidor,
} from './contas.mjs';
import { AJUSTES, notaOculta } from './ferramentas/ajustes-conteudo.mjs';
import {
  ESTUDO_MAX, ESTUDO_BRUTO_MAX, ESTUDOS_POR_CELULA, estudoUsado, TRADUCOES, MENSAGENS as MSG_ESTUDO, limparPerguntas, validarLeitura, estudoDaLinha, estudoNoRetrato,
  COMBINADO_MAX, JANELA_COMBINADO, limparCombinado, estudoDoDia, dataNoHistorico, encontrosDoEstudo, combinadoDoAnterior, acessoAoEstudo, quemFaltou,
  itemDoHistorico, estudoDoRegistro, cursorDe, lerCursor, daMaeAteOCorte, encontrosAteOCorte,
  FILA_MAX, encontroDepois, limiteDaFila, primeiraDataDaFila, proximaDataDaFila, encaixarNaFila, reordenarFila, ajustarDatasDaFila,
  jaTeveEncontro, devePromover, limparDataDaFila, itemDaFila,
} from './estudos.mjs';
import { montarPainel } from './painel.mjs';
import { lerCatalogo, validarCatalogo, esqueletoDoCatalogo, todasLancadas, desenhosDaArte, LIMIARES_SEMEADORES as LIMIARES_CATALOGO } from './ferramentas/cartas-catalogo.mjs';
import { simular } from './ferramentas/simular-cartas.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
let falhas = 0;
let contagem = 0;
const checar = (cond, msg) => {
  contagem++;
  if (!cond) { falhas++; console.log('  FALHA  ' + msg); }
};
const secao = (t) => console.log('\n  ' + t);

// =========================================================================
secao('conteúdo congelado');
// =========================================================================
const D = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'conteudo.json'), 'utf8'));

checar(D.plano.length === 365, 'o plano tem 365 dias');
checar(D.plano.every((d, i) => d.numero === i + 1), 'os dias estão em ordem, de 1 a 365');
checar(D.unidades.length === 12, 'há 12 unidades');
checar(D.unidades[0].de === 1 && D.unidades[D.unidades.length - 1].ate === 365, 'as unidades cobrem do dia 1 ao 365');
checar(D.unidades.every((u, i) => i === 0 || u.de === D.unidades[i - 1].ate + 1),
  'as unidades cobrem os dias sem buraco nem sobreposição');
// As temporadas (R3.0): 36 trechos por cima do plano, sem mudar nenhum dia.
{
  const { montarTemporadas, conferirTemporadas, PALAVRAS_PROIBIDAS } = await import('./ferramentas/temporadas.mjs');
  const T = D.temporadas || [];
  checar(T.length === 36, 'há 36 temporadas (' + T.length + ')');
  checar(T.every((t, i) => t.numero === i + 1), 'as temporadas estão numeradas de 1 a 36, em ordem');
  checar(T.length && T[0].de === 1 && T[T.length - 1].ate === 365, 'as temporadas cobrem do dia 1 ao 365');
  checar(T.every((t, i) => i === 0 || t.de === T[i - 1].ate + 1), 'as temporadas cobrem os dias sem buraco nem sobreposição');
  const tamanhos = T.map((t) => t.ate - t.de + 1);
  checar(tamanhos.every((n) => n >= 7 && n <= 21), 'toda temporada tem de 7 a 21 dias (de ' + Math.min(...tamanhos) + ' a ' + Math.max(...tamanhos) + ')');
  const unidadeDe = (dia) => D.unidades.find((u) => u.de <= dia && dia <= u.ate);
  checar(T.every((t) => unidadeDe(t.de) === unidadeDe(t.ate) && unidadeDe(t.de).numero === t.unidade), 'nenhuma temporada cruza unidade');
  checar(D.unidades.every((u) => T.filter((t) => t.unidade === u.numero).length === 3), 'cada unidade tem 3 temporadas');
  checar(D.unidades.every((u) => T.some((t) => t.ate === u.ate)), 'a última temporada de cada unidade termina no dia do troféu');
  checar(T.every((t) => t.cor === unidadeDe(t.de).cor), 'cada temporada tem a cor da sua unidade');
  checar(!conferirTemporadas(T, D).length, 'a conferência das temporadas não acha problema');
  checar(JSON.stringify(montarTemporadas(D)) === JSON.stringify(T), 'temporadas[] do conteudo.json é o que ferramentas/temporadas.mjs gera');
  checar(T.every((t) => t.titulo && t.abertura && t.chegada && t.selo && t.simbolo && t.antigo), 'toda temporada tem nome, abertura, chegada, selo, símbolo e trecho');
  checar(new Set(T.map((t) => t.titulo)).size === 36 && new Set(T.map((t) => t.selo)).size === 36, 'nomes e selos não se repetem');
  checar(T.every((t) => t.titulo.length <= 24 && t.selo.length <= 24), 'nomes e selos são curtos (até 24 caracteres)');
  // O tom pedido pelo dono: uma frase só, calma, sem travessão, sem exclamação e sem exagero.
  const frases = T.flatMap((t) => [t.abertura, t.chegada]);
  checar(T.every((t) => t.abertura.startsWith('Nesta temporada você lê')), 'toda abertura diz o que se lê ("Nesta temporada você lê")');
  checar(T.every((t) => t.chegada.startsWith('Você terminou')), 'toda chegada diz o que a pessoa terminou');
  checar(T.every((t) => (t.abertura.match(/[.!?]/g) || []).length === 1 && t.abertura.endsWith('.')), 'toda abertura é uma frase só');
  checar(T.every((t) => (t.chegada.match(/[.!?]/g) || []).length <= 2), 'toda chegada tem no máximo duas frases curtas');
  checar(frases.every((f) => f.length <= 140), 'aberturas e chegadas com até 140 caracteres');
  const todos = T.flatMap((t) => [t.titulo, t.abertura, t.chegada, t.selo]);
  checar(todos.every((s) => !/[—–!]/.test(s)), 'os textos das temporadas não têm travessão nem exclamação');
  const proibidas = todos.filter((s) => PALAVRAS_PROIBIDAS.some((p) => s.toLowerCase().includes(p)));
  checar(!proibidas.length, 'os textos das temporadas não têm palavras de exagero' + (proibidas.length ? ' (' + proibidas[0] + ')' : ''));
  const cartas = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'cartas', 'indice.json'), 'utf8')).cartas.map((c) => (c.nome || '').toLowerCase());
  checar(T.every((t) => !cartas.includes(t.selo.toLowerCase())), 'nenhum selo tem o nome de uma carta do álbum');
}
checar(D.licoes.length === 12 && D.licoes.every((id) => D.notas[id]), 'os 12 primeiros passos apontam para notas que existem');
checar(Object.keys(D.notas).length > 500, 'as notas do material vieram inteiras');
checar(D.plano.every((d) => d.antigo || d.novo), 'todo dia tem ao menos uma passagem');

// O que o app mostra fala com o leitor: sem travessão, sem citar o arquivo de notas e sem
// link para páginas de bastidor.
{
  const { notaOculta } = await import('./ferramentas/ajustes-conteudo.mjs');
  const visiveis = Object.keys(D.notas).filter((id) => !notaOculta(D, id));
  // A citação do versículo é o texto da tradução, como ela escreve: o travessão dela fica.
  const textoDe = (n) => [n.nome, n.sub, n.resumo, n.destaque, (n.html || '')
    .replace(/<blockquote data-verso="[^"]*">[\s\S]*?<\/blockquote>/, ' ').replace(/<[^>]+>/g, ' ')].join(' ');
  const comTravessao = visiveis.filter((id) => /[—–]/.test(textoDe(D.notas[id])));
  const citamArquivo = visiveis.filter((id) => /\bvault\b|obsidian|\btemplates?\b|frontmatter/i.test(textoDe(D.notas[id])));
  const linkOculto = visiveis.filter((id) => [...(D.notas[id].html || '').matchAll(/data-nota="([^"]+)"/g)].some((m) => notaOculta(D, m[1])));
  checar(!comTravessao.length, 'os textos visíveis não têm travessão' + (comTravessao.length ? ' (' + comTravessao.slice(0, 3).join(', ') + ')' : ''));
  checar(!citamArquivo.length, 'os textos visíveis não citam vault, modelos ou Obsidian' + (citamArquivo.length ? ' (' + citamArquivo.slice(0, 3).join(', ') + ')' : ''));
  checar(!linkOculto.length, 'nenhum texto visível leva a uma página de bastidor' + (linkOculto.length ? ' (' + linkOculto.slice(0, 3).join(', ') + ')' : ''));
  checar(D.unidades.every((u) => !/[—–]/.test(u.titulo)), 'os títulos das unidades não têm travessão');
  // "Volta para: Home" era a navegação do vault, sem sentido no app.
  const voltaPara = visiveis.filter((id) => /Volta para:/.test(textoDe(D.notas[id])));
  checar(!voltaPara.length, 'nenhum texto visível manda "voltar para" uma página do vault' + (voltaPara.length ? ' (' + voltaPara.slice(0, 3).join(', ') + ')' : ''));
  // O "Comece por aqui" do Explorar aponta para notas que existem e que a pessoa pode abrir.
  const fonteExplorar = readFileSync(join(AQUI, 'src', 'app', '06-explorar.js'), 'utf8');
  const blocoComece = (fonteExplorar.match(/const COMECE = \[([\s\S]*?)\]\.filter/) || [])[1] || '';
  const idsComece = [...blocoComece.matchAll(/\['([^']+)'/g)].map((m) => m[1]).concat(/\[HISTORIA,/.test(blocoComece) ? ['00 - Início/A história bíblica em uma página'] : []);
  checar(idsComece.length === 8 && idsComece.every((id) => D.notas[id] && !notaOculta(D, id)), 'os 8 passos do "Comece por aqui" são notas visíveis (' + idsComece.length + ')');
}

const LIVROS = new Set();
for (const d of D.plano) for (const l of d.livros) LIVROS.add(l);
checar(LIVROS.size === 66, 'o plano percorre os 66 livros (' + LIVROS.size + ')');
checar([...LIVROS].every((l) => D.notas['03 - Livros da Bíblia/' + l]), 'todo livro do plano tem ficha no material');

let linksQuebrados = 0;
let backlinksSoltos = 0;
for (const [id, n] of Object.entries(D.notas)) {
  for (const alvo of n.links) if (!D.notas[alvo]) linksQuebrados++;
  for (const origem of n.backlinks || []) {
    if (!D.notas[origem] || !D.notas[origem].links.includes(id)) backlinksSoltos++;
  }
}
checar(linksQuebrados === 0, 'nenhum link aponta para nota inexistente (' + linksQuebrados + ')');
checar(backlinksSoltos === 0, 'todo backlink tem o link correspondente (' + backlinksSoltos + ')');

let versiculosForaDoTrecho = 0;
for (const d of D.plano) {
  for (const id of d.rel.versiculos) {
    const m = /^08 - Versículos\/(.+?) (\d+)\./.exec(id);
    if (!m) continue;
    if (!d.trechos.some((t) => t.livro === m[1] && Number(m[2]) >= t.de && Number(m[2]) <= t.ate)) versiculosForaDoTrecho++;
  }
}
checar(versiculosForaDoTrecho === 0, 'nenhum versículo sugerido cai fora dos capítulos do dia (' + versiculosForaDoTrecho + ')');

// Textos escritos para um adulto casado e já batizado não voltam numa importação. O que se
// cobra é o texto antigo ter sumido, não o novo estar palavra por palavra: a reescrita do
// Explorar passa por cima destas notas e muda a frase de lugar, o que é legítimo.
checar(AJUSTES.every(([id, de]) => D.notas[id] && !D.notas[id].html.includes(de)),
  'os textos para adulto casado saíram das notas');
const EXEMPLOS_DE_ADULTO = ['minha esposa quando ela contar', 'checar o saldo', 'meu marido quando ele contar'];
const comExemploDeAdulto = Object.entries(D.notas)
  .filter(([id, n]) => !notaOculta(D, id) && EXEMPLOS_DE_ADULTO.some((t) => n.html.includes(t)))
  .map(([id]) => id);
checar(comExemploDeAdulto.length === 0, 'nenhuma nota visível fala com adulto casado (' + comExemploDeAdulto.join(', ') + ')');

// =========================================================================
secao('arquivo gerado');
// =========================================================================
const dist = (f) => join(AQUI, 'dist', f);
checar(existsSync(dist('index.html')), 'dist/index.html existe');
const html = readFileSync(dist('index.html'), 'utf8');
for (const marcador of ['/*APP*/', '/*ESTILO*/', '/*DADOS*/', '/*FONTES*/', '/*ICONE*/', '/*CONTEUDO_ARQUIVO*/']) {
  checar(!html.includes(marcador), 'o marcador ' + marcador + ' foi substituído');
}
checar(html.includes('@font-face') && html.includes('window.CC') && html.includes('window.iniciarApp'), 'fonte e app estão embutidos');
{
  const fontesDaPagina = [...html.matchAll(/url\(\.\/(fonte-[a-z-]+\.[0-9a-f]{10}\.woff2)\)/g)].map((m) => m[1]);
  const swTexto = readFileSync(dist('sw.js'), 'utf8');
  const daInterface = fontesDaPagina.filter((f) => !f.startsWith('fonte-original-'));
  checar(!html.includes('data:font') && daInterface.length === 4 && daInterface.every((f) => existsSync(dist(f)) && swTexto.includes('./' + f)),
    'as 4 fontes saíram do index.html para arquivos próprios, guardados pelo service worker');
  // As do nome original nos mapas (hebraico, grego, grego estendido): só a regra com
  // unicode-range na página; o service worker as guarda quando a tela do mapa as pede.
  const originais = fontesDaPagina.filter((f) => f.startsWith('fonte-original-'));
  const listaMapas = (swTexto.match(/const MAPAS = (\[.*\]);/) || [])[1] || '[]';
  checar(originais.length === 3 && originais.every((f) => existsSync(dist(f)) && JSON.parse(listaMapas).includes(f) && !swTexto.includes("'./" + f + "'") && !swTexto.includes('"./' + f + '"'))
    && /unicode-range:U\+0590-05FF/.test(html),
    'as fontes do hebraico e do grego ficam fora da instalação e entram no cache dos mapas quando usadas');
}
// O conteúdo mora num arquivo à parte, com resumo no nome, e a página só aponta para ele.
const arquivoConteudo = (html.match(/window\.CONTEUDO_ARQUIVO="(conteudo\.[0-9a-f]+\.json)"/) || [])[1];
checar(!!arquivoConteudo && existsSync(dist(arquivoConteudo)) && !html.includes('"plano":'), 'o conteúdo saiu do index.html para ' + arquivoConteudo);
checar(readFileSync(dist('sw.js'), 'utf8').includes('./' + arquivoConteudo), 'o service worker guarda o conteúdo para abrir sem rede');
// Todo módulo local que o servidor carrega (direto ou por outro módulo) precisa estar na linha
// COPY do Dockerfile: sem ele, o container nem sobe depois do deploy.
{
  const copia = (readFileSync(join(AQUI, 'Dockerfile'), 'utf8').match(/^COPY (.*\.mjs.*) \.\/$/m) || [])[1] || '';
  const naImagem = new Set(copia.split(/\s+/));
  const faltam = [];
  const vistos = new Set();
  const visitar = (arquivo) => {
    if (vistos.has(arquivo)) return;
    vistos.add(arquivo);
    if (!naImagem.has(arquivo)) faltam.push(arquivo);
    const fonte = readFileSync(join(AQUI, arquivo), 'utf8');
    for (const m of fonte.matchAll(/from '\.\/([\w-]+\.mjs)'/g)) visitar(m[1]);
  };
  visitar('servidor.mjs');
  checar(faltam.length === 0, 'todo módulo que o servidor carrega está no COPY do Dockerfile' + (faltam.length ? ' (faltam: ' + faltam.join(', ') + ')' : ''));
}
checar(Buffer.byteLength(html) < 1024 * 1024, 'o index.html ficou abaixo de 1 MB (' + Math.round(Buffer.byteLength(html) / 1024) + ' KB)');
// O piso da folga (docs/aprendizados.md, "Folga do index.html"): abaixo de 60 KB, o que é grande e
// pouca gente usa vai para uma peça sob demanda antes de entrar coisa nova no index.
checar(Buffer.byteLength(html) <= 1024 * 1024 - 60 * 1024, 'o index.html deixa pelo menos 60 KB de folga até 1 MB (folga: ' + ((1024 * 1024 - Buffer.byteLength(html)) / 1024).toFixed(1) + ' KB)');
// Três blocos: o tema (uma linha, para a abertura já nascer no tema escolhido), os dados e o app.
checar(html.split('<script').length - 1 === 3, 'há exatamente três blocos de script: tema da abertura, dados e aplicativo');
checar(!html.includes('coluna-lado'), 'a coluna de resumo das telas largas saiu');

const codigo = ['index.html', 'estilo.css']
  .map((f) => readFileSync(join(AQUI, 'src', f), 'utf8'))
  .concat(readdirSync(join(AQUI, 'src', 'app')).map((f) => readFileSync(join(AQUI, 'src', 'app', f), 'utf8')))
  .concat([readFileSync(join(AQUI, 'build.mjs'), 'utf8')])
  .join('\n');
checar(!/obsidian/i.test(codigo) && !/vault/i.test(codigo), 'o código do aplicativo não conhece o Obsidian');
checar(codigo.includes("'conteudo', 'conteudo.json'"), 'o build lê o conteúdo congelado');
checar(!/Eu carrego o resto|companheiro|esposa/.test(codigo), 'o código não traz as falas e exemplos que saíram');
checar(!/XP_REGISTRO|api\/seguir|METAS/.test(codigo), 'XP por registro, seguir e meta de XP saíram do aplicativo');

let wikilinks = 0;
for (const n of Object.values(D.notas)) wikilinks += (n.html.match(/\[\[[^\]]*\]\]/g) || []).length;
checar(wikilinks === 0, 'nenhum wikilink ficou sem virar link (' + wikilinks + ')');
checar(statSync(dist('index.html')).size < 8 * 1024 * 1024, 'o arquivo cabe em 8 MB');

for (const f of ['manifest.webmanifest', 'sw.js', 'icone-192.png', 'icone-512.png', 'icone-mascara-512.png', 'apple-touch-icon.png', 'icone-48.png', 'entrar.html', 'privacidade.html', 'termos.html']) {
  checar(existsSync(dist(f)), 'dist/' + f + ' existe');
}
const entrar = readFileSync(dist('entrar.html'), 'utf8');
const semMarcador = (texto) => !/\/\*(FONTES|SIMBOLO|USUARIO)\*\//.test(texto);
checar(semMarcador(entrar) && /id="nascimento"[^>]*inputmode="numeric"/.test(entrar) && !/id="nascimento"[^>]*type="date"/.test(entrar) && entrar.includes('api/criar-conta'), 'a entrada tem o cadastro com data de nascimento');
checar(semMarcador(readFileSync(dist('privacidade.html'), 'utf8')), 'a página de privacidade foi montada');
checar(semMarcador(readFileSync(dist('termos.html'), 'utf8')) && readFileSync(dist('termos.html'), 'utf8').includes('Regras de convivência'), 'a página de termos de uso foi montada');
checar(/rel="apple-touch-icon" href="apple-touch-icon\.png\?v=\w+"/.test(entrar) && entrar.includes('rel="manifest"')
  && /rel="icon" href="data:image\/png;base64,/.test(entrar), 'a entrada declara ícone e manifesto: é dela que se adiciona à tela de início');
const paginaApp = readFileSync(dist('index.html'), 'utf8');
checar(/rel="apple-touch-icon" href="apple-touch-icon\.png\?v=\w+"/.test(paginaApp) && !/\/\*(ICONE|VERSAO_ICONES|ABERTURA)\*\//.test(paginaApp),
  'o aplicativo aponta o ícone da tela de início do iPhone');
const manifesto = JSON.parse(readFileSync(dist('manifest.webmanifest'), 'utf8'));
checar(manifesto.display === 'standalone' && manifesto.icons.length === 4, 'o manifesto pede janela própria e declara os ícones');
const sw = readFileSync(dist('sw.js'), 'utf8');
checar(sw.includes("url.pathname.includes('/api/')"), 'o service worker não guarda o estado em cache');
const versaoDaPagina = (html.match(/<meta name="versao-app" content="([0-9a-f]{12})">/) || [])[1];
checar(!!versaoDaPagina && sw.includes("'caminho-" + versaoDaPagina + "'"), 'a página sabe a própria versão, a mesma do service worker');
checar(sw.includes("cache: 'reload'"), 'na troca de versão, o service worker baixa os arquivos por cima do cache');

// =========================================================================
secao('texto bíblico');
// =========================================================================
for (const sigla of ['nbv', 'blivre']) {
  const arquivo = join(AQUI, 'conteudo', 'biblias', sigla + '.json');
  checar(existsSync(arquivo), sigla + ': a tradução está no conteúdo');
  if (!existsSync(arquivo)) continue;
  const b = JSON.parse(readFileSync(arquivo, 'utf8'));
  checar(Object.keys(b.livros).length === 66 && [...LIVROS].every((l) => b.livros[l]), sigla + ': os 66 livros, pelos nomes do plano');
  let semTexto = 0;
  for (const d of D.plano) for (const t of d.trechos) for (let c = t.de; c <= t.ate; c++) {
    if (!((b.livros[t.livro] || [])[c - 1] || []).some(Boolean)) semTexto++;
  }
  checar(semTexto === 0, sigla + ': todo capítulo do plano tem texto (' + semTexto + ' sem)');
  checar(b.credito && b.credito.length > 0 && b.licenca && b.licencaUrl, sigla + ': traz o crédito e a licença');
}
const inicioBiblias = html.indexOf('window.BIBLIAS=');
const listaBiblias = inicioBiblias > -1
  ? JSON.parse(html.slice(inicioBiblias + 'window.BIBLIAS='.length, html.indexOf(';</script>', inicioBiblias))) : [];
checar(listaBiblias.length === 2 && listaBiblias[0].sigla === 'nbv', 'as duas traduções vão no aplicativo, com a NBV primeiro');
checar(listaBiblias.every((b) => existsSync(dist(b.arquivo)) && existsSync(dist(b.arquivo + '.gz'))), 'cada tradução tem arquivo e versão comprimida');
checar(sw.includes("'caminho-biblias'"), 'o service worker guarda as bíblias num cache próprio');

// =========================================================================
secao('mapas dos livros');
// =========================================================================
// Cada mapa (conteudo/mapas/<slug>.json) passa pelo checador: campos, referências na NBV,
// citações, palavras proibidas. O índice diz quais vão ao ar; o build publica só esses, com
// os desenhos embutidos, e o service worker guarda cada um. A Bíblia do app não muda.
{
  const { checarMapa, listarMapas, lerIndice, LIVROS: LIVROS_MAPA, GRUPOS: GRUPOS_MAPA } = await import('./ferramentas/checar-mapa.mjs');
  const slugs = listarMapas();
  checar(slugs.length >= 1, 'há ao menos um mapa escrito em conteudo/mapas (' + slugs.length + ')');
  for (const slug of slugs) {
    const { erros, avisos } = checarMapa(slug, JSON.parse(readFileSync(join(AQUI, 'conteudo', 'mapas', slug + '.json'), 'utf8')));
    checar(erros.length === 0, 'o mapa ' + slug + ' passa no checador' + (erros.length ? ': ' + erros.slice(0, 3).join(' · ') : ''));
    for (const a of avisos) console.log('  aviso  ' + slug + ': ' + a);
  }
  const indice = lerIndice();
  checar(Array.isArray(indice.publicados) && indice.publicados.every((s) => slugs.includes(s)), 'todo mapa publicado no índice existe na pasta');
  const inicioMapas = html.indexOf('window.MAPAS=');
  const listaMapas = inicioMapas > -1 ? JSON.parse(html.slice(inicioMapas + 'window.MAPAS='.length, html.indexOf(';window.BIBLIAS=', inicioMapas))) : null;
  checar(Array.isArray(listaMapas) && listaMapas.length === indice.publicados.length && listaMapas.every((m) => indice.publicados.includes(m.slug)),
    'o aplicativo conhece exatamente os mapas publicados (' + (listaMapas || []).map((m) => m.slug).join(', ') + ')');
  for (const m of listaMapas || []) {
    checar(/^mapa-[a-z0-9-]+\.[0-9a-f]{10}\.json$/.test(m.arquivo) && existsSync(dist(m.arquivo)) && existsSync(dist(m.arquivo + '.gz')),
      'o mapa ' + m.slug + ' saiu para ' + m.arquivo + ', com versão comprimida');
    checar(sw.includes(m.arquivo) && sw.includes("'caminho-mapas'"), 'o service worker guarda o mapa ' + m.slug + ' num cache próprio');
    if (!existsSync(dist(m.arquivo))) continue;
    const publicado = JSON.parse(readFileSync(dist(m.arquivo), 'utf8'));
    const ids = [(publicado.autoria || {}).desenho].concat((publicado.ramos || []).map((r) => r.desenho), (publicado.cristo || {}).desenho).filter(Boolean);
    checar(ids.every((id) => typeof (publicado.desenhos || {})[id] === 'string' && /^<svg/.test(publicado.desenhos[id]) && !/<style|xmlns|<!--/.test(publicado.desenhos[id])),
      'o mapa ' + m.slug + ' leva os ' + ids.length + ' desenhos embutidos, sem o estilo de visualização avulsa');
    checar(!html.includes(JSON.stringify(publicado.raiz.texto).slice(1, 40)), 'o conteúdo do mapa ' + m.slug + ' não entra no index.html');
  }
  // A mesma tabela dos 66 no app e no checador: um nome só para cada coisa.
  // A tabela mora em 01-nucleo.js (CC.LIVROS) desde a À Mesa: o 06b só a aponta como CC.LIVROS_MAPA.
  const ctx = createContext({ window: { DADOS: { plano: [] }, MAPAS: [] }, addEventListener: () => {}, document: {}, setTimeout, clearTimeout, requestAnimationFrame: () => {}, Math, JSON, Map, Set, Number, String, Array, Object });
  for (const f of ['01-nucleo.js', '06b-mapas.js']) runInContext(readFileSync(join(AQUI, 'src', 'app', f), 'utf8'), ctx, { filename: f });
  const tabelaApp = ctx.window.CC.LIVROS_MAPA;
  checar(JSON.stringify(tabelaApp) === JSON.stringify(LIVROS_MAPA) && JSON.stringify(ctx.window.CC.GRUPOS_MAPA) === JSON.stringify(GRUPOS_MAPA),
    'o app e o checador usam a mesma tabela dos 66 livros, grupos e siglas');
  checar(tabelaApp.length === 66 && tabelaApp.every(([nome]) => LIVROS.has(nome)), 'a tabela dos mapas usa os nomes dos livros do plano');
  const servidorTexto = readFileSync(join(AQUI, 'servidor.mjs'), 'utf8');
  checar(servidorTexto.includes('MAPA_COM_RESUMO') && servidorTexto.includes("|| PUBLICO_COM_RESUMO(rota);") && servidorTexto.includes("'cache-control': PUBLICO_COM_RESUMO(rota)"),
    'o servidor entrega os mapas sem sessão e com cache longo, como as fontes');
  // Os mapas moram no Explorar. Desde 04/10/2026 (revisão de fluxo, item 10, aprovado pelo
  // dono) a lista de livros da Bíblia e o fim da lição levam a eles por um link #/mapa/<slug>,
  // só quando o livro tem mapa publicado; o leitor e a trilha continuam sem eles, e nenhuma
  // dessas telas desenha o mapa nem o cartão do Explorar.
  const app = (f) => readFileSync(join(AQUI, 'src', 'app', f), 'utf8');
  const foraDoExplorar = ['04b-leitor.js', '03-trilha.js', '03c-contexto.js']
    .filter((f) => /vistaMapa|#\/mapa|secaoMapas|cartaoMapas|mapaDoLivro/.test(app(f)));
  checar(foraDoExplorar.length === 0, 'o leitor e a trilha não ganharam nada do mapa' + (foraDoExplorar.length ? ' (' + foraDoExplorar.join(', ') + ')' : ''));
  // o fim da lição (a tela do dia lido) mora na peça src/sob-demanda/dia-lido.js
  const soLink = ['04d-biblia.js', '../sob-demanda/dia-lido.js'].filter((f) => /vistaMapa|secaoMapas|cartaoMapas/.test(app(f)) || !/CC\.mapaDoLivro/.test(app(f)));
  checar(soLink.length === 0, 'a Bíblia e o fim da lição só levam ao mapa publicado, com um link' + (soLink.length ? ' (' + soLink.join(', ') + ')' : ''));
  const roteador = readFileSync(join(AQUI, 'src', 'app', '10-roteador.js'), 'utf8');
  checar(roteador.includes("mapa: '#/biblia'") && roteador.includes("rota === 'mapa'"), 'a rota #/mapa/<slug> existe e marca a aba Bíblia, onde o Explorar mora');
}

// =========================================================================
secao('parábolas');
// =========================================================================
// Como os mapas: o checador em cada parábola da pasta, o índice, um arquivo por publicada (com
// os desenhos embutidos), a lista e a página sob demanda, tudo no cache próprio do service
// worker. O texto das parábolas não entra no index.html.
{
  const { checarParabola, checarIndice, listarParabolas, lerIndiceParabolas, lerParabola } = await import('./ferramentas/checar-parabola.mjs');
  const slugs = listarParabolas();
  const indice = lerIndiceParabolas();
  const errosIndice = checarIndice(indice);
  checar(errosIndice.length === 0, 'o índice das parábolas está certo' + (errosIndice.length ? ': ' + errosIndice.slice(0, 3).join(' · ') : ''));
  for (const slug of slugs) {
    const { erros, avisos } = checarParabola(slug, lerParabola(slug));
    checar(erros.length === 0, 'a parábola ' + slug + ' passa no checador' + (erros.length ? ': ' + erros.slice(0, 3).join(' · ') : ''));
    for (const a of avisos) console.log('  aviso  ' + slug + ': ' + a);
  }
  const i0 = html.indexOf('window.PARABOLAS=');
  const P = i0 > -1 ? JSON.parse(html.slice(i0 + 'window.PARABOLAS='.length, html.indexOf(';window.MAPAS=', i0))) : null;
  checar(!!P && P.itens.length === indice.publicadas.length && P.itens.every((p) => indice.publicadas.includes(p.slug)),
    'o aplicativo conhece exatamente as parábolas publicadas (' + ((P && P.itens) || []).map((p) => p.slug).join(', ') + ')');
  checar(!!P && P.grupos.every((g) => P.itens.some((p) => p.grupo === g.id)), 'só os grupos com parábola publicada vão para a lista e os filtros');
  checar(!!P && P.itens.every((p) => Object.keys(p).sort().join() === 'arquivo,desenho,grupo,linha,ref,slug,titulo'), 'no index.html vai só o mínimo da lista de cada parábola');
  for (const p of (P && P.itens) || []) {
    checar(/^parabola-[a-z0-9-]+\.[0-9a-f]{10}\.json$/.test(p.arquivo) && existsSync(dist(p.arquivo)) && existsSync(dist(p.arquivo + '.gz')) && sw.includes(p.arquivo),
      'a parábola ' + p.slug + ' saiu para ' + p.arquivo + ', comprimida e no service worker');
    if (!existsSync(dist(p.arquivo))) continue;
    const publicada = JSON.parse(readFileSync(dist(p.arquivo), 'utf8'));
    checar(Object.values(publicada.desenhos || {}).length >= 2 && Object.values(publicada.desenhos).every((d) => /^<svg/.test(d) && !/<style|xmlns|<!--/.test(d)),
      'a parábola ' + p.slug + ' leva os desenhos embutidos, sem o estilo de visualização avulsa');
    checar(!html.includes(publicada.dizendo.texto.slice(0, 40)), 'o texto da parábola ' + p.slug + ' não entra no index.html');
  }
  const extras = P ? [P.desenhos, P.tela] : [];
  checar(extras.length === 2 && /^parabolas-desenhos\.[0-9a-f]{10}\.json$/.test(extras[0]) && /^parabola-tela\.[0-9a-f]{10}\.js$/.test(extras[1])
    && extras.every((f) => existsSync(dist(f)) && sw.includes('"' + f + '"')) && sw.includes("'caminho-parabolas'"),
  'os desenhos da lista e a tela das parábolas saem em arquivos próprios, no cache "caminho-parabolas"');
  if (P && existsSync(dist(P.tela))) {
    const tela = readFileSync(dist(P.tela), 'utf8');
    checar(!tela.includes('ESTILO_PARABOLA') && tela.includes('.dizendo-parabola') && !html.includes('.dizendo-parabola'), 'o estilo da página da parábola vai junto com ela, fora do index.html');
  }
  const servidorTexto = readFileSync(join(AQUI, 'servidor.mjs'), 'utf8');
  checar(/PARABOLA_COM_RESUMO\.test\(rota\)/.test(servidorTexto.match(/const PUBLICO_COM_RESUMO = .*/)[0]), 'o servidor entrega as parábolas sem sessão e com cache longo, como os mapas');
  const roteador = readFileSync(join(AQUI, 'src', 'app', '10-roteador.js'), 'utf8');
  checar(roteador.includes("rota === 'parabolas'") && roteador.includes("rota === 'parabola'") && roteador.includes("parabolas: '#/biblia'"), 'as rotas #/parabolas e #/parabola/<slug> existem e marcam a aba Bíblia, onde o Explorar mora');
  checar(readFileSync(join(AQUI, 'src', 'app', '06-explorar.js'), 'utf8').includes('CC.cartaoParabolas()'), 'o Explorar tem o cartão das parábolas');
}

// =========================================================================
secao('peças sob demanda');
// =========================================================================
// O index.html tem teto de 1 MB. O que pesa e pouca gente usa mora em src/sob-demanda/ e sai
// em <nome>.<resumo>.js, pedido na primeira vez (CC.pedirPeca) e guardado pelo service worker.
// Cada peça tem uma marca: um trecho que só existe nela. Se a marca voltar ao index.html (ou o
// arquivo voltar para src/app/), alguém pôs a peça grande de novo no index: o teste falha.
{
  const PECAS = [
    // [nome, variável no index.html, marca que só a peça tem, arquivo antigo em src/app, rótulo]
    ['qrcode', 'QR_GERADOR', 'getBCHTypeInfo', '00-qrcode.js', 'o gerador de QR'],
    // a casca da tela do mapa (06b-mapas.js) fica no index: só o desenho do mapa sai
    ['mapa-tela', 'MAPA_TELA', 'mapa-conexao', '', 'a tela do mapa'],
    // a casca (07e-painel.js) e o item do Mais (10-roteador.js) ficam no index: o painel sai
    ['painel-tela', 'PAINEL_TELA', 'api/painel/liderancas', '', 'o painel do administrador'],
    // a casca (06d-atlas.js) e o cartão do Explorar ficam no index: a lista e o mapa saem
    ['atlas', 'ATLAS_TELA', 'atlas-quadro', '', 'os mapas bíblicos'],
    // o estudo da célula (À Mesa): a casca, o vazio e o selo ficam em 08b-propositos.js
    ['estudo-celula', 'ESTUDO_CELULA', 'textoParaGrupo', '', 'o estudo da célula'],
    ['estudo-preparo', 'ESTUDO_PREPARO', 'mesa-barra-marcas', '', 'o preparo do estudo'],
    // a tela do baú (03-trilha.js) fica no index: os desenhos das cartas e o papel de parede saem
    ['cartas', 'CARTAS', 'desenhoAzeite', '', 'as cartas do baú'],
    // as cartas (docs/cartas.md): a regra do sorteio e o álbum (com o catálogo inteiro) saem;
    // no index ficam o esqueleto do catálogo, a fusão (02-estado.js) e as cascas
    ['cartas-regras', 'CARTAS_REGRAS', 'PESO_NOVA_ATUAL', '', 'a regra das cartas'],
    ['album', 'ALBUM_CARTAS', 'album-sem-arte', '', 'o álbum das cartas'],
    // a casca (09d-apoiar.js) fica no index: a tela com o link da loja sai
    ['apoiar', 'APOIAR_TELA', 'store.geracaoeleita.app', '', 'a tela de Apoiar o app'],
    ['historia', 'HISTORIA_TELA', 'campo-historia-', '', 'Minha história com Deus'],
    // a tela do dia lido (depois de ler): a casca e a lição ficam em 04-licao.js
    ['dia-lido', 'DIA_LIDO', 'cc.diaLido.abertos', '', 'a tela do dia lido'],
    // a chama que perdoa (R1): as folhas raras (o aviso do escudo usado sozinho); a conta fica em 02-estado.js
    ['chama', 'CHAMA', 'Seus escudos cuidaram da chama', '', 'as folhas da chama que perdoa'],
    // R1.5: o toque com versículo (a escolha, a folha rápida e o que chega para quem recebe)
    ['toque', 'TOQUE', 'Junto vai este versículo', '', 'o toque com versículo'],
    // R2: quem atrasou volta sem culpa (ficar em dia com a célula, os dias pendentes)
    ['volta', 'VOLTA', 'Os dias que ficaram para trás', '', 'o ficar em dia e os pendentes'],
    // o quiz do Praticar (a casca fica em 09-praticar.js); o service worker a guarda na instalação
    ['praticar', 'PRATICAR', 'para guardar versículos na memória', '', 'o Praticar'],
    // R3.1: o cartão e a folha da temporada (a conta e o selo ficam em 02b-jogo.js e 07-perfil.js)
    ['temporadas', 'TEMPORADAS', 'A temporada fecha quando todos forem lidos', '', 'as temporadas na Trilha'],
    // R3.4: a retrospectiva de dezembro (a casca fica em 07-perfil.js)
    ['retrospectiva', 'RETROSPECTIVA', 'Contado no seu aparelho. Só você vê.', '', 'a retrospectiva de dezembro'],
    // R4.2: a aba Oração da célula (a casca que pede a peça fica em 08b-propositos.js)
    ['oracao', 'ORACAO', 'Pedidos para rever', '', 'a aba Oração da célula'],
  ];
  const servidorTexto = readFileSync(join(AQUI, 'servidor.mjs'), 'utf8');
  for (const [nome, variavel, marca, antigo, rotulo] of PECAS) {
    const arquivo = (html.match(new RegExp('window\\.' + variavel + '="([^"]*)"')) || [])[1] || '';
    checar(new RegExp('^' + nome + '\\.[0-9a-f]{10}\\.js$').test(arquivo) && existsSync(dist(arquivo)) && existsSync(dist(arquivo + '.gz')),
      rotulo + ' sai em arquivo próprio, com versão comprimida (window.' + variavel + ': ' + (arquivo || 'nenhum') + ')');
    checar(!!arquivo && sw.includes('"' + arquivo + '"') && sw.includes("'caminho-telas'"), rotulo + ' fica no cache "caminho-telas" do service worker, para abrir sem rede');
    checar(!html.includes(marca), rotulo + ' não está embutido no index.html (achei "' + marca + '")');
    checar((!antigo || !existsSync(join(AQUI, 'src', 'app', antigo))) && existsSync(join(AQUI, 'src', 'sob-demanda', nome + '.js')), rotulo + ' mora em src/sob-demanda/, fora dos módulos do index.html');
    checar(!!arquivo && existsSync(dist(arquivo)) && readFileSync(dist(arquivo), 'utf8').includes(marca) && !readFileSync(dist(arquivo), 'utf8').includes('/*ESTILO_PECA*/'),
      rotulo + ' leva o próprio código (e o estilo, quando tem)');
    // como todo .js do app: só com sessão (não é público como os mapas e as fontes)
    checar(!servidorTexto.match(/const PUBLICO_COM_RESUMO = .*/)[0].includes(nome.toUpperCase()), rotulo + ' só sai do servidor com sessão');
  }
  // O Praticar abria sem rede mesmo nunca aberto quando morava no index: a peça dele é guardada já
  // na instalação do service worker (DE_ANTEMAO), e as outras continuam guardadas quando pedidas
  {
    const praticar = (html.match(/window\.PRATICAR="([^"]*)"/) || [])[1] || '';
    // R3.1: o cartão da temporada fica na Trilha, que abre sem rede: a peça também vem de antemão
    const temporadas = (html.match(/window\.TEMPORADAS="([^"]*)"/) || [])[1] || '';
    const antemao = JSON.parse((sw.match(/const DE_ANTEMAO = (\[[^\]]*\]);/) || [])[1] || '[]');
    checar(!!praticar && !!temporadas && JSON.stringify(antemao) === JSON.stringify([praticar, temporadas]) && /caches\.open\(CACHE_TELAS\)\)\s*\.then\(\(c\) => Promise\.all\(DE_ANTEMAO/.test(sw),
      'o service worker guarda as peças do Praticar e das temporadas já na instalação (' + JSON.stringify(antemao) + ')');
    checar(html.includes('CC.vistaPraticar') && html.includes('CC.fecharPratica') && !html.includes('CC.praticarTela =') && !html.includes('cartao-pratica c-'),
      'no index fica só a casca do Praticar');
  }
  // R2.2: a festa do primeiro Dia lido mora na peça do Dia lido, e os pedidos continuam depois
  // do "Voltar à trilha" (depoisDoPrimeiroDia), nunca antes da primeira leitura
  {
    const diaLido = (html.match(/window\.DIA_LIDO="([^"]*)"/) || [])[1] || '';
    const codigo = diaLido ? readFileSync(dist(diaLido), 'utf8') : '';
    checar(codigo.includes('data-primeiro-dia') && codigo.includes('Seu primeiro dia com a Palavra!') && !html.includes('Seu primeiro dia com a Palavra!')
      && /\[data-voltar-trilha\]'\)\.onclick = \(\) => \{[\s\S]{0,300}depoisDoPrimeiroDia\(\)/.test(codigo),
    'o primeiro Dia lido festeja na peça do Dia lido, e os pedidos vêm só no "Voltar à trilha"');
    // R2.3: a preferência de pular a festa mora na peça, e a festa curta tira só o que é festa
    checar(codigo.includes('Mostrar a comemoração completa') && codigo.includes("'cc.diaLido.festa'") && !html.includes('Mostrar a comemoração completa')
      && /if \(festa\) CC\.arte\.confete/.test(codigo), 'pular a festa: a preferência e o Dia lido sóbrio moram na peça do Dia lido');
  }
  // As peças do estudo juntam mais de um arquivo: as regras puras vão com a tela, e o leitor de
  // marcas (o mesmo do servidor) vai com o preparo. O estudo antigo saiu do index.
  {
    const arquivo = (variavel) => (html.match(new RegExp('window\\.' + variavel + '="([^"]*)"')) || [])[1] || '';
    const celula = arquivo('ESTUDO_CELULA') ? readFileSync(dist(arquivo('ESTUDO_CELULA')), 'utf8') : '';
    const preparo = arquivo('ESTUDO_PREPARO') ? readFileSync(dist(arquivo('ESTUDO_PREPARO')), 'utf8') : '';
    checar(celula.includes('CC.estudoRegras =') && celula.includes('CC.estudoCelula =') && celula.indexOf('CC.estudoRegras =') < celula.indexOf('CC.estudoCelula ='),
      'a peça estudo-celula leva as regras (estudo-regras.js) antes da tela');
    checar(preparo.includes('CC.lerEstudo =') && preparo.includes('CC.estudoPreparo =') && preparo.indexOf('CC.lerEstudo =') < preparo.indexOf('CC.estudoPreparo ='),
      'a peça estudo-preparo leva o leitor de marcas (estudo-marcas.js) antes do editor');
    // Fase 2: a lista e a leitura dos estudos anteriores, "Quem não veio" e a impressão moram na peça
    checar(celula.includes('mesa-anteriores') && celula.includes('paraQuemFaltou') && celula.includes('@media print') && !html.includes('mesa-anteriores') && !html.includes('mesa-impressao'),
      'os estudos anteriores, "Quem não veio" e a impressão estão na peça estudo-celula, fora do index.html');
    checar(preparo.includes('data-combinado') && !html.includes('data-combinado'), 'o campo do combinado está na peça do preparo, fora do index.html');
    // B16 e B17: quem não entrou no desafio em grupo não aparece apagado nem pelo nome, e o convite tem botão
    checar(!/\.dsf-membro\.fora/.test(html) && !html.includes('Ainda não entrou') && html.includes('data-escolher-desafio-grupo') && html.includes("'convidado', 'convidados'"),
      'o desafio em grupo conta os convidados sem nome nem opacidade, e o convite leva até a lista de desafios');
    // As folhas de quem conduz (celula-conduz.js) vão na peça do estudo, para a folga do index
    checar(celula.includes('CC.celulaConduz =') && celula.includes('Quem foi ao encontro?') && celula.includes('data-todos-vieram') && !html.includes('data-todos-vieram') && !html.includes('data-confirmar-multiplicar'),
      'as folhas de quem conduz (presença, dia do encontro, recado, multiplicar) estão na peça estudo-celula, fora do index.html');
    checar(!/folhaPrepararEstudo|montarEstudo|estudoEmTexto|semanaDoEstudo|PERGUNTAS_ACOLHIDA/.test(html) && html.includes('CC.apoioCelula'),
      'o estudo antigo (preparar, montar, texto do grupo) saiu do index.html; fica a casca');
  }
  // o que continua no index: o cartão dos mapas, a casca da rota do mapa e o item do Mais do painel
  checar(html.includes('.cartao-mapas{') && html.includes('CC.cartaoMapas') && html.includes('window.MAPAS='), 'o cartão e a lista dos mapas continuam no index.html');
  checar(html.includes('Painel do administrador') && html.includes('CC.vistaPainel') && /window\.AVISO_TELA="aviso-tela\.[0-9a-f]{10}\.js"/.test(html), 'o item do painel, a casca dele e o nome da tela do aviso continuam no index.html');
}

// =========================================================================
secao('referências da Bíblia num lugar só (01-nucleo.js)');
// =========================================================================
// A tabela dos 66 e o leitor de referências moram em 01-nucleo.js: o servidor, o leitor de marcas
// do estudo da célula e o editor de notas usam os mesmos. Aqui no mesmo contexto que o servidor
// monta em carregarRegras (01-nucleo, 02-estado e 02b-jogo). Casos de docs/a-mesa-fase1.md, 2.5 C.
const ctxEstudo = createContext({
  window: { DADOS: D }, console, Date, Math, JSON, Object, Set, Map, Number, String, Array, Boolean, Intl,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: { documentElement: { dataset: {} }, querySelector: () => null },
  fetch: () => Promise.reject(new Error('sem rede no teste')),
  setTimeout, clearTimeout, location: { protocol: 'file:' }, navigator: {}, addEventListener: () => {},
});
for (const f of ['01-nucleo.js', '02-estado.js', '02b-jogo.js']) runInContext(readFileSync(join(AQUI, 'src', 'app', f), 'utf8'), ctxEstudo, { filename: f });
const capitulosDoPlano = ctxEstudo.window.CC.capitulosDoPlano(D.plano);
{
  const C = ctxEstudo.window.CC;
  const capitulos = capitulosDoPlano;
  const refDe = (t) => { const r = C.lerRefLivre(t, capitulos); return r ? C.escreverRef(r.livro, r.cap, r.de, r.ate) : null; };
  // --- a tabela dos livros num lugar só ---
  checar(C.LIVROS.length === 66 && Object.keys(capitulos).length === 66 && capitulos['Salmos'] === 150 && capitulos['Judas'] === 1,
    'a tabela dos 66 mora em 01-nucleo.js, e o plano dá quantos capítulos cada livro tem');
  const trilhaFonte = readFileSync(join(AQUI, 'src', 'app', '03-trilha.js'), 'utf8');
  checar(!trilhaFonte.includes("'Deuteronômio': 'Dt'") && trilhaFonte.includes('CC.LIVROS.map') && html.split("['Deuteronômio', 0, 'Dt']").length === 2,
    'a trilha monta as abreviaturas da tabela, e o index.html leva a tabela uma vez só');

  // --- C. referências (casos 16 a 23) ---
  checar(['Efésios 6:12', 'Ef 6.12', 'Ef 6:12', 'efésios 6,12', 'Efésios 6.12'].every((t) => refDe(t) === 'Efésios 6.12'), '16. as formas de Efésios 6.12 dão a mesma referência');
  checar(['Lucas 11:24–26', 'Lc 11.24-26', 'Lucas 11.24 - 26'].every((t) => refDe(t) === 'Lucas 11.24-26'), '17. trecho com meia-risca, sigla ou espaço dá Lucas 11.24-26');
  checar(['1 Pedro 5:8', '1Pe 5.8', '1 Pe 5.8', '1Pedro 5.8'].every((t) => refDe(t) === '1 Pedro 5.8'), '18. livro com número, junto ou separado, e a sigla dão 1 Pedro 5.8');
  checar(refDe('Salmo 23.1') === 'Salmos 23.1' && refDe('Cantares 2.4') === 'Cânticos 2.4' && refDe('Cântico dos Cânticos 2.4') === 'Cânticos 2.4', '21. Salmo e Cantares são apelidos de Salmos e Cânticos');
  checar(refDe('Efésios 6') === 'Efésios 6' && C.lerRefLivre('Efésios 6', capitulos).inteiro && refDe('Ef 6') === null, 'o capítulo inteiro vale com o nome do livro, nunca só com a sigla');
  checar(refDe('Os 3 primeiros dias') === null && refDe('Os 3') === null && refDe('Efésios 99.1') === null && refDe('João 3.18-16') === null && refDe('Efésios 5.21-6.9') === null,
    '22. sigla sem versículo, capítulo que não existe, trecho de trás para frente e trecho que cruza capítulos não são uma referência inteira');
  {
    const achadas = C.refsNoTexto('Os 3 primeiros dias, os números 3 e 4, Em Lucas 11:24–26, segundo 1 Pedro 5.8 e Efésios 5.21-6.9.', capitulos)
      .map((r) => C.escreverRef(r.livro, r.cap, r.de, r.ate) + (r.maiuscula ? '' : ' (minúscula)'));
    checar(JSON.stringify(achadas) === JSON.stringify(['Números 3 (minúscula)', 'Lucas 11.24-26', '1 Pedro 5.8', 'Efésios 5.21']),
      'no meio de um texto, o leitor acha as referências, marca a minúscula e fica com a primeira parte do trecho que cruza capítulos');
  }
  checar(C.escreverRef('Efésios', 6, 12, 12) === 'Efésios 6.12' && C.escreverRef('Efésios', 6, 0, 0) === 'Efésios 6', 'escreverRef escreve o capítulo inteiro sem versículo');
}

// =========================================================================
secao('leitor de marcas do estudo da célula (À Mesa)');
// =========================================================================
// O leitor (src/sob-demanda/estudo-marcas.js) roda no mesmo contexto do servidor: o que a prévia
// do líder mostra é o que o servidor relê e grava. Casos de docs/a-mesa-fase1.md, seção 2.5.
runInContext(readFileSync(join(AQUI, 'src', 'sob-demanda', 'estudo-marcas.js'), 'utf8'), ctxEstudo, { filename: 'estudo-marcas.js' });
{
  const C = ctxEstudo.window.CC;
  const capitulos = capitulosDoPlano;
  const ler = (texto, opcoes = {}) => C.lerEstudo(texto, { capitulos, ...opcoes });
  const semL = (blocos) => blocos.map(({ l, ...b }) => b);

  // --- C. as referências dentro do estudo ---
  checar(ler('T\nefésios 6,12').blocos[0].ref === 'Efésios 6.12', '16. a referência sozinha na linha vale até com o livro em minúscula');
  {
    const r = ler('T\nEfésios 6');
    checar(JSON.stringify(semL(r.blocos)) === JSON.stringify([{ t: 'versiculo', ref: 'Efésios 6.1-10', escrito: 'Efésios 6' }])
      && r.avisos.length === 1 && r.avisos[0].tipo === 'capitulo' && r.avisos[0].mostra === 'Efésios 6.1-10', '19. o capítulo inteiro vira o cartão dos 10 primeiros, com o aviso');
    const l = ler('T\nEf 6.10-20');
    checar(l.blocos[0].ref === 'Efésios 6.10-19' && l.blocos[0].escrito === 'Efésios 6.10-20' && l.avisos[0].tipo === 'longo', '20. o trecho longo mostra os 10 primeiros, com o aviso');
    const curto = ler('T\nSalmos 117', { versiculos: (livro, cap) => (livro === 'Salmos' && cap === 117 ? 2 : 0) });
    checar(curto.blocos[0].ref === 'Salmos 117.1-2' && !curto.avisos.length, 'com a contagem de versículos, o capítulo curto aparece inteiro, sem aviso');
    const falta = ler('T\nEfésios 6.99', { versiculos: () => 24 });
    checar(falta.avisos.some((a) => a.tipo === 'sem-versiculo' && a.ref === 'Efésios 6.99'), 'um versículo que a Bíblia do app não tem gera o aviso');
  }
  {
    const meio = ler('T\nOs 3 primeiros dias, os números 3 e 4, Efésios 99.1 e João 3.18-16 ficam como texto.');
    checar(meio.blocos.length === 1 && meio.blocos[0].t === 'texto' && !meio.sugestoes.length,
      '22. sigla sem versículo, minúscula no meio do texto, capítulo que não existe e trecho de trás para frente não viram cartão nem sugestão');
    const cruza = ler('T\nEfésios 5.21-6.9');
    checar(JSON.stringify(semL(cruza.blocos)) === JSON.stringify([{ t: 'versiculo', ref: 'Efésios 5.21' }, { t: 'texto', texto: 'Efésios 5.21-6.9' }]), '23. o trecho que cruza capítulos vira o cartão da primeira parte, e a linha fica como texto');
  }

  // --- A. o estudo do dono (casos 1 a 12) ---
  const linhasDono = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo.txt'), 'utf8').replace(/\s+$/, '').split('\n');
  linhasDono[linhasDono.length - 1] = 'Para guardar: ' + linhasDono[linhasDono.length - 1];
  const dono = linhasDono.join('\n');
  const r = ler(dono);
  checar(r.titulo === 'Batalha espiritual, vigilância e Armadura de Deus' && r.linhaTitulo === 0, '1. o título sai sem "Estudo:"');
  const topicos = r.blocos.filter((b) => b.t === 'topico');
  checar(topicos.map((b) => b.n).join() === '1,2,3,4,5' && topicos[0].texto === 'Principados, potestades e dominadores' && topicos[4].texto === 'Jejum e oração: vigilância espiritual'
    && r.blocos.filter((b) => b.t === 'conclusao').length === 1, '2. cinco tópicos, de 1 a 5, e a conclusão');
  const ordem = 'texto versiculo topico texto texto topico texto texto texto topico texto versiculo texto texto topico texto versiculo texto seta texto versiculo topico texto texto texto texto seta conclusao texto versiculo texto guardar';
  checar(r.blocos.map((b) => b.t).join(' ') === ordem, '3. as 32 partes vêm na ordem do mock (' + r.blocos.length + ')');
  checar(r.blocos[17].texto === 'Efésios 6:13–17 apresenta:' && r.blocos[16].ref === 'Efésios 6.13-17', '3. o cartão de Efésios 6.13-17 entra antes da linha "apresenta:"');
  checar(JSON.stringify(r.refs) === JSON.stringify(['Efésios 6.12', '1 Pedro 5.8', 'Efésios 6.13-17', 'Efésios 6.18', 'Efésios 6.10']), '4. os cinco cartões, na ordem');
  checar(r.trocas.length === 4 && r.trocas.filter((t) => t.de === 'NVI').map((t) => t.ref).join() === 'Efésios 6.12' && !r.trocas.some((t) => t.ref === 'Efésios 6.13-17'),
    '5. quatro trocas, só a de Efésios 6.12 marcada NVI; Efésios 6.13-17 era só a referência');
  checar(JSON.stringify(r.sugestoes) === JSON.stringify([{ bloco: 6, ref: 'Lucas 11.24-26' }]), '6. a única sugestão é Lucas 11.24-26, no Tópico 2');
  const setas = r.blocos.filter((b) => b.t === 'seta');
  checar(setas.length === 2 && setas.every((b) => b.itens.length === 6 && !b.destaque) && setas[0].itens[5][0] === 'Espada do Espírito' && setas[0].itens[5][1] === 'a Palavra de Deus.',
    '7. as duas listas com seta, de 6 pares, sem destaque quando coladas sem negrito');
  const comAsteriscos = dono.replace(/^(Jejum|Oração|Palavra|Fé|Vigilância|Obediência) → (.+)$/gm, '*$1 → $2*');
  checar(ler(comAsteriscos).blocos.filter((b) => b.t === 'seta')[1].destaque === true, '7. o resumo do Tópico 5 com o negrito do Word vira lista em destaque');
  checar(r.blocos[31].t === 'guardar' && r.blocos[31].texto === 'Não basta limpar a casa. É preciso permitir que Deus habite nela.', '8. "Para guardar" traz a última frase');
  checar(!['A nossa luta', 'Estejam alertas e vigiem.”', 'Orem no Espírito', 'Fortaleça-se'].some((t) => r.fonte.includes(t)) && r.fonte.length < 3000,
    '9. a fonte limpa não guarda as citações de outra tradução (' + r.fonte.length + ' caracteres)');
  const relido = ler(r.fonte);
  checar(JSON.stringify(semL(relido.blocos)) === JSON.stringify(semL(r.blocos)) && relido.trocas.length === 0 && relido.fonte === r.fonte, '10. ler a fonte limpa de novo dá as mesmas partes e nenhuma troca');
  checar(ler(dono, { semCartao: ['Lucas 11.24-26'] }).sugestoes.length === 0, '11. a sugestão recusada some');
  {
    const ls = dono.split('\n');
    ls.splice(8, 0, 'Lucas 11.24-26');
    const comLucas = ler(ls.join('\n'));
    checar(comLucas.refs.length === 6 && comLucas.refs[1] === 'Lucas 11.24-26' && !comLucas.sugestoes.length, '12. "Mostrar o cartão" põe Lucas como segundo cartão, e a sugestão some');
  }
  const esperado = JSON.parse(readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo-leitura.json'), 'utf8'));
  checar(JSON.stringify({ titulo: r.titulo, blocos: semL(r.blocos), refs: r.refs, perguntas: r.perguntas, trocas: r.trocas, sugestoes: r.sugestoes, avisos: r.avisos, fonte: r.fonte }) === JSON.stringify(esperado),
    'o estudo do dono dá exatamente ferramentas/estudo-exemplo-leitura.json (os dados de exemplo do cliente)');

  // --- B. o texto copiado do PDF (casos 13 a 15) ---
  const pdf = ler(readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo-pdf.txt'), 'utf8'));
  checar(pdf.titulo.startsWith('Batalha espiritual') && pdf.blocos[1].t === 'versiculo' && pdf.trocas[0].ref === 'Efésios 6.12' && pdf.trocas[0].de === 'NVI'
    && pdf.blocos.some((b) => b.t === 'conclusao'), '13. "nn Estudo:", "n Efésios 6:12" e "n Conclusão" da cópia do PDF são entendidos');
  const setasPdf = pdf.blocos.filter((b) => b.t === 'seta');
  checar(setasPdf.length === 2 && setasPdf[1].itens.length === 6 && setasPdf[1].itens[5].join(' ') === 'Obediência firmeza.', '14. a linha com seis "®" do resumo vira uma lista de 6 pares');
  const iArmadura = pdf.blocos.indexOf(setasPdf[0]);
  checar(setasPdf[0].itens.length === 6 && setasPdf[0].itens[0][0] === 'Cinturão da verdade' && setasPdf[0].itens[5][1] === 'a Palavra de Deus.'
    && pdf.blocos[iArmadura + 1].t === 'texto' && pdf.blocos[iArmadura + 1].texto === 'E Paulo acrescenta algo fundamental:', '15. a armadura vira 6 pares, e "E Paulo acrescenta" vira um texto depois da lista');

  // --- D. as outras marcas (casos 24 a 29) ---
  checar(JSON.stringify(semL(ler('T\n> Quem não vigia, cai. — Spurgeon').blocos)) === JSON.stringify([{ t: 'citacao', texto: 'Quem não vigia, cai.', autor: 'Spurgeon' }]), '24. frase de alguém com o autor');
  checar(JSON.stringify(semL(ler('T\nFé -> confiança.\nAmor => serviço.').blocos)) === JSON.stringify([{ t: 'seta', itens: [['Fé', 'confiança.'], ['Amor', 'serviço.']], destaque: false }]), '25. "->" e "=>" também fazem lista com seta');
  {
    const duas = ler('T\nPerguntas:\n1. O que mais marcou você?\n2. O que muda na sua semana?');
    checar(JSON.stringify(duas.perguntas) === JSON.stringify(['O que mais marcou você?', 'O que muda na sua semana?']) && duas.blocos.length === 0, '26. a seção "Perguntas" vai para as perguntas, sem o número');
    const oito = ler('T\nPara conversar\n' + [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n + '. Pergunta ' + n + '?').join('\n'));
    checar(oito.perguntas.length === 6 && oito.avisos.length === 1 && oito.avisos[0].tipo === 'perguntas-demais' && oito.avisos[0].perguntas.length === 2, '26. com 8 perguntas, ficam 6 e um aviso');
  }
  checar(JSON.stringify(semL(ler('T\nConclusão: Deus é fiel.').blocos)) === JSON.stringify([{ t: 'conclusao' }, { t: 'texto', texto: 'Deus é fiel.' }]), '27. "Conclusão: ..." vira a conclusão e um texto');
  checar(JSON.stringify(semL(ler('T\n**Para guardar:** Fiquem firmes.\nTexto com **negrito**.').blocos)) === JSON.stringify([{ t: 'guardar', texto: 'Fiquem firmes.' }, { t: 'texto', texto: 'Texto com *negrito*.' }]),
    '28. "**Para guardar:**" vira a frase para guardar, e **negrito** vira *negrito*');
  checar(['', '   \n \n'].every((t) => { const x = ler(t); return x.titulo === '' && x.blocos.length === 0 && x.refs.length === 0; }), '29. texto vazio não tem título nem partes');
  checar(ler('1. Um tópico logo de cara\nTexto').titulo === '', 'a primeira linha que já é marca deixa o estudo sem título');
  checar(!/[—–“”→®]/.test(readFileSync(join(AQUI, 'src', 'sob-demanda', 'estudo-marcas.js'), 'utf8')), 'o leitor escreve as letras especiais como escape (a varredura de travessão não o acusa)');

  // --- as citações de outra tradução, em todas as formas que o líder cola (revisão de 17/10) ---
  {
    const Q = '\u201cA nossa luta não é contra seres humanos, mas contra os poderes\u201d';
    const umCartao = (linha, de) => {
      const x = ler('Título\n' + linha);
      const relida = ler(x.fonte);
      return x.blocos.length === 1 && x.blocos[0].t === 'versiculo' && x.blocos[0].ref === 'Efésios 6.12' && x.trocas.length === 1 && x.trocas[0].de === de
        && !x.fonte.includes('nossa luta') && JSON.stringify(semL(relida.blocos)) === JSON.stringify(semL(x.blocos)) && !relida.trocas.length;
    };
    const formas = [
      ['Efésios 6:12 ' + Q + ' NVI', 'NVI'], ['Efésios 6:12 (NVI) ' + Q, 'NVI'], ['Efésios 6:12 (NVI): ' + Q, 'NVI'], ['Efésios 6:12 NVI \u2014 ' + Q, 'NVI'],
      ['Efésios 6:12 \u2013 ' + Q + ' \u2013 NVI', 'NVI'], ['Efésios 6.12 \u2014 ' + Q + ' (Nova Versão Internacional)', 'Nova Versão Internacional'],
      ['Efésios 6:12 \u2018A nossa luta não é contra seres humanos\u2019', ''], ['Efésios 6:12 - A nossa luta não é contra seres humanos, mas contra os poderes (NVI)', 'NVI'],
      [Q + ' (Ef 6.12 NVI)', 'NVI'], ['Efésios 6:12\n' + Q + ' (NVI)', 'NVI'], ['Efésios 6:12 (NVI)\n' + Q, 'NVI'], [Q + ' (ARA)\nEfésios 6:12', 'ARA'],
      ['Efésios 6:12\n> ' + Q, ''], ['*Leiam juntos:* Efésios 6.12 (NBV)\n' + Q, 'NBV'],
    ];
    const falhou = formas.filter(([l, de]) => !umCartao(l, de)).map(([l]) => l.slice(0, 40));
    checar(!falhou.length, 'cada forma de citação (sigla antes ou depois, por extenso, aspas simples, sem aspas com a sigla, a referência e o texto em duas linhas) vira o cartão com a troca' + (falhou.length ? ': ' + falhou.join(' | ') : ''));
    const citou = (linha) => { const x = ler('Título\n' + linha); return { x, relida: ler(x.fonte) }; };
    {
      const { x, relida } = citou('Para guardar: Efésios 6:10 \u201cFortaleça-se no Senhor e na força do seu poder.\u201d (NVI)');
      checar(JSON.stringify(semL(x.blocos)) === JSON.stringify([{ t: 'versiculo', ref: 'Efésios 6.10' }, { t: 'guardar', texto: 'Efésios 6.10' }]) && x.trocas[0].de === 'NVI'
        && JSON.stringify(semL(relida.blocos)) === JSON.stringify(semL(x.blocos)), '"Para guardar:" com a citação: o cartão entra, e a frase para guardar fica com a referência');
    }
    {
      const { x, relida } = citou('Conclusão: \u201cFortaleça-se no Senhor e na força do seu poder.\u201d (Efésios 6:10)');
      checar(JSON.stringify(semL(x.blocos)) === JSON.stringify([{ t: 'conclusao' }, { t: 'versiculo', ref: 'Efésios 6.10' }]) && x.trocas.length === 1
        && JSON.stringify(semL(relida.blocos)) === JSON.stringify(semL(x.blocos)), '"Conclusão:" com a citação: a conclusão e o cartão, sem o texto citado');
    }
    {
      const { x, relida } = citou('1. Efésios 6:10 \u201c' + 'Fortaleça-se no Senhor e na força do seu poder. '.repeat(4) + '\u201d (NVI)');
      checar(JSON.stringify(semL(x.blocos)) === JSON.stringify([{ t: 'topico', n: 1, texto: 'Efésios 6.10' }, { t: 'versiculo', ref: 'Efésios 6.10' }]) && !x.fonte.includes('Fortaleça-se')
        && JSON.stringify(semL(relida.blocos)) === JSON.stringify(semL(x.blocos)), 'o tópico que cita o versículo (mesmo longo) fica com a referência, e o cartão vem logo abaixo');
    }
    {
      const sem = ler('Título\nEfésios 6:12 - Pois a nossa luta não é contra seres humanos, mas contra os poderes');
      checar(JSON.stringify(semL(sem.blocos).map((b) => b.t)) === '["versiculo","texto"]' && !sem.trocas.length && sem.avisos.some((a) => a.tipo === 'citacao' && a.bloco === 1 && a.ref === 'Efésios 6.12'),
        'a referência, um travessão e um texto longo, sem aspas e sem sigla: o cartão entra antes, a linha fica e a prévia avisa');
      const meio = ler('Título\nEfésios 6:12 diz que \u201ca nossa luta não é contra pessoas\u201d, e isso muda tudo.');
      checar(meio.avisos.some((a) => a.tipo === 'citacao' && a.bloco === 1), 'a referência no começo e um trecho entre aspas no meio da frase: a prévia avisa');
      const semRef = ler('Título\n> \u201cEstejam alertas e vigiem.\u201d (NVI)\nUm texto que termina na sigla (NVI)');
      checar(semRef.avisos.filter((a) => a.tipo === 'citacao').length === 2 && semRef.blocos[0].t === 'citacao' && semRef.blocos[0].autor === '', 'a citação com a sigla e sem a referência fica, com o aviso (a sigla não vira autor)');
      checar(!r.avisos.some((a) => a.tipo === 'citacao'), 'no estudo do dono, nenhum aviso de citação (a "casa varrida" de Lucas e o "tenha medo" da conclusão são do texto)');
    }
    {
      const zap = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo-grupo.txt'), 'utf8').replace('{{DATA}}', 'quinta, 22/10')
        .replace('{{NBV Efésios 6.12}}', 'Pois nós não estamos lutando contra seres humanos').replace('{{ENDERECO}}', 'https://exemplo.app');
      const z = ler(zap);
      checar(z.titulo === 'Batalha espiritual, vigilância e Armadura de Deus' && JSON.stringify(z.refs) === JSON.stringify(['Efésios 6.12', '1 Pedro 5.8', 'Efésios 6.13-17', 'Efésios 6.18', 'Efésios 6.10'])
        && z.trocas.length === 1 && !z.fonte.includes('Pois nós não') && JSON.stringify(z.sugestoes.map((x) => x.ref)) === '["Lucas 11.24-26"]',
      'o texto do grupo colado de volta: os 5 cartões ("Leiam juntos:" e "Leiam:"), a citação da NBV trocada e Lucas como sugestão');
      checar(z.perguntas.length === 2 && !/Para o encontro de|Conheça o app|Para ler cada versículo/.test(z.fonte) && z.blocos[z.blocos.length - 1].t === 'guardar',
        'e as linhas que o app escreve (a data, o rodapé) ficam fora; as perguntas numeradas param no rodapé');
    }
  }

  // --- a lista colada do Word: o marcador sai (com o tab do texto puro, ou o ponto do meio) ---
  checar(JSON.stringify(semL(ler('Título\n\u00b7 Efésios 6:12\n\u00b7\tAmor \u2192 dar\no\tUm subitem\nn\tUm parágrafo\no texto segue').blocos))
    === JSON.stringify([{ t: 'versiculo', ref: 'Efésios 6.12' }, { t: 'seta', itens: [['Amor', 'dar']], destaque: false }, { t: 'texto', texto: 'Um subitem' }, { t: 'texto', texto: 'Um parágrafo' }, { t: 'texto', texto: 'o texto segue' }]),
  'o ponto do meio e os marcadores do Word com tab ("o", "n") saem do começo da linha; o "o" do texto fica');

  // --- as outras bordas do leitor (revisão de 17/10) ---
  checar(ler('João 3:16 \u2013 O amor de Deus\nTexto').titulo === 'João 3:16 \u2013 O amor de Deus' && ler('*Romanos 8:28-39: Mais que vencedores*\nTexto').titulo === 'Romanos 8:28-39: Mais que vencedores',
    'o título que começa por uma referência com um resto curto continua sendo o título');
  checar(JSON.stringify(semL(ler('Título\n\u2192 só sentido\nitem \u2192\n\u2192').blocos).map((b) => b.t)) === '["texto","texto","texto"]', 'a seta sem um dos lados fica como texto, e não como lista');
  {
    const x = ler('Título\nEfésios 7:1\nMarcos 20 anos de ministério.');
    checar(x.avisos.length === 1 && x.avisos[0].tipo === 'sem-versiculo' && x.avisos[0].ref === 'Efésios 7.1' && x.avisos[0].bloco === 0,
      'a linha que é a referência de um capítulo que não existe ganha o aviso; "Marcos 20 anos" no começo de uma frase não');
  }
  checar(JSON.stringify(semL(ler('Título\n> \u201cQuem tem Deus tem tudo.\u201d (Spurgeon)\n> \u201cQuem tem Deus tem tudo.\u201d Spurgeon').blocos))
    === JSON.stringify([{ t: 'citacao', texto: 'Quem tem Deus tem tudo.', autor: 'Spurgeon' }, { t: 'citacao', texto: 'Quem tem Deus tem tudo.', autor: 'Spurgeon' }]),
  'a frase de alguém com o autor entre parênteses, ou solto depois das aspas, separa o autor e tira as aspas');
  {
    const p = ler('Começo da palavra.\nEfésios 6:12 \u201cA nossa luta\u201d (NVI)', { semTitulo: true });
    checar(p.titulo === '' && p.fonte === 'Começo da palavra.\nEfésios 6.12' && p.trocas.length === 1, 'sem título (a palavra do líder na semana e no trecho), a primeira linha é texto, e a citação vira a referência');
  }

  // --- o tempo do leitor: o servidor o roda antes de qualquer teto, então nada pode travá-lo ---
  {
    let t0 = Date.now();
    const espacos = ler('T\nEfésios 6:12 "a"' + '\u1680'.repeat(2400) + 'x');
    checar(Date.now() - t0 < 100 && espacos.blocos.length >= 1, 'uma fila de 2.400 espaços U+1680 depois da citação é lida em menos de 100 ms (' + (Date.now() - t0) + ' ms)');
    checar(ler('T\nA\u1680\u3000\u00a0\tB').blocos[0].texto === 'A B', 'todo tipo de espaço vira um espaço só');
    t0 = Date.now();
    const longa = ler('T\n> "' + '" - '.repeat(1500) + 'x');
    checar(Date.now() - t0 < 100 && longa.blocos.length === 1 && longa.blocos[0].t === 'texto', 'uma linha de mais de 3.000 caracteres vira texto, sem procurar marca (' + (Date.now() - t0) + ' ms)');
  }
}

// =========================================================================
secao('regras de progresso');
// =========================================================================
const contexto = createContext({
  window: { DADOS: D }, console, Date, Math, JSON, Object, Set, Map, Number, String, Array, Boolean, Intl,
  fetch: () => Promise.reject(new Error('sem servidor no teste')),
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: { documentElement: { dataset: {} }, querySelector: () => null },
  setTimeout, clearTimeout, Blob: class {}, URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
  addEventListener: () => {}, location: { protocol: 'file:' }, navigator: {},
});
for (const f of ['01-nucleo.js', '02-estado.js', '04b-leitor.js', '04c-reflexao.js']) {
  runInContext(readFileSync(join(AQUI, 'src', 'app', f), 'utf8'), contexto, { filename: f });
}
const CC = contexto.window.CC;

// --- guardar, pensar, orar ---
{
  const nbv = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', 'nbv.json'), 'utf8'));
  const blivre = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', 'blivre.json'), 'utf8'));
  const existe = (b, ref) => {
    const m = /^(.+?) (\d+)\.(\d+)(?:-(\d+))?$/.exec(ref);
    const cap = m && ((b.livros[m[1]] || [])[Number(m[2]) - 1] || []);
    const de = m && Number(m[3]);
    const ate = m && Number(m[4] || m[3]);
    return !!m && ate - de <= 2 && cap.slice(de - 1, ate).length === ate - de + 1 && cap.slice(de - 1, ate).every(Boolean);
  };
  const semReflexao = [];
  const foraDaLeitura = [];
  const semTexto = [];
  for (const d of D.plano) {
    const r = CC.reflexaoDoDia(d.numero);
    if (!r.ref && !r.nota) { semReflexao.push(d.numero); continue; }
    // 2 ou 3 perguntas: as reflexões revistas têm a quantidade que o texto pede
    if (r.perguntas.length < 2 || r.perguntas.length > 3 || r.oracao.length !== 3) semReflexao.push(d.numero);
    if (!r.ref) continue;
    const m = /^(.+?) (\d+)\./.exec(r.ref);
    if (!d.trechos.some((t) => t.livro === m[1] && Number(m[2]) >= t.de && Number(m[2]) <= t.ate)) foraDaLeitura.push(d.numero);
    if (!existe(nbv, r.ref) || !existe(blivre, r.ref)) semTexto.push(d.numero);
  }
  checar(!semReflexao.length, 'os 365 dias têm versículo ou nota, 2 ou 3 perguntas e três começos de oração' + (semReflexao.length ? ' (' + semReflexao.join(', ') + ')' : ''));
  checar(!foraDaLeitura.length, 'o versículo para guardar está dentro da leitura do dia' + (foraDaLeitura.length ? ' (' + foraDaLeitura.join(', ') + ')' : ''));
  checar(!semTexto.length, 'todo versículo para guardar existe nas duas traduções' + (semTexto.length ? ' (' + semTexto.join(', ') + ')' : ''));

  // Integridade das Bíblias (conferida em 2026-09-23): 66 livros com os mesmos nomes e na
  // mesma ordem, nenhum versículo vazio, e a única diferença de contagem entre as duas é a
  // versificação da NBV, que divide em dois o último versículo de Juízes 5, 1 Samuel 20 e
  // 3 João (31.105 contra 31.102). Uma importação nova que desalinhe capítulos cai aqui.
  const livrosN = Object.keys(nbv.livros);
  const vazio = (b) => Object.values(b.livros).flat().flat().some((v) => !v || !String(v).trim());
  const diferentes = [];
  for (const l of livrosN) (nbv.livros[l] || []).forEach((cap, i) => {
    if (cap.length !== ((blivre.livros[l] || [])[i] || []).length) diferentes.push(l + ' ' + (i + 1));
  });
  checar(livrosN.length === 66 && JSON.stringify(livrosN) === JSON.stringify(Object.keys(blivre.livros))
    && !vazio(nbv) && !vazio(blivre) && diferentes.join() === 'Juízes 5,1 Samuel 20,3 João 1',
    'as duas Bíblias têm os 66 livros alinhados, sem versículo vazio' + (diferentes.join() === 'Juízes 5,1 Samuel 20,3 João 1' ? '' : ' (capítulos diferentes: ' + diferentes.join(', ') + ')'));

  // As notas de versículo do Explorar citavam a NVI, que não tem licença para o app: o texto
  // tem de vir das Bíblias do app, uma versão por tradução.
  const versiculos = Object.values(D.notas).filter((n) => n.pasta === '08 - Versículos' && /^.+ \d+\.\d+(-\d+)?$/.test(n.nome));
  const foraDasBiblias = versiculos.filter((n) => !n.versos || !n.versos.nbv || !n.versos.blivre
    || n.texto !== n.versos.nbv || !n.html.includes('<blockquote data-verso='));
  checar(versiculos.length > 100 && !foraDasBiblias.length, 'as notas de versículo do Explorar trazem o texto da NBV e da Bíblia Livre, e não o da NVI'
    + (foraDasBiblias.length ? ' (' + foraDasBiblias.slice(0, 5).map((n) => n.nome).join(', ') + ')' : ''));
  const livros = Object.values(D.notas).filter((n) => n.pasta === '03 - Livros da Bíblia' && /<h2>Versículo-chave<\/h2>/.test(n.html));
  const chaveForaDasBiblias = livros.filter((n) => !n.versos || !n.versos.nbv || !n.versos.blivre || !/<h2>Versículo-chave<\/h2>\s*<blockquote data-verso=/.test(n.html));
  checar(livros.length === 66 && !chaveForaDasBiblias.length, 'o versículo-chave dos 66 livros vem da NBV e da Bíblia Livre'
    + (chaveForaDasBiblias.length ? ' (' + chaveForaDasBiblias.slice(0, 5).map((n) => n.nome).join(', ') + ')' : ''));
}
// --- a voz humana nos textos de leitura (catálogo .claude/skills/mapa-do-livro/voz.md) ---
// Contexto, procure, guias, Conhecer Jesus e as reflexões já revistas passam pelo mesmo filtro
// dos mapas, fora das citações. Unidade de reflexão só entra em REFLEXOES_NA_VOZ_NOVA depois de
// escrita E revista por outra leitura; daí em diante o teste barra qualquer vício que volte.
{
  const { vozDoTexto } = await import('./ferramentas/checar-mapa.mjs');
  const REFLEXOES_NA_VOZ_NOVA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const achados = [];
  const ver = (onde, t) => { for (const x of vozDoTexto(t)) achados.push(onde + ': ' + x); };
  const PD = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'primeiros-dias.json'), 'utf8'));
  for (const [k, v] of Object.entries(PD.dias)) for (const c of ['titulo', 'sub', 'contexto', 'procure', 'amanha']) if (v[c]) ver('primeiros dias ' + k + ' ' + c, v[c]);
  for (const [k, v] of Object.entries(PD.livros)) ver('primeiros dias, livro ' + k, v);
  for (const [k, v] of Object.entries(PD.guias)) (Array.isArray(v) ? v : [v]).forEach((g) => ver('guia ' + k, g.texto));
  const CJ = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'conhecer.json'), 'utf8'));
  (Array.isArray(CJ.dias) ? CJ.dias : Object.values(CJ.dias)).forEach((d, i) => { for (const c of ['abertura', 'contexto', 'procure', 'repare', 'pergunta']) if (typeof d[c] === 'string') ver('conhecer ' + (i + 1) + ' ' + c, d[c]); });
  for (const u of REFLEXOES_NA_VOZ_NOVA) {
    const R = JSON.parse(readFileSync(join(AQUI, 'ferramentas', 'reflexoes', 'unidade-' + String(u).padStart(2, '0') + '.json'), 'utf8'));
    for (const [dia, lista] of Object.entries(R)) for (const r of lista) [r.titulo, r.texto, ...(r.perguntas || []), ...(r.oracao || [])].forEach((t) => ver('reflexão do dia ' + dia, t));
  }
  // Repetição entre os dias de uma unidade: começo de oração ou de pergunta com as mesmas duas
  // palavras em mais de 20% dos itens vira molde (a Unidade 3 tinha "Hoje eu..." em 15 de 31
  // orações). "Senhor, tu" e "O que você" abaixo disso são o jeito normal de orar e de perguntar.
  for (const u of REFLEXOES_NA_VOZ_NOVA) {
    const R = JSON.parse(readFileSync(join(AQUI, 'ferramentas', 'reflexoes', 'unidade-' + String(u).padStart(2, '0') + '.json'), 'utf8'));
    for (const campo of ['oracao', 'perguntas']) {
      const conta = new Map(); let total = 0;
      for (const lista of Object.values(R)) for (const r of lista) for (const t of r[campo] || []) {
        total++;
        const k = String(t).toLowerCase().replace(/[^a-záéíóúâêôãõç ]/g, '').split(/\s+/).slice(0, 2).join(' ');
        conta.set(k, (conta.get(k) || 0) + 1);
      }
      for (const [k, n] of conta) if (n > Math.max(4, total * 0.2)) achados.push('unidade ' + u + ': ' + n + ' começos de ' + campo + ' com "' + k + '"');
    }
  }
  checar(achados.length === 0, 'os textos de leitura passam no catálogo de voz' + (achados.length ? ' (' + achados.length + '): ' + achados.slice(0, 4).join(' · ') : ''));
}

// --- os primeiros dias: o contexto antes de ler (conteudo/primeiros-dias.json) ---
// O mesmo cuidado das reflexões: toda citação entre aspas existe na NBV da leitura do dia, nada
// de travessão nem emoji, e cada guia aponta para um capítulo e versículos que existem.
{
  const P = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'primeiros-dias.json'), 'utf8'));
  const nbv = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', 'nbv.json'), 'utf8')).livros;
  const normalizar = (t) => String(t).normalize('NFC').toLowerCase().replace(/[“”"'‘’«».,;:!?()[\]…—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  const leituraDe = (n) => normalizar(D.plano[n - 1].trechos.map((t) => (nbv[t.livro] || []).slice(t.de - 1, t.ate).map((c) => c.join(' ')).join(' ')).join(' '));
  const campos = (d) => ['titulo', 'sub', 'contexto', 'procure', 'amanha'].map((k) => d[k] || '');
  const textos = [...Object.values(P.dias).flatMap(campos), ...Object.values(P.guias).map((g) => g.texto), ...Object.values(P.livros), ...P.paradas.map((p) => p.nome)];
  checar(P.paradas.length === 10 && P.paradas.every((p) => p.id && p.nome), 'o mapa da história tem as dez paradas, com nome');
  checar([1, 2, 3, 4, 5, 6, 7].every((n) => P.dias[n] && campos(P.dias[n]).every(Boolean)), 'os dias 1 a 7 têm título, subtítulo, contexto, "procure" e o gancho de amanhã');
  checar(!textos.some((t) => /[—–]/.test(t)), 'os textos dos primeiros dias não têm travessão');
  checar(!textos.some((t) => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t)), 'os textos dos primeiros dias não têm emoji');
  checar(!textos.some((t) => /\bjornada\b|\bmergulh(ar|e)\b|\bdesvend(ar|a)\b/i.test(t)), 'os textos dos primeiros dias não têm os tiques de texto de IA');
  const foraDaNbv = [];
  for (const [n, d] of Object.entries(P.dias)) {
    if (!D.plano[n - 1]) { foraDaNbv.push('dia ' + n + ' não existe no plano'); continue; }
    const L = leituraDe(Number(n));
    for (const k of ['titulo', 'sub', 'contexto', 'procure']) {
      for (const m of String(d[k] || '').matchAll(/“([^”]+)”/g)) if (!L.includes(normalizar(m[1]))) foraDaNbv.push('dia ' + n + ' (' + k + '): ' + m[1]);
    }
  }
  checar(!foraDaNbv.length, 'toda citação do contexto está, palavra por palavra, na NBV da leitura do dia' + (foraDaNbv.length ? ' (' + foraDaNbv.join('; ') + ')' : ''));
  const guiasRuins = Object.entries(P.guias).filter(([chave, g]) => {
    const m = /^(.+) (\d+)$/.exec(chave);
    const cap = m && (nbv[m[1]] || [])[Number(m[2]) - 1];
    if (!cap) return true;
    if (!(g.de >= 1 && g.ate >= g.de && g.ate <= cap.length && g.texto)) return true;
    if (!g.salto) return false;
    const s = /^(\d+):(\d+)$/.exec(String(g.salto));
    const capSalto = s && (nbv[m[1]] || [])[Number(s[1]) - 1];
    return !(capSalto && Number(s[2]) >= 1 && Number(s[2]) <= capSalto.length);
  }).map(([chave]) => chave);
  checar(Object.keys(P.guias).length >= 5 && !guiasRuins.length, 'cada guia de leitura aponta para um capítulo, versículos e salto que existem na NBV' + (guiasRuins.length ? ' (' + guiasRuins.join(', ') + ')' : ''));
  checar(html.includes('"primeirosDias"') || readFileSync(dist(arquivoConteudo), 'utf8').includes('"primeirosDias"'), 'o conteúdo publicado leva os primeiros dias');
  // O checador inteiro do "Onde estamos" (ferramentas/checar-contexto.mjs, menos de um segundo): os
  // cinco campos de cada dia escrito, o gancho de amanhã contra a NBV do dia seguinte, as
  // referências dentro da leitura, o tamanho de cada campo e os guias.
  const { spawnSync } = await import('node:child_process');
  const cc = spawnSync(process.execPath, [join(AQUI, 'ferramentas', 'checar-contexto.mjs')], { encoding: 'utf8' });
  checar(cc.status === 0, 'o "Onde estamos" de cada dia passa no checar-contexto' + (cc.status ? ' (' + (cc.stdout.match(/FALHA.*$/gm) || []).slice(0, 3).join(' · ') + ')' : ''));
}

const dias = (ini, n) => Array.from({ length: n }, (_, i) => somaDias(ini, i));

// --- ofensiva e escudos ---
let s = CC.simularOfensiva(dias('2026-03-01', 3), '2026-03-03');
checar(s.atual === 3 && s.recorde === 3, 'três dias seguidos contam três');
s = CC.simularOfensiva(dias('2026-03-01', 2), '2026-03-03');
checar(s.atual === 2, 'a ofensiva sobrevive ao dia de hoje ainda não lido');
s = CC.simularOfensiva(['2026-03-01', '2026-03-02', '2026-03-04'], '2026-03-04');
checar(s.atual === 3 && s.protegidos.join() === '2026-03-03', 'um dia em branco gasta o escudo e a ofensiva segue');
// (depois da primeira semana: nela vale também o escudo do iniciante, logo abaixo)
s = CC.simularOfensiva([...dias('2026-02-20', 11), '2026-03-06'], '2026-03-06');
checar(s.atual === 1 && !s.protegidos.length && s.escudos === 2, 'buraco maior que os escudos zera sem gastar escudo');
s = CC.simularOfensiva([...dias('2026-03-01', 7), '2026-03-10'], '2026-03-10');
checar(s.atual === 8 && s.protegidos.length === 2, 'sete dias seguidos rendem um escudo a mais, no máximo dois');
s = CC.simularOfensiva(dias('2026-02-20', 11), '2026-03-06');
checar(s.atual === 0 && s.recorde === 11 && s.zerouEm, 'sem ler e sem escudos bastantes, zera e o recorde fica');
// escudo do iniciante (docs/retencao-primeiros-dias.md): na primeira semana, um buraco de até 2
// dias é coberto uma vez, sem gastar os escudos de sempre
s = CC.simularOfensiva(['2026-03-01', '2026-03-04'], '2026-03-04');
checar(s.atual === 2 && s.iniciante === '2026-03-02' && s.protegidos.join() === '2026-03-02,2026-03-03' && s.escudos === 1, 'escudo do iniciante: leu no dia 1, faltou 2 dias e voltou no 4º: a chama segue');
s = CC.simularOfensiva(dias('2026-03-01', 1), '2026-03-04');
checar(s.atual === 1 && !s.zerouEm, 'escudo do iniciante: a volta depois do fim de semana não mostra a chama em zero');
s = CC.simularOfensiva(['2026-03-01', '2026-03-04', '2026-03-07'], '2026-03-07');
checar(s.atual === 1 && s.zerouEm === '2026-03-05', 'escudo do iniciante: vale uma vez só');
s = CC.simularOfensiva(['2026-03-01', '2026-03-05'], '2026-03-05');
checar(s.atual === 1 && !s.iniciante, 'escudo do iniciante: um buraco de 3 dias não é coberto');
s = CC.simularOfensiva([...dias('2026-03-01', 9), '2026-03-12'], '2026-03-12');
checar(!s.iniciante && s.atual === 10, 'escudo do iniciante: depois da primeira semana, só os escudos de sempre');
s = CC.simularOfensiva([...dias('2026-03-01', 3), ...dias('2026-03-10', 3)], '2026-03-12');
checar(s.recomeco, 'três dias depois de zerar contam como recomeço');
s = CC.simularOfensiva(['2026-02-27', '2026-02-28', '2026-03-03'], '2026-03-03');
checar(s.atual === 3 && s.protegidos.length === 2, 'o escudo do mês novo entra antes de cobrir o buraco');
s = CC.sequencia({ 1: '2026-03-01', 2: '2026-03-01', 3: '2026-03-02' }, '2026-03-02');
checar(s.atual === 2, 'ler dois dias do plano de uma vez não infla a ofensiva');

// --- R1.1: dias com a Palavra (o total da vida, que nunca cai) ---
{
  const e = { marcadoEm: { 1: '2026-03-01', 2: '2026-03-01', 3: '2026-03-02', 9: '2026-03-20' }, origens: { 3: 'papel' },
    licoesEm: { a: '2026-02-27' }, conhecidos: { 1: '2026-03-02' } };
  checar(CC.diasComAPalavra(e) === 4, 'dias com a Palavra: conta cada data com leitura (app, papel, primeiro passo, Conhecer), sem contar duas vezes a mesma data');
  checar(CC.simularOfensiva(CC.datasFeitas(e), '2026-03-25').atual === 0 && CC.diasComAPalavra(e) === 4, 'dias com a Palavra: a chama apagou e o total não caiu');
  checar(CC.diasComAPalavra({ ...e, diasComPalavra: ['2026-01-05', '2026-03-01'] }) === 5, 'dias com a Palavra: soma as datas guardadas no Zerar, sem repetir as de agora');
  checar(CC.diasComAPalavra({}) === 0, 'dias com a Palavra: estado vazio dá zero');
  checar(CC.textoDiasComAPalavra(1) === '1 dia com a Palavra' && CC.textoDiasComAPalavra(12) === '12 dias com a Palavra', 'dias com a Palavra: o texto no singular e no plural');
  const n = CC.normalizarEstado({ atualizadoEm: 1, diasComPalavra: ['2026-03-02', 'x', 5, '2026-03-01', '2026-03-02', '2026-3-1'] });
  checar(JSON.stringify(n.diasComPalavra) === '["2026-03-01","2026-03-02"]', 'dias com a Palavra: o estado guarda só datas ISO, sem repetir e em ordem');
  checar(!CC.PROGRESSO_DA_TRILHA.includes('diasComPalavra'), 'dias com a Palavra: as datas guardadas ficam fora do andamento que o Zerar apaga');
  const f = CC.fundir({ atualizadoEm: 1, diasComPalavra: ['2026-01-02'] }, { atualizadoEm: 2, diasComPalavra: ['2026-01-01', '2026-01-02'] });
  checar(JSON.stringify(f.diasComPalavra) === '["2026-01-01","2026-01-02"]', 'dias com a Palavra: a fusão entre aparelhos une as datas guardadas');
  const z = CC.fundir({ atualizadoEm: 1, diasComPalavra: ['2026-01-02'], marcadoEm: { 1: '2026-01-03' }, lidos: [1] },
    { atualizadoEm: 9, zeradoEm: 9, diasComPalavra: ['2026-01-03'], marcadoEm: {}, lidos: [] });
  checar(!z.lidos.length && JSON.stringify(z.diasComPalavra) === '["2026-01-02","2026-01-03"]', 'dias com a Palavra: a fusão com um aparelho zerado zera a trilha e mantém as datas guardadas');
}

// --- R1.3: o escudo é usado sozinho, e o aviso vem na próxima abertura ---
{
  const sem = (datas, hoje) => CC.simularOfensiva(datas, hoje);
  let q = sem(dias('2026-03-01', 10), '2026-03-12');
  let a = CC.escudoParaAvisar(q, '2026-03-12', '');
  checar(q.atual === 10 && q.protegidos.join() === '2026-03-11' && a && a.dias.join() === '2026-03-11' && !a.iniciante && a.ultimo === '2026-03-11',
    'escudo sozinho: faltou ontem, a chama segue sem a pessoa fazer nada, e há um aviso de 1 dia');
  checar(CC.escudoParaAvisar(q, '2026-03-12', '2026-03-11') === null, 'escudo sozinho: o dia já avisado não volta a avisar');
  q = sem([...dias('2026-03-01', 10), '2026-03-12'], '2026-03-13');
  checar(CC.escudoParaAvisar(q, '2026-03-13', '2026-03-11') === null && CC.escudoParaAvisar(q, '2026-03-13', '').dias.join() === '2026-03-11',
    'escudo sozinho: noutro aparelho, que ainda não avisou, o aviso vem na próxima abertura');
  q = sem([...dias('2026-03-01', 10), ...dias('2026-03-12', 4)], '2026-03-16');
  checar(q.protegidos.includes('2026-03-11') && CC.escudoParaAvisar(q, '2026-03-16', '') === null, 'escudo sozinho: um escudo de mais de 3 dias atrás não vira aviso');
  q = sem(dias('2026-03-01', 7), '2026-03-10');
  a = CC.escudoParaAvisar(q, '2026-03-10', '2026-03-01');
  checar(q.atual === 7 && q.escudos === 0 && a && a.dias.join() === '2026-03-08,2026-03-09', 'escudo sozinho: dois dias em branco gastam os dois escudos, num aviso só');
  q = sem(['2026-03-01', '2026-03-04'], '2026-03-04');
  a = CC.escudoParaAvisar(q, '2026-03-04', '');
  checar(a && a.iniciante && a.dias.join() === '2026-03-02,2026-03-03' && q.escudos === 1, 'escudo sozinho: o escudo do iniciante avisa como tal e não gasta os de sempre');
  q = sem(dias('2026-02-20', 11), '2026-03-06');
  checar(q.atual === 0 && CC.escudoParaAvisar(q, '2026-03-06', '') === null, 'escudo sozinho: com a chama apagada não há aviso de escudo (fala a folha de volta)');
}

// --- R1.4: reacender a chama (1 vez por mês, 7 dias ou mais, até 3 dias depois de apagar) ---
{
  const sem = (datas, hoje, re) => CC.simularOfensiva(datas, hoje, re);
  // 10 dias (1 a 10/3), 3 dias em branco (11 a 13), 2 escudos: a chama apaga; lido o dia 14
  const dez = dias('2026-03-01', 10);
  let q = sem([...dez, '2026-03-14'], '2026-03-14');
  checar(q.atual === 1 && q.perda && q.perda.antes === 10 && q.perda.fim === '2026-03-14' && q.perda.tamanho === 3 && q.perda.escudos === 2,
    'reacender: a perda guarda a sequência de antes (10), o buraco (3) e os escudos de então (2)');
  const estado = (datas, extra = {}) => ({ marcadoEm: Object.fromEntries(datas.map((d, i) => [i + 1, d])), ...extra });
  checar(CC.reacenderPossivel(estado([...dez, '2026-03-14']), '2026-03-14') === 10, 'reacender: quem tinha 10 dias e já leu hoje pode reacender');
  checar(CC.reacenderPossivel(estado(dez), '2026-03-14') === 10, 'reacender: quem ainda não leu hoje também pode (reacende lendo hoje)');
  q = sem([...dez, '2026-03-14'], '2026-03-14', ['2026-03-14']);
  checar(q.atual === 11 && q.reacendeu === '2026-03-14' && q.reacesos.join() === '2026-03-11,2026-03-12,2026-03-13' && q.escudos === 2 && !q.zerouEm,
    'reacender: lido hoje, a sequência de antes volta (11 dias), o buraco fica coberto e os escudos não são gastos');
  checar(CC.reacenderPossivel(estado([...dez, '2026-03-14'], { reacesoEm: { '2026-03': '2026-03-14' } }), '2026-03-14') === 0, 'reacender: depois de reacender, não oferece de novo');
  checar(sem(dez, '2026-03-14', ['2026-03-14']).atual === 0, 'reacender: o pedido sem a leitura de hoje não reacende nada');
  checar(CC.reacenderPossivel(estado(dias('2026-03-05', 6)), '2026-03-14') === 0 && sem([...dias('2026-03-05', 6), '2026-03-14'], '2026-03-14', ['2026-03-14']).atual === 1,
    'reacender: com menos de 7 dias seguidos, não vale (nem com um registro forjado)');
  checar(CC.reacenderPossivel(estado(dez), '2026-03-16') === 10 && CC.reacenderPossivel(estado(dez), '2026-03-17') === 0,
    'reacender: vale até 3 dias depois de a chama apagar (5 dias em branco com 2 escudos sim, 6 não)');
  checar(sem([...dez, '2026-03-20'], '2026-03-20', ['2026-03-20']).atual === 1, 'reacender: um registro fora da janela não cobre o buraco');
  checar(CC.reacenderPossivel(estado(dez, { reacesoEm: { '2026-03': '2026-03-02' } }), '2026-03-14') === 0, 'reacender: uma vez por mês (março já teve)');
  checar(CC.reacenderPossivel(estado(dez, { reacesoEm: { '2026-02': '2026-02-10' } }), '2026-03-14') === 10, 'reacender: o mês anterior não conta para este');
  checar(JSON.stringify(CC.limparReacesos({ '2026-03': '2026-04-01', '2026-04': '2026-04-02', x: '2026-04-03', '2026-05': 7 })) === '{"2026-04":"2026-04-02"}',
    'reacender: o estado guarda só um registro por mês, com a data dentro do próprio mês');
  const f = CC.fundir({ atualizadoEm: 1, reacesoEm: { '2026-03': '2026-03-14', '2026-01': '2026-01-09' } }, { atualizadoEm: 2, reacesoEm: { '2026-03': '2026-03-05' } });
  checar(JSON.stringify(f.reacesoEm) === JSON.stringify({ '2026-03': '2026-03-05', '2026-01': '2026-01-09' }), 'reacender: entre aparelhos, de cada mês vale a data mais antiga, sem duplicar');
  q = sem([...dez, '2026-03-14'], '2026-03-14', ['2026-03-14']);
  checar(CC.escudoParaAvisar(q, '2026-03-14', '') === null, 'reacender: os dias reacesos não viram aviso de escudo');
  checar(!CC.PROGRESSO_DA_TRILHA.includes('reacesoEm'), 'reacender: o registro fica fora do que o Zerar apaga (o limite do mês não recomeça)');
}

// --- R1.2: semanas completas (segunda a domingo, 5 dias ou mais com a Palavra) ---
{
  // 2 de março de 2026 é uma segunda-feira
  const comDatas = (datas, extra = {}) => ({ marcadoEm: Object.fromEntries(datas.map((d, i) => [i + 1, d])), ...extra });
  checar(CC.segundaDaSemana('2026-03-02') === '2026-03-02' && CC.segundaDaSemana('2026-03-08') === '2026-03-02' && CC.segundaDaSemana('2026-03-09') === '2026-03-09',
    'semanas completas: a semana vai de segunda a domingo (o domingo fecha a semana que começou na segunda)');
  checar(CC.semanasCompletas(comDatas(dias('2026-03-02', 5))) === 1, 'semanas completas: 5 dias na mesma semana completam a semana');
  checar(CC.semanasCompletas(comDatas(dias('2026-03-02', 4))) === 0 && CC.diasNaSemana(comDatas(dias('2026-03-02', 4)), '2026-03-08') === 4,
    'semanas completas: 4 dias ainda não completam (esta semana: 4 de 5)');
  checar(CC.semanasCompletas(comDatas(dias('2026-03-05', 5))) === 0, 'semanas completas: 5 dias seguidos que atravessam o domingo não completam nenhuma das duas semanas');
  checar(CC.semanasCompletas(comDatas(dias('2026-03-02', 7))) === 1 && CC.semanasCompletas(comDatas(dias('2026-03-02', 14))) === 2, 'semanas completas: 7 dias contam uma semana, 14 dias contam duas');
  const comPapel = comDatas(['2026-03-02', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'], { origens: { 3: 'papel', 4: 'papel' } });
  checar(CC.semanasCompletas(comPapel) === 0 && CC.diasNaSemana(comPapel, '2026-03-05') === 4, 'semanas completas: dois dias do plano na mesma data contam um dia; o papel conta');
  checar(CC.semanasCompletas({ ...comPapel, licoesEm: { a: '2026-03-07' } }) === 1, 'semanas completas: primeiro passo também é dia com a Palavra');
  checar(CC.semanasCompletas(comDatas([...dias('2026-03-02', 5), ...dias('2026-03-23', 2)])) === 1, 'semanas completas: a falta depois não tira a semana que já completou');
  checar(CC.semanasCompletas({ diasComPalavra: dias('2026-03-02', 5) }) === 1, 'semanas completas: as datas guardadas no Zerar continuam contando');
  checar(CC.semanasCompletas(comDatas(dias('2026-03-02', 5))) === CC.semanasCompletas({ marcadoEm: {}, diasComPalavra: dias('2026-03-02', 5) }), 'semanas completas: só crescem (zerar não muda o número)');
  checar(CC.DIAS_DA_SEMANA_COMPLETA === 5, 'semanas completas: a régua é de 5 dias');
}

// --- XP ---
checar(CC.XP_REGISTRO === undefined, 'escrever não tem valor em XP');
checar(typeof CC.trechosDaTrilha === 'function', 'o leitor separa as trilhas');

// --- fusão entre aparelhos ---
const celular = {
  atualizadoEm: 100, dia: 5, lidos: [1, 2, 3], licoes: ['a'],
  oia: { 1: { o: 'do celular', i: '', a: '', oracao: '' } },
  anotacoes: {}, marcadoEm: { 1: '2026-03-01', 2: '2026-03-02', 3: '2026-03-03' }, licoesEm: {},
  xpLegado: 15, conquistasGanhas: { 'Pé na estrada': '2026-03-01' }, maiorProposito: 3,
};
const computador = {
  atualizadoEm: 50, dia: 2, lidos: [1, 4], licoes: ['b'],
  oia: { 4: { o: 'do computador', i: '', a: '', oracao: '' } },
  anotacoes: { 'nota:x': 'lembrete' }, marcadoEm: { 1: '2026-03-01', 4: '2026-03-04' }, licoesEm: {},
  xpLegado: null, conquistasGanhas: { 'Escriba': '2026-01-01' }, maiorProposito: 7,
};
let f = CC.fundir(celular, computador);
checar(f.lidos.length === 4 && f.licoes.length === 2, 'a fusão não perde leitura nem lição');
checar(f.oia[1].o === 'do celular' && f.oia[4].o === 'do computador', 'a fusão guarda os dois registros escritos');
checar(f.notas['e:nota:x'].texto === 'lembrete' && f.notas['e:nota:x'].contexto === 'nota:x' && f.dia === 5, 'a fusão guarda anotação antiga (agora nota ligada à página) e o dia do aparelho mais novo');
checar(f.xpLegado === 15 && f.maiorProposito === 7 && f.conquistasGanhas['Escriba'] && f.conquistasGanhas['Pé na estrada'],
  'a fusão preserva XP antigo, maior propósito e conquistas dos dois lados');
const ordenado = (e) => e.lidos.slice().sort((a, b) => a - b).join();
checar(ordenado(CC.fundir(celular, computador)) === ordenado(CC.fundir(computador, celular)), 'a fusão dá o mesmo resultado nos dois sentidos');
const zerado = { atualizadoEm: 200, zeradoEm: 200, dia: 1, lidos: [], licoes: [], oia: {}, anotacoes: {}, marcadoEm: {}, licoesEm: {} };
checar(CC.fundir(celular, zerado).lidos.length === 0, 'um zeramento mais novo apaga o que veio antes');
checar(CC.fundir(zerado, { ...celular, atualizadoEm: 300 }).lidos.length === 3, 'o que foi feito depois do zeramento sobrevive');
// --- ler de verdade: a origem de cada dia, a data mais antiga e o baú da semana (docs/cartas.md) ---
{
  const base = (extra) => ({ ...CC.normalizarEstado({}), ...extra });
  const a = base({ atualizadoEm: 10, lidos: [1, 2], marcadoEm: { 1: '2026-03-01', 2: '2026-03-03' }, origens: { 1: 'papel', 2: 'app' } });
  const b = base({ atualizadoEm: 20, lidos: [1, 2], marcadoEm: { 1: '2026-03-02', 2: '2026-03-02' }, origens: { 1: 'app', 2: 'papel' } });
  const ab = CC.fundir(a, b);
  const ba = CC.fundir(b, a);
  checar(ab.marcadoEm[1] === '2026-03-01' && ab.marcadoEm[2] === '2026-03-02' && JSON.stringify(ab.marcadoEm) === JSON.stringify(ba.marcadoEm),
    'a fusão guarda a data mais antiga de cada dia lido, nos dois sentidos (revisar não traz o dia para hoje)');
  checar(ab.origens[1] === 'app' && ab.origens[2] === 'app' && ba.origens[1] === 'app', 'a fusão da origem: lido no app vence "Li na minha Bíblia"');
  checar(CC.fundir(base({ lidos: [3], licoesEm: { x: '2026-03-05' } }), base({ lidos: [3], licoesEm: { x: '2026-03-01' } })).licoesEm.x === '2026-03-01',
    'os Primeiros passos também guardam a data mais antiga');
  const limpo = CC.normalizarEstado({ lidos: [1, 2], origens: { 1: 'papel', 2: 'qualquer', 3: 'app', x: 'app' } });
  checar(JSON.stringify(limpo.origens) === '{"1":"papel"}', 'a origem só aceita app ou papel, e só para um dia lido (o servidor passa pelo mesmo normalizar)');
  checar(CC.origemDoDia(1, base({ lidos: [1] })) === 'app' && CC.origemDoDia(1, base({ lidos: [1], origens: { 1: 'papel' } })) === 'papel' && CC.origemDoDia(2, base({ lidos: [1] })) === '',
    'dia lido sem origem (de antes da regra) conta como lido no app');
}
// --- marcar não se desmarca, e a data e a origem andam como devem ---
{
  CC.carregarLocal();
  CC.zerarLocal();
  CC.marcarLido(5, 'papel');
  const data = CC.estado().marcadoEm[5];
  CC.marcarLido(5, false);
  checar(CC.leu(5) && CC.origemDoDia(5) === 'papel', 'não existe mais desmarcar: marcarLido(dia, false) não tira a leitura');
  CC.estado().marcadoEm[5] = '2026-01-01';
  CC.marcarLido(5, 'app');
  checar(CC.origemDoDia(5) === 'app' && CC.estado().marcadoEm[5] === '2026-01-01', 'ler no app depois de "Li na minha Bíblia" muda a origem, e não a data');
  CC.marcarLido(5, 'papel');
  checar(CC.origemDoDia(5) === 'app', 'e não volta para papel');
  CC.marcarLicao('l1', true);
  CC.marcarLicao('l1', false);
  checar(CC.fezLicao('l1'), 'lição dos Primeiros passos também não se desmarca');
  void data;
  CC.zerarLocal();
}
// "Zerar progresso" recomeça só a trilha: foto, nome, o que foi escrito e marcado ficam
{
  CC.carregarLocal();
  CC.guardarFoto('data:image/jpeg;base64,FOTO');
  CC.guardarApelido('Ana');
  CC.gravarAnotacao('verso:João 3.16', 'minha nota');
  CC.gravarRegistro(1, { o: 'reflexão', i: '', a: '', oracao: 'oração' });
  CC.gravarHistoria('antes', 'encontro', 'hoje');
  CC.marcar(['João 3:16'], 2);
  CC.marcarLido(1, true);
  CC.marcarLicao('a', true);
  CC.marcarConhecido(1);
  CC.marcarOrei();
  CC.gravar('bausAbertos', { 7: { em: '2026-03-01' } });
  CC.gravar('conquistasGanhas', { 'nivel:x:1': '2026-03-01' });
  CC.gravar('desafios', { semRedes: { inicio: '2026-03-01', dias: ['2026-03-01'], ativo: true, em: 1 } });
  const antes = JSON.parse(JSON.stringify(CC.estado()));
  CC.zerarProgresso();
  const z = CC.estado();
  checar(!z.lidos.length && !z.licoes.length && !Object.keys(z.conhecidos).length && !Object.keys(z.marcadoEm).length
    && !Object.keys(z.bausAbertos).length && !Object.keys(z.conquistasGanhas).length && z.xpLegado === 0 && z.zeradoEm > 0,
  'zerar apaga leituras, primeiros passos, Conhecer Jesus, ofensiva, baús, conquistas e XP');
  checar(z.foto === antes.foto && z.apelido === 'Ana' && z.anotacoes['verso:João 3.16'] === 'minha nota' && z.oia[1].oracao === 'oração'
    && z.historia.antes === 'antes' && z.marcas['João 3:16'].cor === 2 && Object.keys(z.oradoEm).length === 1 && z.desafios.semRedes.ativo,
  'zerar mantém foto, nome, anotações, reflexões, Minha história, marca-texto, orações marcadas e desafios');
  const vidaAntes = CC.diasComAPalavra(antes);
  checar(vidaAntes > 0 && CC.diasComAPalavra(z) === vidaAntes, 'zerar não apaga os dias com a Palavra (' + vidaAntes + ' antes, ' + CC.diasComAPalavra(z) + ' depois)');
  // outro aparelho, que ainda não sabia do zeramento, sincroniza depois: não traz a trilha de
  // volta, mas o que ele tinha escrito continua
  const outro = { ...antes, atualizadoEm: z.zeradoEm - 10, anotacoes: { ...antes.anotacoes, 'nota:y': 'escrita no outro' }, foto: antes.foto };
  for (const [x, y] of [[z, outro], [outro, z]]) {
    const f2 = CC.fundir(x, y);
    checar(!f2.lidos.length && !Object.keys(f2.marcadoEm).length && f2.foto === antes.foto && f2.notas['e:nota:y'].texto === 'escrita no outro'
      && f2.notas['v:João 3.16'].texto === 'minha nota' && !f2.notas['v:João 3.16'].apagadaEm && f2.oia[1].o === 'reflexão',
    'na fusão com um aparelho atrasado, a trilha fica zerada e foto e anotações dos dois lados ficam');
  }
  // um zeramento da versão anterior (que mandava tudo vazio) não apaga mais o que foi escrito
  const zeradoAntigo = { atualizadoEm: z.zeradoEm + 5, zeradoEm: z.zeradoEm + 5, dia: 1, lidos: [], licoes: [], oia: {}, anotacoes: {}, marcadoEm: {}, licoesEm: {}, foto: '' };
  const f3 = CC.fundir(antes, zeradoAntigo);
  checar(!f3.lidos.length && f3.foto === antes.foto && f3.notas['v:João 3.16'].texto === 'minha nota' && !f3.notas['v:João 3.16'].apagadaEm, 'zeramento vindo de aparelho antigo também só zera a trilha');
  CC.carregarLocal();
}
// As parábolas lidas são material de consulta: o "Zerar" não as apaga, e a fusão une os dois
// aparelhos (vale a data mais antiga de cada uma).
{
  checar(!CC.PROGRESSO_DA_TRILHA.includes('parabolasLidas'), 'as parábolas lidas ficam fora do andamento da trilha');
  const f = CC.fundir({ atualizadoEm: 2, parabolasLidas: { 'grande-banquete': '2026-10-09', 'semeador': '2026-10-01' } },
    { atualizadoEm: 3, parabolasLidas: { 'grande-banquete': '2026-10-05', 'bom-samaritano': '2026-10-07' } });
  checar(JSON.stringify(f.parabolasLidas) === JSON.stringify({ 'grande-banquete': '2026-10-05', semeador: '2026-10-01', 'bom-samaritano': '2026-10-07' }),
    'a fusão une as parábolas lidas dos dois aparelhos, com a data mais antiga');
  const zerado = CC.fundir({ atualizadoEm: 2, parabolasLidas: { semeador: '2026-10-01' } }, { atualizadoEm: 9, zeradoEm: 9, parabolasLidas: {} });
  checar(zerado.parabolasLidas.semeador === '2026-10-01', 'zerar o progresso não apaga as parábolas lidas');
  const comNota = CC.normalizarEstado({ atualizadoEm: 1, notas: { n1: { versos: [], tipo: 'nota', texto: 'na mesa', criadaEm: 1, editadaEm: 1, contexto: 'parabola:grande-banquete' } } });
  checar(comNota.notas.n1.contexto === 'parabola:grande-banquete', 'a nota escrita numa parábola guarda o contexto "parabola:<slug>"');
  // À Mesa, Fase 2 (docs/a-mesa-fase2.md, 4.9): a anotação num estudo da célula guarda o lugar
  // "estudo:<id>". O servidor roda esta mesma limpeza (REGRAS.normalizarEstado): sem o "estudo:"
  // na lista, a nota perderia o lugar na sincronização.
  const doEstudo = CC.normalizarEstado({ atualizadoEm: 1, notas: { n2: { versos: [], tipo: 'nota', titulo: 'Batalha espiritual', texto: 'só minha', criadaEm: 1, editadaEm: 1, contexto: 'estudo:e3f9a1c2b7d4' },
    n3: { versos: [], tipo: 'nota', texto: 'x', criadaEm: 1, editadaEm: 1, contexto: 'outra:coisa' } } });
  checar(doEstudo.notas.n2.contexto === 'estudo:e3f9a1c2b7d4' && doEstudo.notas.n3.contexto === '', 'a nota escrita num estudo da célula guarda o contexto "estudo:<id>" (e um lugar desconhecido, não)');
  checar(CC.normalizarEstado(doEstudo).notas.n2.contexto === 'estudo:e3f9a1c2b7d4', 'o contexto "estudo:" passa por uma segunda limpeza (a do servidor) sem sumir');
}
const antigo = CC.normalizarEstado({ atualizadoEm: 1, lidos: [7], trilha: ['z'], meta: 20, protegidos: ['2026-01-01'] });
checar(antigo.licoes[0] === 'z' && antigo.meta === undefined && antigo.protegidos === undefined, 'estado antigo é lido sem meta nem protetor guardado');

// --- conhecer jesus: fusão de "conhecidos" e ofensiva ---
{
  const c1 = CC.fundir({ conhecidos: { 1: '2026-03-05', 2: '2026-03-06' } }, { conhecidos: { 2: '2026-03-01', 3: '2026-03-07' } }).conhecidos;
  checar(c1['1'] === '2026-03-05' && c1['2'] === '2026-03-01' && c1['3'] === '2026-03-07',
    'conhecidos: união por dia, e no mesmo dia vale a data mais antiga (quando a pessoa terminou de verdade)');
  const datas = CC.datasFeitas({ marcadoEm: { 1: '2026-03-01' }, licoesEm: {}, conhecidos: { 1: '2026-03-02', 2: '2026-03-03' } });
  checar(datas.has('2026-03-02') && datas.has('2026-03-03') && datas.size === 3, 'datasFeitas conta também os dias do Conhecer Jesus');
}

// --- versículos: referência, marca-texto e notas (04e-versiculos.js) ---
for (const f of ['02b-jogo.js', '04e-versiculos.js', '06-explorar.js']) {
  runInContext(readFileSync(join(AQUI, 'src', 'app', f), 'utf8'), contexto, { filename: f });
}
{
  const r = CC.lerRef('1 João 4.7-8');
  checar(r && r.livro === '1 João' && r.cap === 4 && r.de === 7 && r.ate === 8 && CC.lerRef('Salmos 23.1').livro === 'Salmos',
    'a referência lê livro com número, Salmos e trecho');
  checar(!CC.lerRef('João 3.16-30') && !CC.lerRef('João 3.18-16') && !CC.lerRef('João 3') && CC.escreverRef('João', 3, 16, 18) === 'João 3.16-18',
    'trecho acima de 10 versículos, invertido ou sem versículo não vale; escrever devolve o mesmo formato');
  checar(CC.conferirNovidade('versiculo', { ref: 'João 3.16-18' }, null, '2026-03-01') && !CC.conferirNovidade('versiculo', { ref: 'João 3.1-36' }, null, '2026-03-01')
    && !CC.conferirNovidade('versiculo', { ref: 'Livro Nenhum 1.1' }, null, '2026-03-01'),
    'o Juntos aceita trecho de até 10 versículos de um livro que existe');

// --- R1.5: o toque leva um versículo ---
  {
    const nbvT = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', 'nbv.json'), 'utf8')).livros;
    const textoDe = (ref) => { const m = /^(.+) (\d+)\.(\d+)(?:-(\d+))?$/.exec(ref); const cap = m && (nbvT[m[1]] || [])[Number(m[2]) - 1]; return cap ? cap.slice(Number(m[3]) - 1, Number(m[4] || m[3])).join(' ') : ''; };
    const ruins = CC.VERSOS_DO_TOQUE.filter((r) => { const t = textoDe(r); return !t || /^[a-zà-ú]/.test(t) || ((t.match(/[“”]/g) || []).length % 2); });
    checar(CC.VERSOS_DO_TOQUE.length >= 5 && !ruins.length, 'os versículos do toque existem na NBV e se leem sozinhos (começam com maiúscula, aspas fechadas)' + (ruins.length ? ' (' + ruins.join(', ') + ')' : ''));
    const N5 = await import('./notificacoes.mjs');
    const m5 = N5.montarMensagem('toque', { amigo: 'Ana Souza', versiculo: 'Hebreus 10.24' }, { usuario: 'bento', data: '2026-03-01' });
    checar(m5.corpo.startsWith('Com Hebreus 10.24') && [...m5.corpo].length <= N5.CORPO_MAX && /Ana/.test(m5.titulo + m5.corpo), 'o aviso do toque abre com o versículo e cabe no limite (' + m5.corpo + ')');
    const longo = N5.montarMensagem('toque', { amigo: 'Ana', versiculo: '1 Tessalonicenses 5.11', outros: 3 }, { usuario: 'bento', data: '2026-03-04' });
    checar(longo.corpo.includes('1 Tessalonicenses 5.11') && [...longo.corpo].length <= N5.CORPO_MAX, 'com a referência longa, o aviso continua no limite');
  }

  const agora = Date.now();
  const a = { atualizadoEm: 10, marcas: { 'João 3:16': { cor: 2, em: agora - 1000 }, 'João 3:17': { cor: 1, em: agora - 5000 } } };
  const b = { atualizadoEm: 20, marcas: { 'João 3:16': { cor: 0, em: agora - 500 }, 'João 3:17': { cor: 3, em: agora - 9000 },
    'Rute 1:16': { cor: 0, em: agora - 100 * 864e5 }, 'Rute 1:17': { cor: 4, em: agora - 100 * 864e5 } } };
  const m = CC.fundir(a, b).marcas;
  checar(m['João 3:16'].cor === 0 && m['João 3:17'].cor === 1, 'marca-texto: vale a mudança mais recente, e apagar num aparelho não volta pelo outro');
  checar(!m['Rute 1:16'] && m['Rute 1:17'].cor === 4, 'marca apagada há mais de 90 dias some; marca antiga de verdade fica');
  checar(JSON.stringify(CC.fundir(a, b).marcas) === JSON.stringify(CC.fundir(b, a).marcas), 'a fusão das marcas dá o mesmo nos dois sentidos');

  // --- minha história com Deus: fusão pelo "em" mais recente, sem misturar campos ---
  const h1 = { antes: 'era perdido', encontro: 'numa célula', hoje: 'tenho paz', em: 1000 };
  const h2 = { antes: 'outra versão', encontro: 'outro jeito', hoje: 'outra coisa', em: 2000 };
  checar(CC.fundir({ historia: h1 }, { historia: h2 }).historia === h2, 'a história mais recente (maior "em") vence inteira, sem misturar campos');
  checar(CC.fundir({ historia: h2 }, { historia: h1 }).historia === h2, 'a fusão da história dá o mesmo resultado nos dois sentidos');
  checar(CC.fundir({ historia: h1 }, { historia: null }).historia === h1, 'sem história no outro lado, a que existe se mantém');
  checar(CC.fundir({}, {}).historia === undefined || CC.fundir({}, {}).historia === null, 'sem história nos dois lados, continua vazia');

  const E = CC.estado();
  E.marcas = { 'João 3:16': { cor: 2, em: 3 }, 'João 3:17': { cor: 2, em: 4 }, 'João 3:18': { cor: 1, em: 5 }, 'João 3:19': { cor: 0, em: 6 } };
  E.anotacoes = {};
  E.notas = CC.migrarNotas({ atualizadoEm: 1000, anotacoes: { 'verso:João 3.16-18': 'Deus amou primeiro.', 'verso:Rute 1.16': '  ', 'nota:x': 'outra' } }).notas;
  const marcados = CC.versiculos.marcados();
  checar(marcados.length === 2 && marcados.some((t) => t.ref === 'João 3.16-17' && t.cor === 2) && marcados.some((t) => t.ref === 'João 3.18' && t.cor === 1),
    'os marcados juntam versículos seguidos da mesma cor num trecho e ignoram marca apagada');
  checar(CC.notas().length === 2 && CC.nota('v:João 3.16-18').versos[0] === 'João 3.16-18' && CC.nota('e:nota:x').tipo === 'estudo', 'nota vazia do formato antigo não vira nota');
  checar(CC.meusTextos().some((t) => t.texto === 'Deus amou primeiro.' && t.href === '#/perfil/anotacoes'), 'a busca do Explorar acha o texto das notas');
  const id = CC.gravarNota(null, { versos: ['Salmos 23.1'], tipo: 'oracao', texto: 'Pela prova', tags: ['paz'], cor: 2 });
  CC.responderOracao(id, true);
  CC.fixarNota(id, true);
  const exp = CC.montarExportacao();
  checar(exp.includes('## Notas nos versículos') && exp.includes('### João 3.16-18') && !exp.includes('verso:'), 'o arquivo baixado leva as notas de versículo com a referência como título');
  checar(exp.includes('## Orações') && /respondida em \d{4}-\d\d-\d\d/.test(exp) && exp.includes('#paz') && exp.includes('fixada')
    && exp.includes('## Versículos marcados') && /João 3\.16-17 \(verde/.test(exp), 'o arquivo leva orações (respondida, tags, fixada) e os versículos marcados com a cor e a data');
  E.marcas = {};
  E.anotacoes = {};
  E.notas = {};
}

// --- notas: modelo, migração, fusão por nota e lixeira (02-estado.js) ---
{
  const E = CC.estado();
  E.notas = {};
  const vazio = { atualizadoEm: 1, notas: {} };
  // migração: as chaves "verso:" viram notas com id fixo, sem perder nada
  const antigo = CC.normalizarEstado({ atualizadoEm: 5000, anotacoes: { 'verso:João 3.16': 'Deus amou', 'verso:Rute 1.16': 'Teu povo', 'nota:x': 'fica', 'secao:01 - Temas': 'da seção', 'conhecer:3': 'do dia 3', 'nota:vazia': ' ', 'verso:Jó 1.1': ' ' } });
  const nj = antigo.notas['v:João 3.16'];
  checar(nj && nj.texto === 'Deus amou' && nj.tipo === 'nota' && nj.versos[0] === 'João 3.16' && nj.criadaEm === 5000 && nj.editadaEm === 5000 && !nj.apagadaEm
    && antigo.notas['v:Rute 1.16'].texto === 'Teu povo' && Object.keys(antigo.notas).length === 5, 'migração: cada nota antiga com texto vira uma nota, com a data do estado');
  const ex = antigo.notas['e:nota:x'];
  checar(ex.texto === 'fica' && ex.tipo === 'estudo' && ex.contexto === 'nota:x' && !ex.versos.length && ex.criadaEm === 5000
    && antigo.notas['e:secao:01 - Temas'].contexto === 'secao:01 - Temas' && antigo.notas['e:secao:01 - Temas'].tipo === 'estudo'
    && antigo.notas['e:conhecer:3'].texto === 'do dia 3' && antigo.notas['e:conhecer:3'].tipo === 'nota' && antigo.notas['e:conhecer:3'].contexto === 'conhecer:3',
  'migração: a caixa antiga do Explorar e do Conhecer Jesus vira nota ligada ao lugar (Estudo no Explorar), sem perder texto');
  checar(!Object.keys(antigo.anotacoes).length, 'migração: as chaves antigas saem (a vazia não vira nota)');
  const deNovo = CC.normalizarEstado(antigo);
  checar(JSON.stringify(deNovo.notas) === JSON.stringify(antigo.notas), 'migração: migrar de novo não muda nada');
  // um aparelho velho, que ainda manda o formato antigo, cai na mesma nota (mesmo id)
  const velho = { atualizadoEm: 4000, anotacoes: { 'verso:João 3.16': 'Deus amou' } };
  const f1 = CC.fundir(antigo, velho);
  checar(Object.keys(f1.notas).length === 5 && f1.notas['v:João 3.16'].texto === 'Deus amou', 'migração: o aparelho velho e o novo dão a mesma nota, sem duplicar');
  // fusão por nota: vence a editada por último, cada uma por si
  const n = (texto, editadaEm, extra) => ({ versos: ['João 3.16'], tipo: 'nota', texto, tags: [], cor: 0, fixada: false, respondidaEm: 0, criadaEm: 1, editadaEm, apagadaEm: 0, ...extra });
  const agora = Date.now();
  const cel = { atualizadoEm: agora, notas: { a: n('a do celular, nova', agora - 10), b: n('b do celular, velha', agora - 900) } };
  const pc = { atualizadoEm: agora - 5000, notas: { a: n('a do pc, velha', agora - 800), b: n('b do pc, nova', agora - 20), c: n('só no pc', agora - 30) } };
  const f2 = CC.fundir(cel, pc);
  checar(f2.notas.a.texto === 'a do celular, nova' && f2.notas.b.texto === 'b do pc, nova' && f2.notas.c.texto === 'só no pc',
    'fusão por nota: cada nota fica com a edição mais recente, mesmo vindo do estado mais velho');
  checar(JSON.stringify(f2.notas) === JSON.stringify(CC.fundir(pc, cel).notas), 'fusão por nota: dá o mesmo nos dois sentidos');
  // apagar é marca, não texto vazio: o outro aparelho não traz de volta
  const apagada = { atualizadoEm: agora - 9000, notas: { a: n('a do celular, nova', agora - 5, { apagadaEm: agora - 5 }) } };
  const f3 = CC.fundir(cel, apagada);
  checar(f3.notas.a.apagadaEm && f3.notas.a.texto === 'a do celular, nova', 'apagar: a marca de apagada vence a cópia viva e o texto fica para recuperar');
  const velhaApagada = { notas: { a: n('x', agora - 31 * 864e5, { apagadaEm: agora - 31 * 864e5 }), z: n('y', agora - 91 * 864e5, { apagadaEm: agora - 91 * 864e5 }) } };
  const f4 = CC.fundir(vazio, velhaApagada);
  checar(f4.notas.a && f4.notas.a.texto === '' && f4.notas.a.versos.length === 0 && !f4.notas.z,
    'lixeira: depois de 30 dias o texto some e fica só a lápide; depois de 90 a lápide também');
  checar(CC.fundir(f4, { notas: { a: n('voltou?', agora - 40 * 864e5) } }).notas.a.texto === '', 'lixeira: a lápide impede um aparelho velho de trazer a nota de volta');
  // as funções do app
  const id = CC.gravarNota(null, { versos: ['João 3.16-17', 'Romanos 5.8'], tipo: 'estudo', texto: '  Deus amou primeiro  ', tags: ['graça', 'graça'.repeat(20)], cor: 1 });
  const g = CC.nota(id);
  checar(g.texto === 'Deus amou primeiro' && g.versos.length === 2 && g.tipo === 'estudo' && g.cor === 1 && g.tags[1].length === 30 && g.criadaEm > 0 && g.editadaEm >= g.criadaEm,
    'gravar: nota nova com vários versículos, tipo, cor, tags (cortadas em 30) e datas');
  const antes = g.editadaEm;
  CC.gravarNota(id, { texto: 'editada' });
  checar(CC.nota(id).texto === 'editada' && CC.nota(id).editadaEm > antes && CC.nota(id).criadaEm === g.criadaEm && CC.nota(id).versos.length === 2, 'editar: muda o texto, avança editadaEm e guarda o resto');
  checar(CC.fixarNota(id, true) && CC.nota(id).fixada, 'fixar: a nota vai para o topo');
  for (let i = 0; i < 5; i++) CC.fixarNota(CC.gravarNota(null, { texto: 'f' + i }), true);
  checar(CC.notas().filter((x) => x.fixada).length === CC.MAX_FIXADAS && !CC.fixarNota(CC.gravarNota(null, { texto: 'mais uma' }), true), 'fixar: no máximo 5 fixadas');
  const o = CC.gravarNota(null, { tipo: 'oracao', texto: 'pela prova' });
  CC.responderOracao(o, true);
  checar(CC.nota(o).respondidaEm > 0, 'oração: marcar como respondida guarda a data');
  CC.responderOracao(o, false);
  checar(!CC.nota(o).respondidaEm, 'oração: dá para desmarcar');
  CC.apagarNota(id);
  checar(!CC.notas().some((x) => x.id === id) && CC.notasApagadas().some((x) => x.id === id) && !CC.nota(id).fixada, 'apagar: sai da lista, vai para Apagadas e deixa de ser fixada');
  CC.recuperarNota(id);
  checar(CC.notas().some((x) => x.id === id) && !CC.notasApagadas().length, 'recuperar: volta para a lista');
  CC.apagarNota(id);
  CC.apagarNotaDeVez(id);
  checar(!CC.notasApagadas().length && CC.nota(id).apagadaEm && CC.nota(id).texto === '', 'apagar de vez: fica só a lápide, sem texto');
  // limpeza do que vem de fora
  const sujo = CC.normalizarEstado({ atualizadoEm: 1, notas: { q: { versos: ['x'.repeat(80), 'João 1.1', 3], tipo: 'hack', texto: 5, tags: [1, 'ok'], cor: 9 }, r: null } });
  checar(sujo.notas.q.tipo === 'nota' && sujo.notas.q.versos.length === 1 && sujo.notas.q.texto === '' && sujo.notas.q.tags.join() === 'ok' && sujo.notas.q.cor === 0 && !('r' in sujo.notas),
    'o que chega de fora é limpo: tipo, versículos, texto, tags e cor');
  checar(CC.normalizarEstado({ atualizadoEm: 1, notas: { q: { texto: 'enc:AAA', tags: 'enc:BBB' } } }).notas.q.tags === 'enc:BBB', 'tags cifradas no servidor (texto) passam sem ser estragadas');
  // título opcional: uma linha, sem espaço sobrando, até 60 letras; nota antiga fica sem título
  const comTitulo = CC.normalizarEstado({ atualizadoEm: 1, notas: {
    a: { texto: 'x', titulo: '  Amor   que\nvem primeiro  ' }, b: { texto: 'y', titulo: 'T'.repeat(90) }, c: { texto: 'z', titulo: 7 }, d: { texto: 'velha' },
    e: { texto: 'w', titulo: { v: 1, k: 'k', iv: 'i', tag: 't', dado: 'd' } } } }).notas;
  checar(comTitulo.a.titulo === 'Amor que vem primeiro' && comTitulo.b.titulo.length === 60 && comTitulo.c.titulo === '' && comTitulo.d.titulo === '' && comTitulo.e.titulo.dado === 'd',
    'título da nota: limpo, cortado em 60, vazio quando falta ou não é texto, e o cifrado passa inteiro');
  const idT = CC.gravarNota(null, { versos: ['João 3.16'], tipo: 'nota', titulo: ' Primeiro estudo ', texto: 'a' });
  const idT2 = CC.gravarNota(null, { versos: ['João 3.16'], tipo: 'nota', titulo: '', texto: 'b' });
  checar(CC.nota(idT).titulo === 'Primeiro estudo' && CC.nota(idT2).titulo === '', 'gravar nota com título e com título vazio');
  const muitos = Array.from({ length: 16 }, (_, i) => 'Salmos 119.' + (i + 1));
  const idV = CC.gravarNota(null, { versos: muitos, tipo: 'estudo', texto: 'Salmo 119' });
  checar(CC.MAX_VERSOS_NOTA === 15 && CC.nota(idV).versos.length === 15 && CC.nota(idV).versos[14] === 'Salmos 119.15', 'uma nota guarda até 15 versículos ligados (o 16º fica de fora)');
  CC.apagarNota(idV);
  CC.apagarNotaDeVez(idV);
  CC.gravarNota(idT, { ...CC.nota(idT), titulo: 'Segundo olhar' });
  checar(CC.nota(idT).titulo === 'Segundo olhar' && CC.nota(idT).texto === 'a', 'editar o título guarda o novo e não mexe no texto');
  checar(CC.montarExportacao().includes('### Segundo olhar') && CC.montarExportacao().includes('### João 3.16'), 'a cópia baixada abre a nota pelo título (e sem título, pelo versículo)');
  CC.apagarNota(idT);
  CC.apagarNotaDeVez(idT);
  checar(CC.nota(idT).titulo === '' && CC.nota(idT).texto === '', 'apagar de vez também tira o título da lápide');
  CC.apagarNotaDeVez((CC.apagarNota(idT2), idT2));
  // apagar todas, sem apagar a conta
  CC.marcar(['João 3:16'], 2);
  CC.gravarRegistro(3, { o: 'obs', i: '', a: '', oracao: '' });
  CC.gravarAnotacao('nota:x', 'explorar');
  CC.apagarTodasAnotacoes();
  checar(!CC.notas().length && !CC.notasApagadas().length && !CC.marcas().length && !CC.temRegistro(3) && !CC.anotacao('nota:x') && CC.estado().lidos,
    'apagar todas: notas, marcas, reflexões e anotações somem; o resto do progresso fica');
  // a conquista conta notas em versículo, sem ler o texto
  const conta = CC.CONQUISTAS.find((c) => c.id === 'notas').valor;
  checar(conta({ notas: { a: n('x', 1), b: n('y', 1, { apagadaEm: 2 }), c: { ...n('z', 1), versos: [] } }, anotacoes: { 'verso:Jó 1.1': 'velha' } }) === 2,
    'a conquista do caderno conta as notas vivas em versículo (e as do formato antigo)');
  // a anotação num estudo da célula não vale ponto, nem com um versículo ligado à mão
  checar(conta({ notas: { a: n('x', 1), e: { ...n('estudo', 1), contexto: 'estudo:e3f9a1c2b7d4' }, f: { ...n('sem verso', 1), versos: [], contexto: 'estudo:e3f9a1c2b7d4' } } }) === 1,
    'a conquista do caderno não conta a anotação num estudo da célula, nem com versículo ligado');
  E.notas = {}; E.marcas = {}; E.oia = {}; E.anotacoes = {};
}

// --- frases do carimbo da ofensiva (01c-arte.js) ---
runInContext(readFileSync(join(AQUI, 'src', 'app', '01c-arte.js'), 'utf8'), contexto, { filename: '01c-arte.js' });
{
  const frases = CC.FRASES_OFENSIVA;
  const biblias = ['nbv', 'blivre'].map((s) => JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', s + '.json'), 'utf8')));
  const longas = frases.filter((f) => (!f.linhas.length && !f.arte) || f.linhas.length > 6 || f.linhas.some((l) => l.length > 20));
  const refsRuins = frases.filter((f) => f.ref && (() => {
    const r = CC.lerRef(f.ref);
    return !r || biblias.some((b) => ((b.livros[r.livro] || [])[r.cap - 1] || []).slice(r.de - 1, r.ate).filter(Boolean).length !== r.ate - r.de + 1);
  })());
  checar(frases.length === 72 && !longas.length, 'as 72 frases da ofensiva cabem no carimbo (até 6 linhas de até 20 letras)'
    + (longas.length ? ' (' + longas.map((f) => f.linhas[0]).join(', ') + ')' : ''));
  checar(!refsRuins.length, 'toda frase da ofensiva com referência aponta para versículos que existem nas duas Bíblias'
    + (refsRuins.length ? ' (' + refsRuins.map((f) => f.ref).join(', ') + ')' : ''));
  // Uma por dia, sem repetir até passarem todas (o baralho fica em memória: o localStorage do teste é mudo).
  const diaN = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
  let mudouNoDia = false;
  for (let i = 0; i < 20; i++) if (CC.fraseDaOfensiva({ dia: diaN(0) }) !== CC.fraseDaOfensiva({ dia: diaN(0) })) mudouNoDia = true;
  checar(!mudouNoDia, 'a frase da ofensiva é a mesma o dia inteiro');
  const ciclo = new Set();
  for (let n = 0; n < frases.length; n++) ciclo.add(CC.fraseDaOfensiva({ dia: diaN(n) }));
  let colou = false;
  let antes = CC.fraseDaOfensiva({ dia: diaN(frases.length - 1) });
  for (let n = frases.length; n < frases.length * 4; n++) { const f = CC.fraseDaOfensiva({ dia: diaN(n) }); if (f === antes) colou = true; antes = f; }
  checar(ciclo.size === frases.length && !colou, 'as frases da ofensiva saem uma por dia, aleatórias, sem repetir até passarem todas (e nunca a de ontem)');
  let semTexto = false;
  for (let n = 0; n < 400; n++) if (!CC.fraseDaOfensiva({ comTexto: true, dia: diaN(500 + n) }).linhas.length) semTexto = true;
  checar(!semTexto, 'o fim da lição (comTexto) nunca sorteia a frase que é só arte');
}

// --- imagem de story (01d-story.js): nomes, texto junto e a frase do estágio no carimbo ---
runInContext(readFileSync(join(AQUI, 'src', 'app', '01d-story.js'), 'utf8'), contexto, { filename: '01d-story.js' });
{
  const S = CC.story;
  checar(S.L === 1080 && S.A === 1920 && S.SEGURA === 250, 'a imagem de story tem 1080x1920 e área segura de 250px em cima e embaixo');
  checar(S.nomeDoArquivo({ tipo: 'ofensiva', dias: 16 }) === 'geracao-eleita-ofensiva-16-dias.png'
    && S.nomeDoArquivo({ tipo: 'ofensiva', dias: 1 }) === 'geracao-eleita-ofensiva-1-dia.png',
  'o arquivo da ofensiva se chama geracao-eleita-ofensiva-N-dias.png (1 dia no singular)');
  checar(S.nomeDoArquivo({ tipo: 'versiculo', ref: '1 Coríntios 13.4-7' }) === 'geracao-eleita-1-corintios-13-4-7.png',
    'o arquivo do versículo leva a referência sem acento (' + S.nomeDoArquivo({ tipo: 'versiculo', ref: '1 Coríntios 13.4-7' }) + ')');
  checar(/16 dias.*geracaoeleita\.app/.test(S.textoDe({ tipo: 'ofensiva', dias: 16 })) && /^João 3\.16 \(NBV\).*geracaoeleita\.app/.test(S.textoDe({ tipo: 'versiculo', ref: 'João 3.16', traducao: 'NBV' })),
    'o texto que vai junto com a imagem tem a contagem ou a referência e o endereço do app');
  // A frase do estágio (sem linhas prontas) quebrada como o carimbo: nenhuma palavra perdida,
  // linhas parecidas, nenhuma palavra sozinha numa ponta.
  const ruins = CC.ESTAGIOS_CHAMA.filter((e) => {
    const linhas = S.linhasDoCarimbo(e.frase);
    const tam = linhas.map((l) => l.length);
    return linhas.join(' ') !== e.frase.split(/\s+/).join(' ') || Math.max(...tam) > 28
      || (linhas.length > 1 && (linhas[0].split(' ').length < 2 || linhas[linhas.length - 1].split(' ').length < 2));
  });
  checar(!ruins.length, 'a frase de cada estágio da chama quebra em linhas de carimbo equilibradas, sem palavra sozinha'
    + (ruins.length ? ' (' + ruins.map((e) => S.linhasDoCarimbo(e.frase).join(' / ')).join('; ') + ')' : ''));
}

// --- modelos de story das frases com arte própria (01e-story-artes.js) ---
runInContext(readFileSync(join(AQUI, 'src', 'app', '01e-story-artes.js'), 'utf8'), contexto, { filename: '01e-story-artes.js' });
{
  const S = CC.story;
  const comArte = CC.FRASES_OFENSIVA.filter((f) => f.arte);
  const sem = comArte.filter((f) => typeof S.artes[f.arte] !== 'function' || S.arteDaFrase({ linhas: f.linhas, ref: f.ref || '' }) !== f.arte);
  checar(comArte.length === 72 && comArte.length === CC.FRASES_OFENSIVA.length && !sem.length, 'as 72 frases (todas) têm arte, com modelo de story, e o pedido da folha chega a ele'
    + (sem.length ? ' (' + sem.map((f) => f.arte).join(', ') + ')' : ''));
  // Toda frase da lista já tem arte: a frase sem arte é simulada tirando a arte de uma delas
  // por um instante (e a frase do estágio da chama, que não está na lista, também fica sem).
  const venha = CC.FRASES_OFENSIVA.find((f) => f.linhas.join(' ') === 'Até que Ele venha');
  const arteVenha = venha.arte;
  delete venha.arte;
  const semArte = S.arteDaFrase({ linhas: ['Até que', 'Ele venha'], ref: '' });
  venha.arte = arteVenha;
  checar(semArte === null && S.arteDaFrase({ linhas: ['Até que', 'Ele venha'], ref: '' }) === 'alvorada'
    && S.arteDaFrase({ linhas: ['Uma frase', 'fora da lista'], ref: '' }) === null && S.arteDaFrase({ linhas: ['Luz do', 'mundo'], ref: 'Mateus 5.14' }) === 'luz',
    'frase sem arte (simulada, ou fora da lista) usa o modelo de sempre; "Até que Ele venha" usa a alvorada e "Luz do mundo" a lâmpada');
}

// --- quebra de linhas e tamanho de letra do cartão de versículo (01c-arte.js) ---
{
  // Régua sintética: cada letra "pesa" o mesmo tanto (0.56 do tamanho da fonte), como uma
  // fonte monoespaçada. Não precisa ser exata: só precisa crescer com o tamanho da fonte e
  // com o comprimento do texto, do jeito que um medidor de canvas de verdade se comporta.
  const medir = (t, f) => t.length * f * 0.56;

  const curto = CC.ajustarTextoCartao('Deus é amor', { larguraMax: 900, alturaMax: 1200, fonteMax: 90, medir });
  checar(curto.linhas.length === 1 && curto.tamanho === 90, 'texto curto cabe numa linha só, no tamanho máximo (' + curto.linhas.length + ' linha(s), ' + curto.tamanho + 'px)');

  const versiculo = 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna';
  const medio = CC.ajustarTextoCartao(versiculo, { larguraMax: 900, alturaMax: 1200, fonteMax: 90, medir });
  checar(medio.linhas.length > 1, 'um versículo mais longo quebra em várias linhas (' + medio.linhas.length + ')');
  checar(medio.linhas.every((l) => medir(l, medio.tamanho) <= 900 + 0.01), 'nenhuma linha passa da largura máxima, no tamanho escolhido');
  checar(medio.linhas.length * medio.tamanho * 1.25 <= 1200 + 0.01, 'o bloco inteiro cabe na altura máxima');

  // Trecho bem mais longo, numa caixa pequena: a letra tem que encolher bem mais que no caso médio.
  const longo = 'Palavras '.repeat(80).trim();
  const pequeno = CC.ajustarTextoCartao(longo, { larguraMax: 700, alturaMax: 500, fonteMax: 90, medir });
  checar(pequeno.tamanho < medio.tamanho, 'um trecho bem mais longo, numa caixa menor, encolhe mais que o do caso médio (' + pequeno.tamanho.toFixed(1) + ' < ' + medio.tamanho.toFixed(1) + ')');
  checar(pequeno.tamanho >= 90 * 0.35 - 0.01, 'a letra nunca encolhe além do tamanho mínimo (35% do máximo)');
  checar(pequeno.linhas.join(' ') === longo, 'quebrar em linhas não perde nem repete nenhuma palavra');

  checar(CC.ajustarTextoCartao('', { larguraMax: 900, alturaMax: 1200, fonteMax: 90, medir }).linhas.length === 0, 'texto vazio não gera linha nenhuma');
}

// --- trilhas do leitor ---
let trilhaErrada = 0;
for (const d of D.plano) {
  const at = CC.trechosDaTrilha(d, 'antigo');
  const nt = CC.trechosDaTrilha(d, 'novo');
  if (at.length + nt.length !== d.trechos.length) trilhaErrada++;
  if (at.some((t) => !d.antigo.includes(t.livro)) || nt.some((t) => !d.novo.includes(t.livro))) trilhaErrada++;
}
checar(trilhaErrada === 0, 'o leitor separa cada dia nas trilhas do Antigo e do Novo Testamento (' + trilhaErrada + ')');

// --- célula: rodízio de "ore hoje por" (08b-propositos.js) ---
runInContext(readFileSync(join(AQUI, 'src', 'app', '08-amigos.js'), 'utf8'), contexto, { filename: '08-amigos.js' });
runInContext(readFileSync(join(AQUI, 'src', 'app', '08b-propositos.js'), 'utf8'), contexto, { filename: '08b-propositos.js' });
{
  const gente = [{ usuario: 'ana', nome: 'Ana' }, { usuario: 'bia', nome: 'Bia' }, { usuario: 'caio', nome: 'Caio' },
    { usuario: 'davi', nome: 'Davi' }, { usuario: 'eva', nome: 'Eva' }];
  const alfabetica = gente.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const r1 = CC.oreHojePor(gente, '2026-01-01', gente.length);
  checar(r1.length === 2, 'célula de até 12 membros: o rodízio sugere 2 nomes');
  const r2 = CC.oreHojePor(gente, '2026-01-01', 13);
  checar(r2.length === 3, 'célula com mais de 12 membros: o rodízio sugere 3 nomes');
  // Dia do ano 1 (2026-01-01), quantidade 2, total 5: índice inicial (1 * 2) % 5 = 2.
  checar(r1[0].usuario === alfabetica[2].usuario && r1[1].usuario === alfabetica[3].usuario,
    'o índice inicial é (dia do ano × quantidade) % total, em ordem alfabética');
  const outroDia = CC.oreHojePor(gente, '2026-03-01', gente.length);
  checar(JSON.stringify(outroDia) !== JSON.stringify(r1), 'dias diferentes tendem a sugerir gente diferente');
  const mesmoDiaDeNovo = CC.oreHojePor(gente, '2026-01-01', gente.length);
  checar(JSON.stringify(mesmoDiaDeNovo) === JSON.stringify(r1), 'o mesmo dia sempre devolve a mesma sugestão (determinístico, nada gravado)');
  checar(CC.oreHojePor([], '2026-01-01', 0).length === 0, 'sem candidatos, não há o que sugerir');
  checar(CC.oreHojePor([{ usuario: 'so', nome: 'Só' }], '2026-01-01', 1).length === 1, 'com um candidato só, a sugestão é ele mesmo');
}

// --- célula: a mensagem pronta para quem faltou e as de cuidado (08b-propositos.js) ---
// docs/a-mesa-fase2.md, 5.3 e 6.1: cita o estudo pela referência (nunca o texto bíblico), sem gíria.
{
  const fecho = ' Está tudo bem com você? Posso orar por alguma coisa?';
  const ler = ' O estudo está na aba Estudo da célula, no app, se você quiser ler.';
  const blocos = { tipo: 'blocos', titulo: 'Batalha espiritual, vigilância e Armadura de Deus', refs: ['Efésios 6.12', 'Lucas 11.24-26'] };
  checar(CC.recadoFaltou({ nome: 'Bia Souza', celula: 'Célula Esperança', quando: 'de quinta', estudo: blocos })
    === 'Oi, Bia! Sentimos sua falta no encontro de quinta. Estudamos \u201cBatalha espiritual, vigilância e Armadura de Deus\u201d, em Efésios 6.' + ler + fecho,
  'recadoFaltou(): o estudo escrito, com o título entre aspas e o primeiro capítulo');
  checar(CC.recadoFaltou({ nome: 'Bia', celula: 'Célula Esperança', quando: 'de hoje', estudo: { tipo: 'semana', titulo: '', refs: [] } })
    === 'Oi, Bia! Sentimos sua falta no encontro de hoje. Estudamos a leitura da semana do plano.' + ler + fecho, 'recadoFaltou(): a leitura da semana');
  checar(CC.recadoFaltou({ nome: 'Bia', celula: 'Célula Esperança', quando: 'de ontem', estudo: { tipo: 'trecho', titulo: 'Romanos 8.28-30', refs: ['Romanos 8.28-30'] } })
    === 'Oi, Bia! Sentimos sua falta no encontro de ontem. Estudamos Romanos 8.28-30.' + ler + fecho, 'recadoFaltou(): um trecho');
  checar(CC.recadoFaltou({ nome: 'Bia', celula: 'Célula Esperança', quando: '', estudo: null }) === 'Oi, Bia! Sentimos sua falta no encontro da Célula Esperança.' + fecho
    && CC.recadoFaltou({ nome: 'Bia', celula: 'Jovens', estudo: null }) === 'Oi, Bia! Sentimos sua falta no encontro da célula.' + fecho, 'recadoFaltou(): sem estudo e sem quando, o nome da célula, como antes');
  checar(CC.recadoFaltou({ nome: 'Bia', celula: 'Célula Esperança', estudo: blocos }).startsWith('Oi, Bia! Sentimos sua falta no encontro da Célula Esperança. Estudamos'), 'recadoFaltou(): sem quando, com o estudo');
  const p = { titulo: 'Célula Esperança', ultimoEncontro: { estudo: blocos } };
  checar(CC.recadoDeCuidado(p, { nome: 'Caio Lima', gatilhos: [{ tipo: 'faltou' }] }) === CC.recadoFaltou({ nome: 'Caio', celula: 'Célula Esperança', estudo: blocos }), 'Precisam de atenção: quem faltou recebe a mesma mensagem, com o estudo do último encontro');
  checar(CC.recadoDeCuidado(p, { nome: 'Caio', gatilhos: [{ tipo: 'ofensiva' }] }) === 'Oi, Caio! Vi que a sua sequência de leitura parou, depois de tantos dias seguidos. Está tudo bem por aí? Se quiser, recomeçamos juntos.'
    && CC.recadoDeCuidado(p, { nome: 'Caio', gatilhos: [{ tipo: 'semLer' }] }) === 'Oi, Caio! Passando para saber como você está. Que tal voltar a ler junto com a gente?',
  'Precisam de atenção: a ofensiva que parou e os dias sem ler, sem "Bora" e sem "tempão"');
}


// --- o estudo da célula: as regras puras (src/sob-demanda/estudo-regras.js) ---
// docs/a-mesa-fase1.md, seção 6.2. O estudo do dono como o servidor o guarda: o texto colado do
// Word (o resumo em negrito), a marca "Para guardar" na última linha e o cartão de Lucas que a
// prévia sugeriu. Os versículos esperados vêm de conteudo/biblias, nunca digitados aqui.
runInContext(readFileSync(join(AQUI, 'src', 'sob-demanda', 'estudo-regras.js'), 'utf8'), contexto, { filename: 'estudo-regras.js' });
{
  const R = CC.estudoRegras;
  const nbv = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', 'nbv.json'), 'utf8'));
  const versiculo = (livro, cap, v) => nbv.livros[livro][cap - 1][v - 1];
  const linhas = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo.txt'), 'utf8').replace(/\s+$/, '').split('\n')
    .map((t, i) => (i >= 31 && i <= 36 ? '*' + t + '*' : t));
  linhas[41] = 'Para guardar: ' + linhas[41];
  linhas.splice(8, 0, 'Lucas 11.24-26');
  const lido = ctxEstudo.window.CC.lerEstudo(linhas.join('\n'), { capitulos: capitulosDoPlano });
  const r244 = D.reflexoes['244'][0];
  const perguntas = [r244.perguntas[0], R.PERGUNTAS_OIA[2]];
  const dono = { tipo: 'blocos', titulo: lido.titulo, blocos: lido.blocos.map(({ l, ...b }) => b), refs: lido.refs, perguntas, traducao: 'nbv' };
  checar(dono.refs.length === 6 && dono.refs[1] === 'Lucas 11.24-26', 'regras do estudo: o estudo do dono, com o cartão de Lucas, tem 6 cartões');

  // 1. passos()
  const ws = { acolhida: 'ACOLHIDA DE TESTE', adoracao: 'ADORACAO DE TESTE', testemunho: 'TESTEMUNHO DE TESTE' };
  const ps = R.passos(dono, { conduzo: true, ...ws });
  const ETIQUETAS = ['Acolhida', 'Adoração', 'Abertura', 'Tópico 1', 'Tópico 2', 'Tópico 3', 'Tópico 4, parte 1 de 2', 'Tópico 4, parte 2 de 2', 'Tópico 5', 'Conclusão',
    'Para conversar, 1 de 2', 'Para conversar, 2 de 2', 'Orar juntos', 'Testemunho', 'Fechar o encontro'];
  checar(JSON.stringify(ps.map((x) => x.etiqueta)) === JSON.stringify(ETIQUETAS), 'passos(): os 15 passos do estudo do dono, com as etiquetas do mock');
  const palavra = ps.filter((x) => x.tipo === 'palavra');
  checar(palavra.every((x) => !JSON.stringify(x).includes('DE TESTE')), 'passos(): nenhum passo da Palavra leva acolhida, adoração ou testemunho');
  const orar = ps.find((x) => x.tipo === 'orar');
  checar(!(orar.blocos || []).length && orar.convite === true && orar.frase === 'Orem uns pelos outros, a partir do que conversaram.', 'passos(): Orar juntos convida a orar, sem versículo');
  checar(palavra.every((x) => !x.blocos.some((b) => b.t === 'guardar')) && ps[14].frase === 'Não basta limpar a casa. É preciso permitir que Deus habite nela.' && ps[14].registrar === true,
    'passos(): "Para guardar" só no último passo, e quem conduz abre o registro');
  checar(ps[7].blocos[0].t === 'texto' && ps[7].blocos[0].texto === 'E Paulo acrescenta algo fundamental:' && ps[7].blocos[1].ref === 'Efésios 6.18' && ps[6].blocos.filter((b) => b.t === 'versiculo').length === 1,
    'passos(): "Tópico 4, parte 2 de 2" começa por "E Paulo acrescenta algo fundamental:"');
  checar(JSON.stringify(ps[2].abrir) === JSON.stringify({ livro: 'Efésios', cap: 6 }) && ps[2].titulo === dono.titulo, 'passos(): a Abertura traz o título e "Abrir Efésios 6 na Bíblia"');
  checar(R.passos(dono, { conduzo: false })[14].registrar === false, 'passos(): sem conduzir, o último passo não abre o registro');
  checar(R.passos(dono, { visitante: true }).find((x) => x.tipo === 'orar').convite === false, 'passos(): o visitante não ouve falar da aba Oração');
  const semTopicos = R.passos({ tipo: 'blocos', titulo: 'T', blocos: [{ t: 'texto', texto: 'a' }, { t: 'versiculo', ref: 'João 3.16' }, { t: 'texto', texto: 'b:' }, { t: 'versiculo', ref: 'João 3.17' }], perguntas: [] }, {});
  checar(JSON.stringify(semTopicos.filter((x) => x.tipo === 'palavra').map((x) => x.etiqueta)) === JSON.stringify(['A Palavra, 1 de 2', 'A Palavra, 2 de 2']), 'passos(): sem tópicos, a Palavra se divide pelos cartões');

  // 2. textoParaGrupo()
  const molde = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo-grupo.txt'), 'utf8');
  checar(!molde.includes(versiculo('Efésios', 6, 12)), 'o texto esperado do grupo não traz o versículo digitado: ele vem de nbv.json');
  const principal = { texto: versiculo('Efésios', 6, 12), abreviatura: 'NBV' };
  const zap = R.textoParaGrupo(dono, { data: 'quinta, 22/10', principal, endereco: 'https://exemplo.app' });
  checar(zap === molde.replace('{{DATA}}', 'quinta, 22/10').replace('{{NBV Efésios 6.12}}', principal.texto).replace('{{ENDERECO}}', 'https://exemplo.app'),
    'textoParaGrupo(): o estudo inteiro, formatado como no mock (ferramentas/estudo-exemplo-grupo.txt)');
  checar(R.textoParaGrupo(dono, { principal }).split('\n')[1] === '', 'textoParaGrupo(): sem dia de encontro, a linha da data some');
  const semRede = R.textoParaGrupo(dono, { principal: { abreviatura: 'NBV' } }).split('\n');
  checar(semRede[4] === '*Leiam juntos:* Efésios 6.12 (NBV)' && semRede[5] === '', 'textoParaGrupo(): sem o texto do versículo, sai só a referência');
  checar(R.textoParaGrupo({ ...dono, traducao: 'blivre' }, { principal: { abreviatura: 'BLIVRE' } }).includes('*Leiam juntos:* Efésios 6.12 (BLIVRE)'), 'textoParaGrupo(): com a Bíblia Livre, a abreviatura dela');
  checar(!zap.includes('DE TESTE') && !/Acolhida|Adoração|Testemunho/.test(zap), 'textoParaGrupo(): acolhida, adoração e testemunho não vão para o grupo');
  {
    // semana e trecho mandam o roteiro inteiro, como a aba: o começo e a oração
    const sem = R.semana(30);
    const zapSemana = R.textoParaGrupo({ tipo: 'semana', texto: 'Confiar sem ver.', perguntas: [], refs: [], blocos: [] }, { semana: sem, principal: { abreviatura: 'NBV' } });
    checar(zapSemana.includes('\n*Para começar*\n' + R.COMECAR_SEMANA + '\n') && zapSemana.indexOf('*Para começar*') < zapSemana.indexOf('*Leiam juntos:*')
      && (!sem.oracao.length || zapSemana.includes('*Para orar juntos*\n' + sem.oracao.join('\n'))), 'textoParaGrupo(): a leitura da semana leva "Para começar" e "Para orar juntos", como a aba');
    const zapTrecho = R.textoParaGrupo({ tipo: 'trecho', ref: 'Romanos 8.28-30', texto: '', perguntas: [], refs: ['Romanos 8.28-30'], blocos: [] }, { principal: { abreviatura: 'NBV' } });
    checar(zapTrecho.includes('*Para orar juntos*\n' + R.ORAR_TRECHO) && zapTrecho.includes('*Para conversar*\n1. ' + R.PERGUNTAS_OIA[0]), 'textoParaGrupo(): o trecho leva as perguntas do OIA e a oração');
    const frases = (texto, autor) => R.textoParaGrupo({ tipo: 'blocos', titulo: 'T', blocos: [{ t: 'citacao', texto, autor }], perguntas: [] }, {}).split('\n')[2];
    checar(frases('Quem tem Deus tem tudo.', 'Spurgeon') === '> \u201cQuem tem Deus tem tudo.\u201d (Spurgeon)' && frases('\u201cJá entre aspas\u201d', '') === '> \u201cJá entre aspas\u201d',
      'textoParaGrupo(): a frase de alguém vai entre aspas, e a que já vem com aspas não ganha outras');
  }
  {
    // o cartão cortado: o aviso dos 10 primeiros só quando o cartão mostra menos do que foi pedido
    const contar = (l, c) => nbv.livros[l][c - 1].length;
    checar(R.cortaTrecho({ ref: 'Efésios 6.1-10', escrito: 'Efésios 6' }, contar) && R.cortaTrecho({ ref: 'Efésios 6.10-19', escrito: 'Efésios 6.10-20' }, contar)
      && !R.cortaTrecho({ ref: 'Salmos 117.1-2', escrito: 'Salmos 117' }, contar) && !R.cortaTrecho({ ref: 'Salmos 117.1-2', escrito: 'Salmos 117.1-5' }, contar)
      && !R.cortaTrecho({ ref: 'Salmos 117.1-2', escrito: 'Salmos 117' }, null) && R.cortaTrecho({ ref: 'Efésios 6.1-10', escrito: 'Efésios 6' }, null) && !R.cortaTrecho({ ref: 'João 3.16' }, contar),
    'cortaTrecho(): o capítulo e o trecho longo cortados contam; o Salmos 117 (inteiro no cartão) não, com a contagem ou sem ela');
  }

  // 3. noPlano()
  const dias = (refs) => R.noPlano(refs, D.plano).map((x) => x.numero).join();
  const romanos8 = D.plano.find((d) => d.trechos.some((t) => t.livro === 'Romanos' && t.de <= 8 && t.ate >= 8)).numero;
  checar(dias(dono.refs) === '244,77' && dias(dono.refs.filter((x) => !x.startsWith('Lucas'))) === '244,318' && dias(['Romanos 8']) === String(romanos8),
    'noPlano(): com Lucas, os dias 244 e 77; sem Lucas, 244 e 318; Romanos 8, o dia que lê Romanos 8');

  // 4. gruposDePerguntas()
  const g1 = R.gruposDePerguntas(dono, { plano: D.plano, reflexaoEscrita: CC.reflexaoEscrita, refs: dono.refs, doTexto: [] });
  checar(JSON.stringify(g1.map((g) => g.titulo)) === JSON.stringify(['Da reflexão do dia 244', 'Do método OIA']) && g1[0].perguntas.length === 2
    && JSON.stringify(g1.flatMap((g) => g.marcadas)) === JSON.stringify(perguntas), 'gruposDePerguntas(): a reflexão do dia 244 e o OIA, com 2 marcadas');
  const parabola = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'parabolas', 'amigo-meia-noite.json'), 'utf8'));
  const item = R.parabolaDoEstudo(['Lucas 11'], [{ titulo: 'O bom samaritano', ref: 'Lc 10.25-37' }, { titulo: parabola.titulo, ref: parabola.ref }]);
  const g2 = R.gruposDePerguntas({ tipo: 'trecho', ref: 'Lucas 11', perguntas: [] }, { plano: D.plano, reflexaoEscrita: CC.reflexaoEscrita, refs: ['Lucas 11'], parabola: { titulo: item.titulo, ref: item.ref, perguntas: parabola.perguntas } });
  checar(JSON.stringify(g2.map((g) => g.titulo)) === JSON.stringify(['Da reflexão do dia 77', 'Da parábola', 'Do método OIA']) && g2[1].subtitulo.startsWith('O amigo à meia-noite')
    && JSON.stringify(g2[1].perguntas) === JSON.stringify(parabola.perguntas), 'gruposDePerguntas(): num trecho "Lucas 11", a reflexão do dia 77, a parábola do amigo à meia-noite (do arquivo dela) e o OIA');

  // o trecho de um capítulo inteiro: os 10 primeiros, ou o capítulo curto inteiro com a contagem da Bíblia
  const cartaoTrecho = (ref, contar) => R.comoBlocos({ tipo: 'trecho', ref, texto: '' }, null, contar).find((b) => b.t === 'versiculo');
  checar(JSON.stringify(cartaoTrecho('Romanos 8')) === JSON.stringify({ t: 'versiculo', ref: 'Romanos 8.1-10', escrito: 'Romanos 8' })
    && JSON.stringify(cartaoTrecho('Salmos 117', (l, c) => nbv.livros[l][c - 1].length)) === JSON.stringify({ t: 'versiculo', ref: 'Salmos 117.1-2', escrito: 'Salmos 117' }),
  'comoBlocos(): o trecho de um capítulo mostra os 10 primeiros, e o capítulo curto mostra o que ele tem');

  // 5. blocoEmHtml()
  checar(R.blocoEmHtml({ t: 'texto', texto: '<script>x</script> e *<b>* e *negrito* e _nada_' }) === '<p>&lt;script&gt;x&lt;/script&gt; e <b>&lt;b&gt;</b> e <b>negrito</b> e _nada_</p>',
    'blocoEmHtml(): tudo escapado, e só *negrito* vira <b>');
  checar(!/<(?!\/?(p|b|ul|li|span|svg|path|h3|div|figure|blockquote|figcaption)\b)/.test(dono.blocos.map((b) => R.blocoEmHtml(b, { cartao: () => '' })).join('')), 'blocoEmHtml(): o estudo do dono vira só as marcas de sempre');

  // 5b. dividirEmEncontros(): o estudo que passou dos tetos vira dois encontros (ou mais), cortado
  // no tópico mais perto do meio, nunca no meio de uma passagem, e sem perder nenhuma linha
  {
    const lerE = (texto) => ctxEstudo.window.CC.lerEstudo(texto, { capitulos: capitulosDoPlano });
    const emLinhas = (texto) => texto.replace(/\r\n?/g, '\n').replace(/^(?:[ \t ]*\n)+/, '').replace(/\s+$/, '').split('\n');
    const semL = (blocos) => JSON.stringify(blocos.map(({ l, ...b }) => b));
    const dividirTexto = (texto, tetos) => R.dividirEmEncontros(lerE(texto), emLinhas(texto), tetos);
    const longo = readFileSync(join(AQUI, 'ferramentas', 'estudo-longo.txt'), 'utf8');
    const inteiro = lerE(longo);
    checar(inteiro.blocos.length === 101 && inteiro.blocos.length > R.TETOS_DO_ESTUDO.partes, 'dividirEmEncontros(): o estudo longo (ferramentas/estudo-longo.txt) tem 101 partes, acima do teto de 80');
    const duas = dividirTexto(longo);
    const relidas = duas.map((x) => lerE(x.fonte));
    checar(duas.length === 2 && duas[0].titulo === 'O fruto do Espírito no dia a dia (parte 1)' && duas[1].titulo === 'O fruto do Espírito no dia a dia (parte 2)'
      && relidas.every((x, k) => x.titulo === duas[k].titulo), 'dividirEmEncontros(): duas partes, "(parte 1)" e "(parte 2)" no título, que o leitor lê como título');
    checar(duas[1].comeco === 'Tópico 5: Amabilidade e bondade: o jeito de tratar' && relidas[1].blocos[0].t === 'topico' && relidas[1].blocos[0].n === 5,
      'dividirEmEncontros(): o corte cai no tópico mais perto do meio (o 5, bloco 50 de 101)');
    checar(relidas.every((x) => x.blocos.length <= 80 && x.blocos.filter((b) => b.t === 'versiculo').length <= 15 && x.fonte.length <= 10000)
      && relidas.map((x) => x.blocos.length).join() === duas.map((x) => x.blocos).join(), 'dividirEmEncontros(): cada parte cabe nos tetos (80 partes, 15 cartões, 10.000 caracteres), relida pelo leitor');
    checar(semL(relidas.flatMap((x) => x.blocos)) === semL(inteiro.blocos), 'dividirEmEncontros(): relidas, as partes juntas dão exatamente os blocos do estudo inteiro');
    checar(duas.map((x) => x.fonte.split('\n').slice(1).join('\n')).join('\n') === emLinhas(longo).slice(1).join('\n'), 'dividirEmEncontros(): nenhuma linha do texto se perde nem se repete');
    const quatro = dividirTexto(longo, { partes: 30 });
    checar(quatro && quatro.length === 4 && quatro.every((x) => x.blocos <= 30) && quatro.slice(1).every((x) => /^Tópico \d/.test(x.comeco)) && quatro[3].titulo.endsWith('(parte 4)'),
      'dividirEmEncontros(): com um teto de 30 partes, quatro encontros, todos começando num tópico');
    const tres = dividirTexto(longo, { cartoes: 6 });
    checar(tres && tres.length === 3 && tres.every((x) => x.cartoes <= 6), 'dividirEmEncontros(): o teto de cartões também divide (3 encontros com até 6 cartões)');
    // sem tópicos: corta num parágrafo, nunca depois do texto que apresenta o cartão nem antes do "Para guardar"
    const corrido = ['Sem tópicos', 'Primeiro parágrafo.', 'Segundo parágrafo.', 'Leiam juntos:', 'João 3.16', 'Terceiro parágrafo.', 'Quarto parágrafo.', 'E Paulo acrescenta:', 'Romanos 8.28', 'Quinto parágrafo.', 'Para guardar: Deus amou o mundo.'].join('\n');
    const semTopicos = dividirTexto(corrido, { partes: 6 });
    const lidoCorrido = lerE(corrido);
    const cortesCorrido = semTopicos ? semTopicos.slice(1).map((x) => x.primeiro) : [];
    checar(semTopicos && semTopicos.length === 2 && cortesCorrido.every((k) => R.pontoDeCorte(lidoCorrido.blocos, k) === 1) && semTopicos.every((x) => x.blocos <= 6)
      && semL(semTopicos.flatMap((x) => lerE(x.fonte).blocos)) === semL(lidoCorrido.blocos), 'dividirEmEncontros(): sem tópicos, corta num parágrafo permitido, e as duas partes relidas dão o estudo inteiro');
    const b = lidoCorrido.blocos;
    const k = (t, texto) => b.findIndex((x) => x.t === t && (!texto || x.texto === texto || x.ref === texto));
    checar(R.pontoDeCorte(b, k('versiculo', 'João 3.16')) === 0 && R.pontoDeCorte(b, k('guardar')) === 0 && R.pontoDeCorte(b, k('texto', 'Segundo parágrafo.')) === 1,
      'pontoDeCorte(): nunca entre "Leiam juntos:" e o cartão, nem antes do "Para guardar"; entre dois parágrafos, sim');
    const bt = inteiro.blocos;
    const t5 = bt.findIndex((x) => x.t === 'topico' && x.n === 5);
    checar(R.pontoDeCorte(bt, t5) === 2 && R.pontoDeCorte(bt, t5 + 1) === 0 && R.pontoDeCorte(bt, bt.findIndex((x) => x.t === 'conclusao')) === 2,
      'pontoDeCorte(): o começo de um tópico e da conclusão é o corte natural; logo depois do título do tópico, nunca');
    checar(R.dividirEmEncontros(lerE('T\nLeiam:\nJoão 3.16\nPara guardar: amor.'), emLinhas('T\nLeiam:\nJoão 3.16\nPara guardar: amor.'), { partes: 2 }) === null,
      'dividirEmEncontros(): sem lugar permitido para cortar, devolve null (a tela avisa)');
    const nomeLongo = 'Um estudo com um título bem comprido sobre a vida no Espírito, o fruto que permanece e a alegria de servir na célula toda semana';
    const cortado = R.tituloDaParte(nomeLongo, 2, 120);
    checar(cortado.length <= 120 && cortado.endsWith(' (parte 2)') && nomeLongo.startsWith(cortado.slice(0, -' (parte 2)'.length)) && nomeLongo[cortado.length - ' (parte 2)'.length] === ' ',
      'tituloDaParte(): o título comprido é cortado na palavra para caber "(parte 2)" nos 120 caracteres (' + cortado + ')');
    const doDono = dividirTexto(readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo.txt'), 'utf8'));
    checar(doDono && doDono.length === 2 && /^Tópico \d/.test(doDono[1].comeco), 'dividirEmEncontros(): o estudo do dono (32 partes) também se divide num tópico (' + (doDono ? doDono[1].comeco : '') + ')');
  }

  // 6. nada de travessão nem meia-risca nos textos das peças do estudo (as letras especiais como escape)
  for (const f of ['estudo-regras.js', 'estudo-celula.js', 'estudo-preparo.js']) {
    checar(!/[—–]/.test(readFileSync(join(AQUI, 'src', 'sob-demanda', f), 'utf8')), f + ': sem travessão nem meia-risca no texto');
  }

  // ---------- Fase 2 (docs/a-mesa-fase2.md, 9.2, itens 16 a 20) ----------
  // 16. refsCurtas()
  checar(R.refsCurtas(dono.refs) === 'Ef 6, Lc 11, 1Pe 5', 'refsCurtas(): o estudo do dono dá "Ef 6, Lc 11, 1Pe 5" (' + R.refsCurtas(dono.refs) + ')');
  checar(R.refsCurtas(['João 3.16', 'Romanos 8.28', 'Salmos 23', 'João 3.17', 'Gênesis 1.1', '1 Coríntios 13.4']) === 'Jo 3, Rm 8, Sl 23 e mais 2', 'refsCurtas(): cinco capítulos dão os três primeiros e " e mais 2"');
  checar(R.refsCurtas([]) === '' && R.refsCurtas() === '', 'refsCurtas(): sem referências, vazio');
  // 17. lembrarCombinado()
  checar(R.lembrarCombinado('Ligar para alguém') === 'Na semana passada combinamos: \u201cLigar para alguém.\u201d Como foi?', 'lembrarCombinado(): o combinado vai entre aspas, e sem ponto ganha o ponto');
  checar(R.lembrarCombinado('Ligar para alguém.') === 'Na semana passada combinamos: \u201cLigar para alguém.\u201d Como foi?', 'lembrarCombinado(): com ponto, não fica com dois');
  checar(R.lembrarCombinado('Quem vamos visitar?') === 'Na semana passada combinamos: \u201cQuem vamos visitar?\u201d Como foi?', 'lembrarCombinado(): a interrogação fica');
  // 18. passos() com o combinado de antes e o desta semana
  {
    const comb = { ...dono, combinado: 'Orar todo dia por alguém que ainda não conhece Jesus.' };
    const ps2 = R.passos(comb, { conduzo: true, acolhida: 'Qual foi a melhor parte da sua semana?', adoracao: 'A', testemunho: 'T', combinadoAnterior: 'Ligar para alguém que faltou.' });
    checar(ps2[0].frase === 'Na semana passada combinamos: \u201cLigar para alguém que faltou.\u201d Como foi?' && ps2[0].pergunta === 'Qual foi a melhor parte da sua semana?',
      'passos(): com o combinado de antes, a acolhida começa por ele, e a pergunta da acolhida vai junto');
    const iSemana = ps2.findIndex((x) => x.etiqueta === 'Para a semana');
    checar(iSemana > 0 && ps2[iSemana + 1].etiqueta === 'Orar juntos' && ps2[iSemana].frase === comb.combinado && ps2.length === 16, 'passos(): "Para a semana" fica logo antes de "Orar juntos"');
    const ps3 = R.passos(dono, { conduzo: true });
    checar(ps3.length === 15 && !ps3[0].pergunta && JSON.stringify(ps3.map((x) => x.etiqueta)) === JSON.stringify(ETIQUETAS), 'passos(): o estudo do dono, sem combinado, continua com os 15 passos de sempre');
    // 19. textoParaGrupo() com o combinado
    const zapComb = R.textoParaGrupo(comb, { data: 'quinta, 22/10', principal, endereco: 'https://exemplo.app' }).split('\n');
    const iComb = zapComb.indexOf('*Combinado para a semana:* ' + comb.combinado);
    checar(iComb > 0 && zapComb[iComb - 1] === '' && /^2\. /.test(zapComb[iComb - 2]), 'textoParaGrupo(): o combinado vem depois das perguntas, com uma linha em branco antes');
    checar(R.textoParaGrupo(dono, { data: 'quinta, 22/10', principal, endereco: 'https://exemplo.app' }) === zap && !zap.includes('Combinado'), 'textoParaGrupo(): sem combinado, o texto continua o de sempre (estudo-exemplo-grupo.txt)');
    // 20. paraImprimir()
    const textos = new Map(dono.refs.map((r) => [r, 'TEXTO ' + r]));
    const ctx = { celula: 'Célula Esperança', linha: 'Encontro de quinta, 22/10' + ' \u00b7 preparado por Marcos', textos, sigla: 'NBV', credito: ['Nova Bíblia Viva', 'Biblica'], acolhida: 'ACOLHIDA X', adoracao: 'ADORACAO X', testemunho: 'TESTEMUNHO X', combinadoAnterior: 'Ligar para alguém que faltou', noPlano: [{ numero: 244, capitulo: 'Efésios 6' }] };
    const imp = R.paraImprimir(comb, ctx);
    checar(imp.includes('<h1 class="imp-titulo">' + CC.esc(dono.titulo)) && dono.refs.every((r) => imp.includes('TEXTO ' + r) && imp.includes(r + ' \u00b7 NBV'))
      && R.perguntasDe(comb).every((q) => imp.includes('<li>' + CC.esc(q) + '</li>')) && imp.includes(comb.combinado) && imp.includes('Nova Bíblia Viva') && imp.includes('Efésios 6 é o dia 244 do plano'),
      'paraImprimir(): o título, cada cartão com o texto passado, as perguntas, o combinado, "No plano" e o crédito');
    checar(imp.includes('<b>Na semana passada combinamos:</b> \u201cLigar para alguém que faltou.\u201d Como foi?') && imp.indexOf('ACOLHIDA X') < imp.indexOf('ADORACAO X') && imp.indexOf('ADORACAO X') < imp.indexOf('<h2>Palavra</h2>')
      && imp.indexOf('<h2>Combinado para a semana</h2>') < imp.indexOf('TESTEMUNHO X'), 'paraImprimir(): o atual leva Acolhida (com o combinado de antes), Adoração, Palavra, Para conversar, Combinado e Testemunho, nessa ordem');
    const impAnt = R.paraImprimir(comb, { ...ctx, anterior: true });
    checar(!/ACOLHIDA X|ADORACAO X|TESTEMUNHO X|Na semana passada|<h2>Acolhida|<h2>Testemunho/.test(impAnt) && impAnt.includes('<h2>Palavra</h2>') && impAnt.includes(comb.combinado),
      'paraImprimir(): o anterior não tem acolhida, adoração, testemunho nem "Na semana passada"');
    const impMal = R.paraImprimir({ tipo: 'blocos', titulo: '<script>alert(1)</script>', blocos: [{ t: 'texto', texto: '<img src=x onerror=1>' }], perguntas: ['<b>q</b>'], combinado: '<i>c</i>' }, { celula: '<s>', textos: {} });
    checar(!/<script|<img|<i>|<s>|<b>q/.test(impMal) && impMal.includes('&lt;script&gt;'), 'paraImprimir(): <script> e as outras marcas saem escapadas');
    // (o texto do líder pode ter travessão, e fica como ele escreveu: o que se confere é o que a impressão acrescenta)
    const todasAsPartes = { tipo: 'blocos', titulo: 'T', combinado: 'C', perguntas: ['P?'], blocos: [{ t: 'texto', texto: 'a' }, { t: 'topico', n: 1, texto: 'b' }, { t: 'versiculo', ref: 'João 3.16' },
      { t: 'seta', itens: [['x', 'y']] }, { t: 'citacao', texto: 'z', autor: 'w' }, { t: 'conclusao' }, { t: 'guardar', texto: 'g' }] };
    const impTodas = R.paraImprimir(todasAsPartes, { ...ctx, textos: { 'João 3.16': 'T' } }) + R.paraImprimir(todasAsPartes, { ...ctx, anterior: true });
    checar(!/[\u2013\u2014]/.test(impTodas) && /imp-seta/.test(impTodas) && /imp-guardar/.test(impTodas), 'paraImprimir(): a impressão não acrescenta travessão nem meia-risca');
    const impTrecho = R.paraImprimir({ tipo: 'trecho', ref: 'Romanos 8.28-30', titulo: 'Romanos 8.28-30', refs: ['Romanos 8.28-30'], texto: '', perguntas: [], combinado: 'Orar todo dia' }, { ...ctx, textos: { 'Romanos 8.28-30': 'T' } });
    checar(impTrecho.indexOf('<h2>Combinado para a semana</h2>') > -1 && impTrecho.indexOf('<h2>Combinado para a semana</h2>') < impTrecho.indexOf('<h2>Para orar juntos</h2>'),
      'paraImprimir(): o combinado vem antes da oração, a mesma ordem do modo encontro e do texto do grupo');
    const impSemana = R.paraImprimir({ tipo: 'semana', planoAte: 0, texto: 'Palavra do líder', perguntas: [], refs: [] }, { ...ctx, anterior: true, semana: null });
    checar(impSemana.includes(R.SEMANA_SEM_DIAS) && !/imp-dias|Dia \d/.test(impSemana) && impSemana.includes('Palavra do líder'),
      'paraImprimir(): a leitura da semana guardada sem a semana do plano diz que os dias não ficaram guardados, sem pôr os de hoje');
    // a linha da lista
    checar(R.dataDaLista({ data: '2026-10-15', dataDe: 'encontro' }) === 'Encontro de 15/10' && R.dataDaLista({ data: '2026-10-12', dataDe: 'preparo' }) === 'Preparado em 12/10', 'dataDaLista(): "Encontro de 15/10" ou "Preparado em 12/10"');
  }
}

// A voz das telas é cordial e sem gíria (docs/a-mesa-fase2.md, seção 6): nenhum texto entre aspas
// em src/app e nas peças tem "Bora", "tempão" nem "sumido". As notificações (notificacoes.mjs) têm
// voz própria e ficam para o dono decidir.
{
  const comGiria = [];
  for (const pasta of [['src', 'app'], ['src', 'sob-demanda']]) {
    for (const f of readdirSync(join(AQUI, ...pasta)).filter((x) => x.endsWith('.js'))) {
      const fonte = readFileSync(join(AQUI, ...pasta, f), 'utf8');
      for (const lit of fonte.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || []) {
        if (/(^|[^\p{L}])(Bora|bora|tempão|sumid[oa]s?)(?![\p{L}])/u.test(lit)) comGiria.push(f + ': ' + lit.slice(0, 60));
      }
    }
  }
  checar(!comGiria.length, 'os textos das telas não têm "Bora", "tempão" nem "sumido"' + (comGiria.length ? ' (' + comGiria.slice(0, 3).join(' | ') + ')' : ''));
}

// --- os próximos estudos: as regras puras da tela (estudo-regras.js, docs/a-mesa-fila.md, 2.2) ---
{
  const R = CC.estudoRegras;
  checar(R.dataLonga('2026-10-29') === 'quinta, 29/10' && R.dataCurta('2026-10-29') === 'qui 29/10' && R.dataCurta('2026-10-31') === 'sáb 31/10'
    && R.dataCurta('2026-10-27') === 'ter 27/10' && R.dataCurta('x') === '' && R.dataLonga('') === '', 'dataLonga() e dataCurta(): "quinta, 29/10" e "qui 29/10"');
  const fila = [{ id: 'b', tipo: 'blocos', titulo: 'Batalha espiritual', data: '2026-10-29' }, { id: 'c', tipo: 'semana', titulo: '', data: '2026-11-05' }];
  checar(R.linhaDoProximo(fila) === 'Próximo: Batalha espiritual · qui 29/10' && R.linhaDoProximo(fila.slice(1)) === 'Próximo: A leitura da semana · qui 05/11'
    && R.linhaDoProximo([]) === '' && R.linhaDoProximo(null) === '', 'linhaDoProximo(): o que o cartão do líder diz; com a fila vazia, nada');
  checar(R.titulo({ tipo: 'semana', planoAte: 21 }) === 'A leitura da semana · dias 15 a 21' && R.titulo({ tipo: 'semana', planoAte: 3 }) === 'A leitura da semana · dias 1 a 7'
    && R.titulo({ tipo: 'semana', planoAte: 0 }) === 'A leitura da semana', 'titulo(): a leitura da semana com a semana guardada leva os dias do plano (B22)');
  checar(R.quandoNaFila(fila[0], '2026-10-25') === 'Para quinta, 29/10' && R.quandoNaFila(fila[0], '2026-10-29') === 'Para quinta, 29/10'
    && R.quandoNaFila(fila[0], '2026-10-30') === 'Para quinta, 29/10 · a data já passou', 'quandoNaFila(): a data da linha, e "a data já passou" sem culpa');
  checar(JSON.stringify(R.moverNaFila(['a', 'b', 'c'], 1, -1)) === '["b","a","c"]' && JSON.stringify(R.moverNaFila(['a', 'b', 'c'], 1, 1)) === '["a","c","b"]'
    && R.moverNaFila(['a', 'b'], 0, -1) === null && R.moverNaFila(['a', 'b'], 1, 1) === null && R.moverNaFila(['a'], 0, 1) === null, 'moverNaFila(): troca com o vizinho; nas pontas, null');
  checar(!R.datasPedemAjuste(fila, { hoje: '2026-10-25', encontro: 4 }) && R.datasPedemAjuste(fila, { hoje: '2026-10-30', encontro: 4 })
    && R.datasPedemAjuste(fila, { hoje: '2026-10-25', encontro: 3 }) && !R.datasPedemAjuste(fila, { hoje: '2026-10-25', encontro: -1 }) && !R.datasPedemAjuste([], { hoje: '2026-10-30', encontro: 3 }),
  'datasPedemAjuste(): uma data que passou, ou fora do dia do encontro, pede "Ajustar as datas"');
  checar(R.escolhaDoPreparo({ temAtual: false }) === '' && R.escolhaDoPreparo({ temAtual: true, editando: true }) === ''
    && R.escolhaDoPreparo({ temAtual: true, atualUsado: true }) === 'agora' && R.escolhaDoPreparo({ temAtual: true, atualUsado: false }) === 'agendar'
    && R.escolhaDoPreparo({ temAtual: true, atualUsado: true, novo: true }) === 'agendar' && R.escolhaDoPreparo({ temAtual: true, atualUsado: false, deBase: true }) === 'agora',
  'escolhaDoPreparo(): sem atual ou mudando um estudo, sem escolha; depois do encontro, "Usar agora"; com o atual esperando ou por "Agendar um estudo", "Agendar"');
  const guardado = { v: 1, titulo: 'Longo', total: 3, traducao: 'blivre', partes: [{ origem: 'd1', k: 2, total: 3, fonte: 'Longo (parte 2)\nTexto.' }, { origem: 'd1', k: 3, fonte: '  ', traducao: 'nbv' }, { k: 4, fonte: 'Longo (parte 4)', traducao: 'nbv' }] };
  checar(JSON.stringify(R.partesDoCelular(guardado)) === JSON.stringify([{ fonte: 'Longo (parte 2)\nTexto.', traducao: 'blivre' }, { fonte: 'Longo (parte 4)', traducao: 'nbv' }])
    && R.partesDoCelular(null).length === 0 && R.partesDoCelular({ partes: 'x' }).length === 0, 'partesDoCelular(): as partes guardadas no formato de filaPartes, na ordem, sem as vazias');
}

// =========================================================================
secao('cartas e álbuns (docs/cartas.md)');
// =========================================================================
const CATALOGO = lerCatalogo(AQUI);
{
  const erros = validarCatalogo(CATALOGO, AQUI);
  checar(!erros.length, 'o catálogo confere: álbuns de 13 com data de lançamento e capa, ids únicos, referências na NBV, links com destino e lançadas com desenho' + (erros.length ? ' (' + erros.slice(0, 4).join('; ') + ')' : ''));
  const capa = (a) => (CATALOGO.cartas.find((c) => c.id === CATALOGO.albuns.find((x) => x.id === a).capa) || {}).titulo;
  checar(capa('herois') === 'Multidão de testemunhas' && capa('lugares') === 'Jerusalém' && capa('objetos') === 'A Arca da Aliança' && capa('milagres') === 'O túmulo vazio',
    'a capa de cada álbum é a pedida: Multidão de testemunhas, Jerusalém, a Arca da Aliança e o túmulo vazio');
  checar(CATALOGO.cartas.every((c) => c.rascunho === true), 'os textos do catálogo estão marcados como rascunho até a revisão');
  checar(CATALOGO.cartas.filter((c) => !CATALOGO.albuns.find((a) => a.id === c.album).especial).every((c) => c.raridade === undefined),
    'carta de álbum não tem raridade fixa: a raridade é da cópia recebida');
  const lancadas = CATALOGO.cartas.filter((c) => c.lancada).map((c) => c.id).sort();
  const desenhos = [...desenhosDaArte(AQUI)].sort();
  // Um desenho pronto espera a aprovação do dono antes de lançar: toda lançada tem desenho, mas
  // nem todo desenho já está lançado.
  // (lido do catálogo: liberar mais cartas não muda o teste)
  checar(lancadas.length > 0 && lancadas.every((id) => desenhos.includes(id)),
    'toda carta lançada tem desenho na peça de arte (' + lancadas.join(', ') + '); ' + (desenhos.length - lancadas.length) + ' desenhos esperam a aprovação');
  // uma carta de álbum sem desenho; com os álbuns todos desenhados, uma carta inventada (a mais,
  // o que a contagem de 13 também acusa)
  const semDesenhoReal = CATALOGO.cartas.find((c) => !desenhos.includes(c.id) && !CATALOGO.albuns.find((a) => a.id === c.album).especial);
  const semDesenho = semDesenhoReal ? semDesenhoReal.id : 'sem-desenho-x';
  const ruim = validarCatalogo({ albuns: CATALOGO.albuns.map((a, i) => (i === 1 ? { ...a, lancadoEm: '2020-01-01' } : a)),
    cartas: CATALOGO.cartas.slice(1).concat({ ...CATALOGO.cartas[1] }, { ...CATALOGO.cartas[2], id: 'nova-x', raridade: 'ouro' }, semDesenhoReal ? [] : [{ ...CATALOGO.cartas[3], id: semDesenho }]).map((c) => (c.id === semDesenho ? { ...c, lancada: true } : c)) }, AQUI);
  checar(ruim.some((e) => /repetido/.test(e)) && ruim.some((e) => /13 cartas/.test(e)) && ruim.some((e) => /lançado antes/.test(e)) && ruim.some((e) => /raridade só é fixa/.test(e))
    && ruim.some((e) => e.includes(semDesenho + ': lancada sem desenho')), 'a conferência acusa id repetido, contagem errada, lançamento fora de ordem, raridade fixa em carta de álbum e carta lançada sem desenho');
  const esq = esqueletoDoCatalogo(CATALOGO);
  const noIndex = JSON.parse((html.match(/window\.CARTAS_INDICE=(\[.*?\]);/) || [])[1] || 'null');
  checar(JSON.stringify(noIndex) === JSON.stringify(esq) && esq.filter((a) => !a.especial).every((a) => a.c.split(' ').length === 13 && a.lancadoEm && a.capa)
    && esq.filter((a) => a.especial).map((a) => a.id).join() === 'semeadores,boas-vindas'
    // cada carta pelo número, com "~" só nas não lançadas (lido do catálogo)
    && esq.filter((a) => !a.especial).every((a) => a.c === CATALOGO.cartas.filter((c) => c.album === a.id).sort((x, y) => x.numero - y.numero)
      .map((c) => (c.lancada ? '' : '~') + c.id).join(' ')),
  'o esqueleto do sorteio no index.html é o do catálogo, com "~" nas não lançadas (' + JSON.stringify(esq).length + ' bytes)');
  checar(!html.includes('"voceSabia"') && !html.includes(CATALOGO.cartas[0].voceSabia) && !html.includes('PESO_NOVA_ATUAL'), 'os textos das cartas e a regra do sorteio não estão no index.html');
}

// --- a regra (src/sob-demanda/cartas-regras.js), com o catálogo inteiro lançado ---
const ESQ_HOJE = esqueletoDoCatalogo(CATALOGO);
const ESQ_TODAS = todasLancadas(ESQ_HOJE);
contexto.window.CARTAS_INDICE = ESQ_TODAS;
runInContext(readFileSync(join(AQUI, 'src', 'sob-demanda', 'cartas-regras.js'), 'utf8'), contexto, { filename: 'cartas-regras.js' });
const RC = CC.cartasRegras;
const historia = (raridades, fonte = 'bau') => ({ eventos: Object.fromEntries(raridades.map((r, i) => [fonte + ':dia:' + (i + 1), { em: i + 1, carta: 'mana', raridade: r }])) });
{
  checar(RC.albuns().length === 4 && RC.albuns().every((a) => a.cartas.length === 13) && RC.carta('arca-alianca').album === 'objetos'
    && RC.especiais().map((a) => a.id).join() === 'semeadores,boas-vindas' && RC.carta('campos-maduros').raridade === 'gloria',
    'a regra lê o esqueleto: 4 álbuns de 13 no sorteio e os especiais com a raridade fixa');
  checar(RC.semente('ana', 'bau:dia:7') === RC.semente('ana', 'bau:dia:7') && RC.semente('ana', 'bau:dia:7') !== RC.semente('ana', 'bau:dia:14') && RC.semente('ana', 'bau:dia:7') !== RC.semente('bia', 'bau:dia:7'),
    'a semente é a mesma para a mesma conta e evento, e muda com a conta e com o evento');
  // as chances do sorteio comum, com as proteções desligadas (o último sorteio foi um Ouro)
  const N = 60000;
  const conta = { linho: 0, bronze: 0, prata: 0, ouro: 0, gloria: 0 };
  const comOuro = historia(['ouro']);
  for (let i = 0; i < N; i++) conta[RC.raridade(comOuro, RC.aleatorio(RC.semente('chances', 'e' + i))).raridade]++;
  const pct = Object.fromEntries(Object.entries(conta).map(([k, v]) => [k, (v / N) * 100]));
  checar(Math.abs(pct.linho - 49) < 1.2 && Math.abs(pct.bronze - 30) < 1.2 && Math.abs(pct.prata - 15) < 1 && Math.abs(pct.ouro - 5) < 0.5 && Math.abs(pct.gloria - 1) < 0.25,
    'as chances do sorteio comum: Linho 49%, Bronze 30%, Prata 15%, Ouro 5% e Glória 1% (' + Object.entries(pct).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', ') + ' em ' + N + ')');
  // a Glória nunca passa de 1% no sorteio comum, em qualquer situação das proteções
  let gloriaMax = 0;
  for (const h of [historia(['ouro']), historia(['ouro', 'linho', 'linho', 'linho', 'linho', 'linho']), historia(['ouro'].concat(Array(15).fill('prata')))]) {
    let g = 0;
    for (let i = 0; i < 20000; i++) if (RC.raridade(h, RC.aleatorio(i + 7)).raridade === 'gloria') g++;
    gloriaMax = Math.max(gloriaMax, (g / 20000) * 100);
  }
  checar(gloriaMax <= 1.25, 'no sorteio comum a Glória fica em 1%, com ou sem proteção ativa (maior: ' + gloriaMax.toFixed(2) + '%)');
  checar([0, 5, 10, 11, 12, 17, 18, 19, 25].map(RC.chanceDeOuro).join() === '5,5,5,10,15,40,45,100,100',
    'o Ouro sobe 5 pontos por sorteio a partir do 12º sem ele (10%, 15%... 45%) e o 20º é Ouro');
  let soAltas = true;
  for (let i = 0; i < 3000; i++) soAltas &&= ['prata', 'ouro', 'gloria'].includes(RC.raridade(historia(['prata', 'linho', 'bronze', 'linho', 'linho', 'bronze']), RC.aleatorio(i + 1)).raridade);
  checar(soAltas, 'depois de 5 sorteios sem Prata ou melhor, o seguinte é Prata, Ouro ou Glória');
  const comGloria = historia(['ouro'].concat(Array(18).fill('linho').map((r, i) => (i === 3 ? 'gloria' : i % 4 === 0 ? 'prata' : r))));
  checar(RC.raridade(comGloria, RC.aleatorio(1)).raridade === 'ouro' && RC.raridade(historia(['linho', 'linho', 'linho', 'linho', 'gloria']), RC.aleatorio(3)).protecao !== 'alta',
    'a Glória não zera a conta do Ouro (o 20º sem Ouro é Ouro mesmo com uma Glória no meio) e conta como Prata ou melhor');
  checar(RC.raridade(RC.vazio(), RC.aleatorio(9)).raridade === 'prata', 'o primeiro sorteio da vida é uma Prata');
  // o sorteio de marco
  checar(JSON.stringify([0, 1, 2, 3, 4, 5, 9].map((n) => RC.chancesDeMarco(n))) === JSON.stringify([
    { prata: 40, ouro: 35, gloria: 25 }, { prata: 25, ouro: 35, gloria: 40 }, { prata: 10, ouro: 35, gloria: 55 }, { prata: 0, ouro: 30, gloria: 70 },
    { prata: 0, ouro: 15, gloria: 85 }, { prata: 0, ouro: 0, gloria: 100 }, { prata: 0, ouro: 0, gloria: 100 }]),
  'no marco: Prata 40%, Ouro 35% e Glória 25%; cada marco sem Glória dá 15 pontos a ela, tirados da Prata e depois do Ouro');
  const cm = { prata: 0, ouro: 0, gloria: 0 };
  let baixa = false;
  for (let i = 0; i < 20000; i++) { const x = RC.raridadeDeMarco(historia(['ouro']), RC.aleatorio(i + 11)).raridade; if (cm[x] === undefined) baixa = true; else cm[x]++; }
  checar(!baixa && Math.abs(cm.prata / 200 - 40) < 1.5 && Math.abs(cm.ouro / 200 - 35) < 1.5 && Math.abs(cm.gloria / 200 - 25) < 1.5,
    'o marco nunca dá Linho nem Bronze, e as chances batem (' + Object.entries(cm).map(([k, v]) => k + ' ' + (v / 200).toFixed(1)).join(', ') + ')');
  const marcos = (rs) => ({ eventos: Object.fromEntries(rs.map((r, i) => ['unidade:' + (i + 1), { em: i + 1, carta: 'mana', raridade: r }])) });
  checar(RC.marcosSemGloria(marcos(['prata', 'ouro'])) === 2 && RC.marcosSemGloria(marcos(['prata', 'gloria'])) === 0 && RC.marcosSemGloria(marcos(['gloria', 'prata', 'ouro', 'prata'])) === 3,
    'a proteção do marco conta os marcos desde a última Glória, e zera quando ela sai');
}

// --- receber, cópias, repetidas e fontes ---
{
  let r = RC.receber(RC.vazio(), 'bau', 'bau:dia:7', { dono: 'ana', em: 1000 });
  const primeira = r.resultado;
  checar(primeira.raridade === 'prata' && primeira.nova && primeira.versaoNova && primeira.copias === 1 && primeira.tem === 1 && primeira.total === 13
    && r.cartas.eventos['bau:dia:7'].carta === primeira.carta && r.cartas.eventos['bau:dia:7'].raridade === 'prata', 'o baú paga uma carta (a primeira da vida em Prata) e o evento guarda o que pagou');
  const mesma = RC.receber(r.cartas, 'bau', 'bau:dia:7', { dono: 'ana', em: 9999 });
  checar(mesma.resultado.repetido && mesma.resultado.carta === primeira.carta && Object.keys(mesma.cartas.eventos).length === 1, 'a mesma chave não paga duas vezes, e o resultado dela fica');
  checar(JSON.stringify(RC.sortear(r.cartas, 'ana', 'bau:dia:14')) === JSON.stringify(RC.sortear(r.cartas, 'ana', 'bau:dia:14')), 'o mesmo evento sobre o mesmo estado sorteia igual (todo aparelho tira o mesmo)');
  RC.FONTES.conhecer.ativa = false;
  const desligada = RC.receber(r.cartas, 'conhecer', 'conhecer:14', { dono: 'ana' }).resultado;
  RC.FONTES.conhecer.ativa = true;
  checar(desligada === null && RC.receber(r.cartas, 'xyz', 'xyz:1', {}).resultado === null && RC.receber(r.cartas, 'bau', 'unidade:1', {}).resultado === null,
    'fonte desligada, desconhecida ou chave de outra fonte não paga');
  const fontes = Object.keys(RC.FONTES).sort().join();
  checar(fontes === 'album,bau,celula,conhecer,convidado,convite,desafio,dias,discipulado,parabolas,passos,pratica,proposito,unidade' && Object.values(RC.FONTES).every((f) => f.ativa)
    && ['album', 'unidade', 'dias'].every((f) => RC.FONTES[f].premio === 'marco'), 'as fontes aprovadas pelo dono estão na lista e ligadas; álbum, unidade e dias são sorteios de marco');
  const m = RC.receber(r.cartas, 'unidade', 'unidade:1', { dono: 'ana', em: 1001 });
  checar(m.resultado.marco && ['prata', 'ouro', 'gloria'].includes(m.resultado.raridade) && m.resultado.carta, 'o fim de uma unidade paga um sorteio de marco, com carta');
  // repetidas: a contagem sai do livro-caixa, uma cópia por evento
  const duas = { eventos: { 'bau:dia:7': { em: 1, carta: 'mana', raridade: 'bronze' }, 'bau:dia:14': { em: 2, carta: 'mana', raridade: 'bronze' }, 'bau:dia:21': { em: 3, carta: 'mana', raridade: 'ouro' } } };
  const t = RC.tem(duas);
  checar(t.mana.bronze === 2 && t.mana.ouro === 1 && RC.resumo(duas).repetidas === 1 && RC.resumo(duas).copias === 3 && RC.copias(duas).map((x) => x.id).join() === 'bau:dia:7,bau:dia:14,bau:dia:21',
    'repetidas contadas certo: cada evento é uma cópia com id próprio (a chave), origem e data');
  // o viés para carta nova e o álbum atual
  let novas = 0, doAtual = 0;
  const contasV = 150;
  for (let p = 0; p < contasV; p++) {
    let c = RC.vazio();
    for (let d = 1; d <= 13; d++) { const x = RC.receber(c, 'bau', 'bau:dia:' + d, { dono: 'v' + p, em: d }); c = x.cartas; if (x.resultado.nova) novas++; if (x.resultado.album === 'herois') doAtual++; }
  }
  checar(novas / (contasV * 13) > 0.9 && doAtual / (contasV * 13) > 0.45, 'nos 13 primeiros sorteios, ' + (novas / contasV / 13 * 100).toFixed(0) + '% de cartas novas, e o álbum atual dá ' + (doAtual / contasV / 13 * 100).toFixed(0) + '% (mais que os outros três juntos)');
  // álbum completo: troféu e um sorteio de marco junto
  const herois = RC.albuns()[0].cartas.map((x) => x.id);
  let c = { eventos: Object.fromEntries(herois.slice(0, 12).map((id, i) => ['bau:dia:' + (i + 1), { em: i + 1, carta: id, raridade: 'linho' }])) };
  let x = null;
  for (let d = 13; !x || x.resultado.completou !== 'herois'; d++) { x = RC.receber(c, 'bau', 'bau:dia:' + d, { dono: 'ana', em: d }); c = x.cartas; if (d > 400) break; }
  checar(x.resultado.completou === 'herois' && c.eventos['album:herois'].carta && x.extra.length === 1 && x.extra[0].marco && RC.resumo(c).albuns[0].completo,
    'a carta que falta completa Heróis da fé: o álbum fica completo e paga um sorteio de marco junto');
}

// --- lançamento aos poucos: só as cartas com desenho saem ---
{
  // com todas as cartas comuns já lançadas, simula a véspera: a última comum volta a "não lançada"
  const especial = (x) => CATALOGO.albuns.find((a) => a.id === x.album).especial;
  const ultima = CATALOGO.cartas.some((x) => !x.lancada && !especial(x)) ? null : CATALOGO.cartas.filter((x) => !especial(x)).pop();
  const CAT_L = ultima ? { ...CATALOGO, cartas: CATALOGO.cartas.map((x) => (x === ultima ? { ...x, lancada: false } : x)) } : CATALOGO;
  const ESQ_L = esqueletoDoCatalogo(CAT_L);
  contexto.window.CARTAS_INDICE = ESQ_L;
  const lancadas = new Set(CAT_L.cartas.filter((c) => c.lancada).map((c) => c.id));
  let soLancadas = true;
  let c = RC.vazio();
  for (let d = 1; d <= 300; d++) { const x = RC.receber(c, 'bau', 'bau:dia:' + d, { dono: 'lanc', em: d }); c = x.cartas; soLancadas &&= lancadas.has(x.resultado.carta); }
  for (let d = 1; d <= 40; d++) { const x = RC.receber(c, 'unidade', 'unidade:' + d, { dono: 'lanc', em: 400 + d }); c = x.cartas; soLancadas &&= lancadas.has(x.resultado.carta); }
  const r = RC.resumo(c);
  const nLancadas = CAT_L.cartas.filter((x) => x.lancada && !CAT_L.albuns.find((a) => a.id === x.album).especial).length;
  checar(soLancadas && r.lancadas === nLancadas && r.cartas === nLancadas, 'carta não lançada nunca sai (340 sorteios, comuns e de marco, só as ' + nLancadas + ' lançadas, todas recebidas)');
  // só pode completar o álbum que tem as 13 lançadas (lido do catálogo); os outros, nunca
  const albunsInteiros = new Set(CAT_L.albuns.filter((a) => !a.especial && CAT_L.cartas.filter((x) => x.album === a.id && x.lancada).length === 13).map((a) => a.id));
  const completos = Object.keys(c.eventos).filter((k) => k.startsWith('album:')).map((k) => k.slice(6));
  checar(r.albuns.every((a) => !a.completo || albunsInteiros.has(a.id)) && completos.every((id) => albunsInteiros.has(id)),
    'nenhum álbum completa enquanto as 13 não forem lançadas e estiverem na coleção (inteiros hoje: ' + ([...albunsInteiros].join(', ') || 'nenhum') + ')');
  // a próxima a lançar: a primeira carta ainda não lançada de um álbum comum (lida do catálogo)
  const proxima = CAT_L.cartas.find((x) => !x.lancada && !CAT_L.albuns.find((a) => a.id === x.album).especial);
  const comNoe = ESQ_L.map((a) => (a.id === proxima.album ? { ...a, c: a.c.replace('~' + proxima.id, proxima.id) } : a));
  contexto.window.CARTAS_INDICE = comNoe;
  const x = RC.receber(c, 'bau', 'bau:dia:301', { dono: 'lanc', em: 999 });
  checar(x.resultado.carta === proxima.id || Array.from({ length: 20 }, (_, i) => RC.cartaDoSorteio(c, RC.aleatorio(i + 5), '', 'linho')).includes(proxima.id),
    'lançar uma carta põe ela no sorteio, e o viés para carta nova a traz logo');
  let novaVem = 0;
  for (let i = 0; i < 400; i++) if (RC.cartaDoSorteio(c, RC.aleatorio(i + 1), '', 'linho') === proxima.id) novaVem++;
  // o viés para carta nova: bem acima da parte justa (1 entre as lançadas) e pelo menos 1 em 4
  const parteJusta = 1 / (lancadas.size + 1);
  checar(novaVem / 400 > Math.max(0.25, 5 * parteJusta), 'a carta recém-lançada sai em ' + (novaVem / 4).toFixed(0) + '% dos sorteios de quem já tem as outras (a parte justa seria ' + (parteJusta * 100).toFixed(0) + '%)');
  // Semeadores sem desenho: o limiar fica anotado e a carta vem quando for lançada (as cartas
  // dos limiares 1 e 2 voltam a "não lançadas" aqui, para o teste não depender do catálogo de hoje)
  const ESQ_SEM = ESQ_HOJE.map((a) => (a.id === 'semeadores' ? { ...a, c: a.c.replace(/(^| )(semente-lancada|andre-chama-pedro):/g, '$1~$2:') } : a));
  contexto.window.CARTAS_INDICE = ESQ_SEM;
  const quem = { cartasServidor: { chaves: ['convite:tier:1', 'convite:tier:2'] } };
  const e0 = { ...CC.normalizarEstado({}), dono: 'ana', cartas: RC.vazio() };
  const p1 = RC.emDia(e0, { dono: 'ana', em: 10, quem });
  checar(p1.cartas.eventos['convite:tier:1'].pendente && p1.cartas.eventos['convite:tier:2'].pendente && !RC.copias(p1.cartas).length && RC.resumo(p1.cartas).alcancados.join() === 'convite:tier:1,convite:tier:2',
    'limiar de Semeadores sem desenho fica anotado como alcançado, sem carta');
  checar(!RC.emDia({ ...e0, cartas: p1.cartas }, { dono: 'ana', em: 11, quem }).novos.length, 'e não é pago de novo enquanto espera');
  contexto.window.CARTAS_INDICE = ESQ_SEM.map((a) => (a.id === 'semeadores' ? { ...a, c: a.c.replace('~semente-lancada', 'semente-lancada') } : a));
  const p2 = RC.emDia({ ...e0, cartas: p1.cartas }, { dono: 'ana', em: 12, quem });
  checar(p2.novos.length === 1 && p2.cartas.eventos['convite:tier:1'].carta === 'semente-lancada' && p2.cartas.eventos['convite:tier:1'].raridade === 'linho' && p2.cartas.eventos['convite:tier:2'].pendente,
    'quando a carta é lançada, o limiar anotado paga a carta, sem se perder');
  const f = CC.fundirCartas(p1.cartas, p2.cartas);
  checar(f.eventos['convite:tier:1'].carta === 'semente-lancada' && CC.fundirCartas(p2.cartas, p1.cartas).eventos['convite:tier:1'].carta === 'semente-lancada',
    'na fusão, o evento que já pagou a carta vence o que ainda esperava');
  contexto.window.CARTAS_INDICE = ESQ_TODAS;
}

// --- estado das cartas: forma e fusão entre aparelhos (02-estado.js) ---
{
  const lixo = CC.limparCartas({ eventos: { 'bau:dia:7': { em: 5, carta: 'arca-alianca', raridade: 'ouro' }, 'bau dia 8': { em: 1 }, 'bau:dia:9': { em: 2, carta: 'X<b>', raridade: 'ouro' },
    'bau:dia:10': { em: 3, carta: 'mana', raridade: 'diamante' }, 'convite:tier:1': { em: 2, pendente: true } }, glorias: { x: 1 } });
  checar(JSON.stringify(lixo) === JSON.stringify({ eventos: { 'bau:dia:7': { em: 5, carta: 'arca-alianca', raridade: 'ouro' }, 'convite:tier:1': { em: 2, pendente: 1 } } }),
    'a forma das cartas é conferida: chave inválida, carta ou raridade estranha e campos a mais saem; o alcançado fica');
  checar(Object.keys(CC.limparCartas({ eventos: Object.fromEntries(Array.from({ length: 2500 }, (_, i) => ['bau:dia:' + i, { em: i, carta: 'mana', raridade: 'linho' }])) }).eventos).length === 2000
    && JSON.stringify(CC.limparCartas(null)) === JSON.stringify(RC.vazio()), 'no máximo 2000 eventos; nada vira vazio');
  const a = { eventos: { 'bau:dia:7': { em: 10, carta: 'mana', raridade: 'linho' }, 'bau:dia:14': { em: 30, carta: 'perola', raridade: 'bronze' } } };
  const b = { eventos: { 'bau:dia:14': { em: 20, carta: 'belem', raridade: 'prata' }, 'bau:dia:21': { em: 50, carta: 'mana', raridade: 'linho' } } };
  const ab = CC.fundirCartas(a, b);
  const ordenar = (x) => JSON.stringify(Object.entries(x.eventos).sort());
  checar(ordenar(ab) === ordenar(CC.fundirCartas(b, a)), 'a fusão das cartas dá o mesmo resultado nos dois sentidos');
  checar(Object.keys(ab.eventos).sort().join() === 'bau:dia:14,bau:dia:21,bau:dia:7' && ab.eventos['bau:dia:14'].carta === 'belem' && RC.tem(ab).mana.linho === 2,
    'a fusão une os eventos por chave (vale o registro mais antigo): o baú do dia 14 conta uma vez só');
  checar(ordenar(CC.fundirCartas(ab, ab)) === ordenar(ab) && RC.copias(CC.fundirCartas(ab, a)).length === RC.copias(ab).length, 'fundir de novo com o que já veio não duplica nenhuma cópia');
  const e1 = { ...CC.normalizarEstado({}), atualizadoEm: 100, cartas: a };
  const e2 = { ...CC.normalizarEstado({}), atualizadoEm: 200, zeradoEm: 200, cartas: RC.vazio() };
  checar(Object.keys(CC.fundir(e1, e2).cartas.eventos).length === 2 && !CC.PROGRESSO_DA_TRILHA.includes('cartas'), 'na fusão com um aparelho que zerou, as cartas dos dois lados ficam');
  const antigo = { atualizadoEm: 300, lidos: [1], licoes: [], oia: {}, anotacoes: {}, marcadoEm: {}, licoesEm: {} };
  checar(Object.keys(CC.fundir(e1, antigo).cartas.eventos).length === 2, 'um aparelho com a versão antiga, que manda o estado sem cartas, não as apaga');
}

// --- R2.1: ficar em dia com a célula (o pulo e os dias pendentes) ---
{
  const base = (extra) => ({ ...CC.normalizarEstado({}), ...extra });
  const ate = (n) => Array.from({ length: n }, (_, i) => i + 1);
  checar(CC.diaDoPlano(base({ lidos: ate(30), dia: 30 })) === 31 && CC.diaDoPlano(base({ lidos: ate(30), dia: 50 })) === 50,
    'ficar em dia: sem pulo, o dia é o primeiro não lido, ou o escolhido ainda não lido (como antes)');
  checar(CC.diaDoPlano(base({ lidos: [1, 2, 4], dia: 4 })) === 3, 'ficar em dia: sem pulo, um dia para trás não lido puxa a pessoa de volta (como antes)');
  const pulou = base({ lidos: ate(30), dia: 40, pulouPara: 40 });
  checar(CC.diaDoPlano(pulou) === 40, 'ficar em dia: quem pulou para o dia 40 da célula está no dia 40, com os dias 31 a 39 sem ler');
  checar(CC.diaDoPlano({ ...pulou, dia: 33 }) === 40 && CC.diaDoPlano({ ...pulou, dia: 30 }) === 40,
    'ficar em dia: abrir um pendente (o dia escolhido antes do pulo) não tira a pessoa do dia da célula');
  checar(CC.diaDoPlano({ ...pulou, lidos: [...ate(30), 40, 41], dia: 41 }) === 42, 'ficar em dia: lido o dia da célula, segue para o seguinte');
  checar(CC.diaDoPlano({ ...pulou, lidos: [...ate(30), ...ate(365).filter((n) => n >= 40)], dia: 365 }) === 31, 'ficar em dia: lido tudo dali para a frente, sobram os pendentes');
  // o pulo não marca nada: nem lido, nem data, nem chama, nem dias com a Palavra, nem baú
  const antes = base({ lidos: ate(30), dia: 31, marcadoEm: Object.fromEntries(ate(30).map((n) => [n, CC.somaDias('2026-03-01', n - 1)])) });
  const depois = { ...antes, dia: 40, pulouPara: 40 };
  checar(JSON.stringify(depois.lidos) === JSON.stringify(antes.lidos) && CC.datasFeitas(depois).size === CC.datasFeitas(antes).size
    && CC.diasComAPalavra(depois) === CC.diasComAPalavra(antes) && CC.semanasCompletas(depois) === CC.semanasCompletas(antes),
  'ficar em dia: pular não conta leitura (os mesmos lidos, as mesmas datas, os mesmos dias com a Palavra e semanas completas)');
  checar(!CC.bauLiberado(35, depois) && !CC.bauLiberado(42, { ...depois, lidos: [...depois.lidos, 40, 41, 42] }),
    'ficar em dia: pular não abre baú (o 35, todo pendente, nem o 42, com 3 dos 7 dias lidos)');
  checar(RC.FONTES.unidade.detectar(depois).length === RC.FONTES.unidade.detectar(antes).length && RC.FONTES.dias.detectar(depois).length === RC.FONTES.dias.detectar(antes).length,
    'ficar em dia: pular não paga carta de unidade nem de dias');
  // os pendentes (a peça volta.js): os dias antes do pulo que não foram lidos
  const doc = contexto.document;
  contexto.document = { ...doc, querySelector: () => ({}) };
  runInContext(readFileSync(join(AQUI, 'src', 'sob-demanda', 'volta.js'), 'utf8'), contexto, { filename: 'volta.js' });
  contexto.document = doc;
  const V = CC.volta;
  checar(V.pendentes(depois).join() === ate(39).filter((n) => n > 30).join() && !V.pendentes(antes).length, 'ficar em dia: os pendentes são os dias 31 a 39; sem pulo, nenhum');
  checar(V.pendentes({ ...depois, lidos: [...depois.lidos, 33, 40] }).join() === '31,32,34,35,36,37,38,39', 'ficar em dia: lido um pendente, ele sai da lista');
  checar(V.atrasado(31, 33) && !V.atrasado(31, 32) && !V.atrasado(31, 0) && !V.atrasado(40, 40), 'ficar em dia: o convite é para quem está 2 dias ou mais atrás da célula');
  // entre aparelhos, na normalização e no Zerar
  checar(CC.fundir(base({ atualizadoEm: 2, pulouPara: 0, dia: 31 }), base({ atualizadoEm: 1, pulouPara: 40 })).pulouPara === 40
    && CC.fundir(base({ atualizadoEm: 1, pulouPara: 60 }), base({ atualizadoEm: 2, pulouPara: 40 })).pulouPara === 60,
  'ficar em dia: entre aparelhos vale o maior pulo (o aparelho antigo não traz a pessoa de volta)');
  checar(CC.normalizarEstado({ pulouPara: 400 }).pulouPara === 0 && CC.normalizarEstado({ pulouPara: '40' }).pulouPara === 0 && CC.normalizarEstado({ pulouPara: 2.5 }).pulouPara === 0
    && CC.normalizarEstado({ pulouPara: 40 }).pulouPara === 40, 'ficar em dia: o estado guarda só um dia do plano inteiro como pulo');
  checar(CC.PROGRESSO_DA_TRILHA.includes('pulouPara'), 'ficar em dia: o "Zerar" recomeça do dia 1, sem pulo');
  checar(CC.fundir({ ...base({ pulouPara: 40, atualizadoEm: 1 }) }, { ...base({ pulouPara: 0 }), atualizadoEm: 5, zeradoEm: 5 }).pulouPara === 0, 'ficar em dia: o Zerar que chega de outro aparelho tira o pulo');
}

// --- R3.1: as temporadas (a conta mora em 02b-jogo.js; o selo vai para os troféus) ---
{
  const base = (extra) => ({ ...CC.normalizarEstado({}), ...extra });
  const ate = (n) => Array.from({ length: n }, (_, i) => i + 1);
  const de = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  checar(CC.temporadaDoDia(1).numero === 1 && CC.temporadaDoDia(10).numero === 1 && CC.temporadaDoDia(11).numero === 2
    && CC.temporadaDoDia(365).numero === 36 && CC.temporadaDoDia(0) === null, 'temporadas: o dia diz a temporada (1 a 10 é a 1, 11 é a 2, 365 é a 36, o dia 0 não tem)');
  checar(CC.temporadaCompletaEm(1, base({ lidos: ate(10) })) && !CC.temporadaCompletaEm(1, base({ lidos: ate(9) })) && !CC.temporadaCompletaEm(2, base({ lidos: ate(10) })),
    'temporadas: fecha com todos os dias dela lidos, e só ela');
  const t2 = CC.temporadaDoDia(11);
  const p = CC.progressoTemporada(t2, base({ lidos: [...ate(10), 11, 12, 15] }));
  checar(p.feitos === 3 && p.total === 10, 'temporadas: o progresso conta os dias lidos dentro da temporada (3 de 10, faltam 7)');
  // R2.1: pular para a célula não fecha temporada; ler os dias dela, sim
  const pulou = base({ lidos: ate(30), dia: 40, pulouPara: 40 });
  checar(!CC.temporadaCompletaEm(4, pulou) && !CC.temporadaCompletaEm(4, { ...pulou, lidos: [...ate(30), ...de(40, 46)] }) && CC.temporadaCompletaEm(5, { ...pulou, lidos: [...ate(30), ...de(40, 46)] }),
    'temporadas: o pulo para o dia 40 não fecha a temporada 4 (os dias 32 a 39 ficam pendentes); ler 40 a 46 fecha a 5');
  checar(CC.temporadaCompletaEm(4, { ...pulou, lidos: [...ate(46)] }), 'temporadas: lidos os pendentes, a temporada 4 fecha também');
  // o dia 0 conta como dia com a Palavra, mas não é dia do plano: não fecha nem começa temporada
  checar(!CC.trofeus(base({ diaZero: '2026-11-01' })).temporadas.some((t) => t.ganho || t.feitos), 'temporadas: o dia 0 não conta dia de nenhuma temporada');
  const tr = CC.trofeus(base({ lidos: ate(20) })).temporadas;
  checar(tr.length === 36 && tr.filter((t) => t.ganho).map((t) => t.numero).join() === '1,2' && tr[0].titulo === D.temporadas[0].selo && tr[0].sub === D.temporadas[0].titulo && tr[0].tipo === 'temporada',
    'temporadas: os troféus têm um selo por temporada, com o nome do selo e o da temporada (dias 1 a 20 lidos: selos 1 e 2)');
}

// --- R3.3: o calendário sazonal da célula (desafios-grupo.mjs, só números somados) ---
{
  const { pascoa, momentoDe, momentoDaCelula, MOMENTOS, janelaDoMomento } = await import('./desafios-grupo.mjs');
  const ate = (n) => Array.from({ length: n }, (_, i) => i + 1);
  // um estado com os dias lidos e a data de cada um
  const est = (pares) => ({ lidos: pares.map(([n]) => n), marcadoEm: Object.fromEntries(pares) });
  const em = (dias, data) => dias.map((n) => [n, data]);
  checar(pascoa(2026) === '2026-04-05' && pascoa(2027) === '2027-03-28' && pascoa(2028) === '2028-04-16' && pascoa(2029) === '2029-04-01',
    'calendário: a Páscoa de 2026 a 2029 (5/4, 28/3, 16/4, 1/4)');
  const sem = janelaDoMomento('semana-santa', 2027);
  checar(sem.inicio === '2027-03-21' && sem.fim === '2027-03-28' && janelaDoMomento('fevereiro', 2028).fim === '2028-02-29' && janelaDoMomento('fevereiro', 2027).fim === '2027-02-28',
    'calendário: a Semana Santa vai do Domingo de Ramos à Páscoa (8 dias), e fevereiro tem 28 ou 29 dias');
  const qual = (h) => (momentoDe(h) || { m: { id: '' } }).m.id;
  checar(qual('2027-01-10') === 'janeiro' && qual('2027-02-03') === 'fevereiro' && qual('2027-03-25') === 'semana-santa' && qual('2027-09-15') === 'setembro'
    && qual('2026-11-15') === 'novembro' && qual('2027-05-20') === '' && qual('2027-08-28') === 'setembro' && qual('2026-12-03') === 'novembro' && qual('2026-12-10') === '',
  'calendário: o momento do dia (o que corre; o que terminou há até 5 dias; o que começa em até 7; nada em maio)');
  checar(MOMENTOS.length === 5 && MOMENTOS.every((m) => m.titulo && m.texto && m.selo && !/[—–!]|jornada|mergulh|poderos|incrível|transforma/i.test(m.titulo + m.texto + m.selo)),
    'calendário: os 5 momentos têm nome, texto e selo, sem exagero');
  // novembro (soma): cada um conta até 30 dias lidos no mês, pendentes inclusive; fora do mês não conta
  const nov = momentoDaCelula({ hoje: '2026-11-15', temporadas: D.temporadas, estados: [
    est(em(ate(40), '2026-11-10')), est(em(ate(5), '2026-11-02')), est(em(ate(10), '2026-10-20')), est([...em(ate(20), '2026-11-14'), [21, '2026-11-16']]),
  ] });
  checar(nov.id === 'novembro' && nov.fase === 'durante' && nov.pessoas === 4 && nov.meta === 120 && nov.total === 55 && nov.diaDaJanela === 15 && nov.diasDaJanela === 30 && !nov.chegou,
    'calendário: novembro soma até 30 dias por pessoa dentro do mês (30 + 5 + 0 + 20 = 55 de 120), sem contar outubro nem depois de hoje');
  checar(momentoDaCelula({ hoje: '2026-11-15', temporadas: D.temporadas, estados: [{ lidos: [], marcadoEm: { 1: '2026-11-03' } }] }).total === 0,
    'calendário: uma data que ficou de um dia que não está mais lido (zerado) não conta');
  // fevereiro (dias): um dia conta quando metade da célula leu um dia do plano nele
  const fev = momentoDaCelula({ hoje: '2027-02-03', temporadas: D.temporadas, estados: [
    est([[1, '2027-02-01'], [2, '2027-02-02']]), est([[1, '2027-02-01']]), est([]), est([[5, '2027-01-31']]),
  ] });
  checar(fev.id === 'fevereiro' && fev.total === 1 && fev.meta === 21, 'calendário: fevereiro conta o dia 1 (2 de 4 leram), não o dia 2 (1 de 4) nem janeiro');
  // setembro (temporadas): quem fechou uma temporada com o último dia dela marcado no mês
  const set = momentoDaCelula({ hoje: '2027-09-10', temporadas: D.temporadas, estados: [
    est([...em(ate(9), '2027-08-20'), [10, '2027-09-05']]), est(em(ate(10), '2027-08-30')), est(em(ate(9), '2027-09-02')),
  ] });
  checar(set.id === 'setembro' && set.meta === 2 && set.total === 1 && !set.chegou, 'calendário: setembro conta quem fechou uma temporada no mês (1 de 2: fechar em agosto ou ficar a 1 dia não conta)');
  // antes e depois
  const antes = momentoDaCelula({ hoje: '2027-08-28', temporadas: D.temporadas, estados: [est(em(ate(10), '2027-08-27'))] });
  const depois = momentoDaCelula({ hoje: '2026-12-03', temporadas: D.temporadas, estados: [est(em(ate(30), '2026-11-20'))] });
  checar(antes.fase === 'antes' && antes.total === 0 && depois.fase === 'depois' && depois.total === 30 && depois.chegou, 'calendário: antes do começo nada conta; depois do fim, o resultado fica (e a meta batida aparece)');
  // só números: nada de quem leu
  checar(Object.keys(nov).sort().join() === 'chegou,diaDaJanela,diasDaJanela,fase,fim,id,inicio,meta,pessoas,selo,texto,tipo,titulo,total',
    'calendário: o que vai para a célula são só números somados, sem nomes nem dados de cada pessoa');
  checar(momentoDaCelula({ hoje: '2027-05-20', estados: [] }) === null, 'calendário: fora dos momentos, a célula não recebe nada');
}

// --- R3.4: a retrospectiva de dezembro ---
{
  const { anoDaRetrospectiva, anoDaCelula, PESSOAS_MINIMAS_RETROSPECTIVA } = await import('./desafios-grupo.mjs');
  const ate = (n) => Array.from({ length: n }, (_, i) => i + 1);
  const est = (dias, data) => ({ lidos: dias, marcadoEm: Object.fromEntries(dias.map((n) => [n, data])) });
  checar(anoDaRetrospectiva('2026-12-01') === 2026 && anoDaRetrospectiva('2026-12-31') === 2026 && anoDaRetrospectiva('2027-01-07') === 2026
    && anoDaRetrospectiva('2027-01-08') === 0 && anoDaRetrospectiva('2026-11-30') === 0, 'retrospectiva: a época vai de 1º de dezembro a 7 de janeiro (em janeiro, o ano que acabou)');
  const base = { ano: 2026, ate: '2026-12-15', plano: D.plano, temporadas: D.temporadas };
  const poucos = anoDaCelula({ ...base, estados: [est(ate(40), '2026-11-10'), est(ate(5), '2026-12-02')] });
  checar(PESSOAS_MINIMAS_RETROSPECTIVA === 3 && poucos.poucos && poucos.pessoas === 2 && poucos.diasLidos === undefined,
    'retrospectiva: com menos de 3 pessoas, a célula não recebe números (ninguém é reconhecido por eles)');
  const ano = anoDaCelula({ ...base, encontros: ['2026-03-01', '2026-03-08', '2025-12-01', '2026-12-20'],
    estados: [est(ate(40), '2026-11-10'), est(ate(5), '2026-12-02'), est(ate(10), '2025-12-20'), est(ate(20), '2026-12-16')] });
  const capitulos = [...ate(40), ...ate(5)].reduce((s, n) => s + D.plano[n - 1].trechos.reduce((x, t) => x + t.ate - t.de + 1, 0), 0);
  checar(ano.diasLidos === 45 && ano.capitulos === capitulos && ano.temporadas === 4 && ano.encontros === 2 && ano.pessoas === 4,
    'retrospectiva: o ano da célula soma os dias do plano marcados no ano até hoje (45), os capítulos, as temporadas concluídas no ano (4) e os encontros do ano (2)');
  checar(Object.keys(ano).sort().join() === 'ano,capitulos,diasLidos,encontros,metas,momentos,pessoas,temporadas', 'retrospectiva: o ano da célula leva só números somados');
  checar(ano.momentos === 5 && ano.metas === 0 && anoDaCelula({ ...base, estados: [0, 1, 2].map(() => est(ate(30), '2026-11-05')) }).metas === 1,
    'retrospectiva: as metas do calendário batidas no ano (novembro com 30 dias de cada um conta 1 de 5)');
  // o ano da pessoa: contado no aparelho, só do estado dela (peça retrospectiva.js)
  const doc = contexto.document;
  contexto.document = { ...doc, querySelector: () => ({}) };
  for (const f of ['retrospectiva-dados.js', 'retrospectiva.js']) runInContext(readFileSync(join(AQUI, 'src', 'sob-demanda', f), 'utf8'), contexto, { filename: f });
  contexto.document = doc;
  const R = CC.retrospectiva;
  // os dias 1 a 20 lidos na segunda a sexta de 2 semanas de março (10 datas), mais o dia 21 em 2025
  const datas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13'];
  const meu = { ...CC.normalizarEstado({}), lidos: ate(21), marcadoEm: { ...Object.fromEntries(ate(20).map((n) => [n, datas[Math.floor((n - 1) / 2)]])), 21: '2025-12-30' }, diasComPalavra: ['2026-01-04', '2025-05-01'] };
  const m = R.meuAno(2026, meu);
  checar(m.diasComAPalavra === 11 && m.diasDoPlano === 20 && m.semanas === 2 && m.mes === 2 && m.diasNoMes === 10 && m.livros.join() === 'Gênesis' && m.temporadas.map((t) => t.numero).join() === '1,2',
    'retrospectiva: o ano da pessoa (11 dias com a Palavra, 20 dias do plano, 2 semanas completas, março, Gênesis, temporadas 1 e 2)');
  checar(R.anoDaRetrospectiva('2027-01-05') === 2026 && R.anoDaRetrospectiva('2026-11-15') === 0, 'retrospectiva: o app tem a mesma época do servidor');
  // Retrospectiva v2, fase 1 (docs/fases/retrospectiva-v2.md): mais números, todos do estado do aparelho.
  // A estimativa de minutos é a da Trilha (03-trilha.js), lida do próprio arquivo.
  if (!CC.minutosDoDia) {
    const trecho = readFileSync(join(AQUI, 'src', 'app', '03-trilha.js'), 'utf8').match(/  CC\.PALAVRAS_POR_MINUTO = [\s\S]*?\n  };/)[0];
    runInContext('(function (CC) {' + trecho + '})(window.CC);', contexto, { filename: '03-trilha.js (minutos)' });
  }
  const msDe = (d) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)), 12).getTime();
  const meu2 = { ...meu, origens: { 3: 'papel', 4: 'papel', 21: 'papel' },
    cartas: { eventos: { 'bau:1': { em: msDe('2025-06-01'), carta: 'x', raridade: 'linho' }, 'bau:2': { em: msDe('2026-02-01'), carta: 'x', raridade: 'prata' }, 'bau:3': { em: msDe('2026-03-01'), carta: 'y', raridade: 'bronze' }, 'bau:4': { em: msDe('2026-03-02'), pendente: 1 } } },
    marcas: { 'João 3:16': { cor: 1, em: msDe('2026-05-01') }, 'Salmos 23:1': { cor: 2, em: msDe('2026-04-01') }, 'Gênesis 1:1': { cor: 0, em: msDe('2026-03-01') }, 'Rute 1:16': { cor: 1, em: msDe('2025-03-01') } },
    notas: { a: { criadaEm: msDe('2026-06-01'), versos: [] }, b: { criadaEm: msDe('2026-06-02'), apagadaEm: msDe('2026-06-03'), versos: [] }, c: { criadaEm: msDe('2025-06-01'), versos: [] } } };
  const m2 = R.meuAno(2026, meu2, '2026-12-18');
  const capsLivro = {};
  for (const n of ate(20)) for (const t of D.plano[n - 1].trechos) capsLivro[t.livro] = (capsLivro[t.livro] || 0) + t.ate - t.de + 1;
  const topo = Object.entries(capsLivro).sort((a, b) => b[1] - a[1])[0];
  const minutos20 = ate(20).reduce((s, n) => s + CC.minutosDoDia(D.plano[n - 1]), 0);
  checar(m2.primeiroDia === '2026-01-04' && m2.porMes[0] === 1 && m2.porMes[2] === 10 && m2.porMes.reduce((a, b) => a + b, 0) === 11 && m2.datas.length === 11 && m2.datas[0] === '2026-01-04',
    'retrospectiva v2: o primeiro dia do ano, os dias de cada mês e as datas do mapa do ano (os dias com a Palavra de 2026)');
  checar(m2.minutos === minutos20 && minutos20 > 0 && m2.naBiblia === 2 && m2.totalDoPlano === D.plano.length,
    'retrospectiva v2: os minutos somam a estimativa da Trilha dos dias do plano lidos no ano (' + minutos20 + '), e os 2 dias do ano no papel ("Li na minha Bíblia")');
  checar(m2.livroMaisLido && m2.livroMaisLido.livro === topo[0] && m2.livroMaisLido.capitulos === topo[1],
    'retrospectiva v2: o livro mais lido, pelos capítulos dos dias do plano lidos no ano (' + topo.join(', ') + ')');
  checar(m2.diaDaSemana === -1 && m2.maiorSequencia === 10,
    'retrospectiva v2: dia da semana empatado não aparece; a maior sequência conta o fim de semana coberto pelo escudo (10 dias)');
  checar(m2.cartas.copias === 2 && m2.cartas.novas === 1 && m2.cartas.melhor === 'prata' && m2.versiculos === 2 && m2.primeiroVersiculo === 'Salmos 23.1' && m2.anotacoes === 1,
    'retrospectiva v2: cartas do ano (2, 1 nova, a melhor Prata), versículos marcados no ano (2, o primeiro Salmos 23.1, sem marca apagada) e anotações do ano (1, sem a apagada)');
  // uma sequência que vem de dezembro do ano anterior, e o dia da semana com 7 datas e sem empate
  const corrida = ['2025-12-25', '2025-12-26', '2025-12-27', '2025-12-28', '2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05'];
  const meu3 = { ...CC.normalizarEstado({}), lidos: corrida.map((_, i) => i + 1), marcadoEm: Object.fromEntries(corrida.map((d, i) => [i + 1, d])) };
  const m3 = R.meuAno(2026, meu3, '2026-12-18');
  checar(m3.maiorSequencia === 10 && R.meuAno(2026, meu3, '2026-01-02').maiorSequencia === 9 && m3.diaDaSemana === 4 && m3.diasNoDiaDaSemana === 2,
    'retrospectiva v2: a sequência que vem de dezembro conta como a chama mostrava (10; 9 até 2 de janeiro), e o dia da semana é a quinta-feira (2 dias)');
  // com reacender e escudos: o mesmo número que a chama mostrou no seu maior dia do ano
  const datasR = [];
  for (let i = 0; i < 9; i++) datasR.push(CC.somaDias('2026-04-01', i));
  for (let i = 0; i < 6; i++) datasR.push(CC.somaDias('2026-04-14', i));
  for (let i = 0; i < 3; i++) datasR.push(CC.somaDias('2026-05-02', i * 2));
  const meu4 = { ...CC.normalizarEstado({}), lidos: datasR.map((_, i) => i + 1), marcadoEm: Object.fromEntries(datasR.map((d, i) => [i + 1, d])), reacesoEm: { '2026-04': '2026-04-14' } };
  let bruto = 0;
  for (const d of datasR) bruto = Math.max(bruto, CC.simularOfensiva(CC.datasFeitas(meu4), d, CC.reacesosDe(meu4)).atual);
  checar(R.meuAno(2026, meu4, '2026-12-18').maiorSequencia === bruto && bruto > 9,
    'retrospectiva v2: com reacender e escudos, a maior sequência é o maior número que a chama mostrou num dia do ano (' + bruto + ')');
  const vazio = R.meuAno(2026, CC.normalizarEstado({}), '2026-12-18');
  // os cartões (fase 2): só os que têm o que mostrar, com o número, a legenda e as frases
  const cartoesDe = (x) => R.cartoes(x, [], 2026, ', até hoje');
  const textoDe = (x) => cartoesDe(x).map((k) => [k.rotulo, k.valor, k.legenda, ...k.frases].join(' ')).join(' | ');
  const cvazio = cartoesDe(vazio);
  checar(vazio.diasComAPalavra === 0 && vazio.maiorSequencia === 0 && vazio.minutos === 0 && !vazio.livroMaisLido && !vazio.primeiroDia && !R.linhasMinhas(vazio).length
    && cvazio.length === 1 && /ainda não há leitura marcada/.test(cvazio[0].legenda),
  'retrospectiva v2: sem leitura no ano, nenhum número, e um cartão só (o aviso, sem resumo nem imagem)');
  checar(cartoesDe(m2).map((k) => k.id).join() === 'abertura,dias,mes,sequencia,plano,capitulos,generos,livros-do-ano,livros,temporadas,lugares,pessoas,autor,cartas,versiculos,encerramento,resumo'
    && cartoesDe(m3).map((k) => k.id).join() === 'abertura,dias,mes,semana,sequencia,plano,capitulos,generos,livros-do-ano,temporadas,lugares,pessoas,autor,encerramento,resumo'
    && cartoesDe(R.meuAno(2026, { ...meu3, marcadoEm: Object.fromEntries(corrida.map((d, i) => [i + 1, '2026-02-0' + (1 + (i % 3))])) }, '2026-12-18')).every((k) => k.id !== 'mes' && k.id !== 'semana'),
  'retrospectiva v2: um cartão por assunto, só com o que existe (sem o mês quando há um mês só, sem o dia da semana com poucas datas) (' + cartoesDe(m2).map((k) => k.id) + ' / ' + cartoesDe(m3).map((k) => k.id) + ')');
  const frases = textoDe(m2);
  checar(/O primeiro foi 4 de janeiro\./.test(frases) && /Você percorreu 5% do plano\./.test(frases) && /2 deles foram lidos na sua própria Bíblia\./.test(frases)
    && /1 delas era nova para você\./.test(frases) && /A versão mais alta foi Prata\./.test(frases) && /Foi o primeiro que você marcou no ano\./.test(frases) && cartoesDe(m2).find((k) => k.id === 'versiculos').desenho.includes('Salmos 23.1') && /E 1 anotação escrita\./.test(frases)
    && /10 dias seguidos/.test(frases),
  'retrospectiva v2: as frases dos cartões dizem só o que existe (' + frases.slice(0, 140) + '...)');
  checar(/dias de leitura numa quinta-feira/.test(textoDe(m3)) && /Cerca de \d+ (minutos|horas) de leitura, pela estimativa de cada dia\./.test(textoDe(m3)),
    'retrospectiva v2: o dia da semana e o tempo de leitura nos cartões');
  // Fase 4: gêneros, lugares, pessoas, livros e autor do ano, das tabelas de retrospectiva-dados.js
  {
    const T = CC.RETRO_DADOS;
    const nomes = CC.LIVROS.map(([l]) => l);
    const maxCap = {};
    for (const d of D.plano) for (const t of d.trechos) maxCap[t.livro] = Math.max(maxCap[t.livro] || 0, t.ate);
    const todas = [...T.REGIOES, ...T.AUTORES, ...T.PESSOAS];
    const ruins = todas.flatMap((x) => x.trechos.filter(([l, de, ate]) => !nomes.includes(l) || de < 1 || (ate !== T.TODO && (ate < de || ate > maxCap[l]))).map((t) => x.nome + ': ' + t.join(' ')));
    checar(!ruins.length && T.PESSOAS.length >= 80 && T.AUTORES.length >= 25,
      'retrospectiva v2: as tabelas da fase 4 só têm livros da Bíblia e capítulos que existem (' + (ruins.slice(0, 3).join('; ') || T.PESSOAS.length + ' pessoas, ' + T.AUTORES.length + ' autores') + ')');
    const cobre = T.GENEROS.every(([, de, ate], i) => (i === 0 ? nomes.indexOf(de) === 0 : nomes.indexOf(de) === nomes.indexOf(T.GENEROS[i - 1][2]) + 1)) && nomes.indexOf(T.GENEROS[7][2]) === 65
      && T.GENEROS.map(([g]) => g).join() === 'Lei,Históricos,Poéticos e de sabedoria,Profetas,Evangelhos,Atos,Cartas,Apocalipse';
    // cada capítulo da Bíblia cai em uma região no máximo, e em um autor no máximo
    const umSo = (tabela) => nomes.every((l) => { for (let c = 1; c <= maxCap[l]; c++) if (tabela.filter((x) => x.trechos.some(([y, de, ate]) => y === l && c >= de && c <= ate)).length > 1) return false; return true; });
    checar(cobre && umSo(T.REGIOES) && umSo(T.AUTORES) && T.REGIOES.map((r) => r.nome).join() === 'Mesopotâmia,Egito,Sinai e deserto,Canaã e Israel,Babilônia e Pérsia,Galileia e Judeia,Ásia Menor e Grécia,Roma'
      && !T.AUTORES.some((a) => a.trechos.some(([l]) => ['Jó', 'Hebreus', 'Rute', 'Ester', 'Juízes', '1 Reis'].includes(l))),
    'retrospectiva v2: os 8 gêneros cobrem os 66 livros em ordem; cada capítulo tem uma região e um autor no máximo; os livros de autoria incerta não têm autor');
    // as contas, conferidas à parte com os capítulos dos dias 1 a 20 (todos lidos em 2026 no m2)
    const caps = [];
    for (const n of ate(20)) for (const t of D.plano[n - 1].trechos) for (let c = t.de; c <= t.ate; c++) caps.push([t.livro, c]);
    const conta = (f) => caps.filter(f).length;
    const gn = (de, a) => conta(([l, c]) => l === 'Gênesis' && c >= de && c <= a);
    const mt = conta(([l]) => l === 'Mateus');
    const ex = conta(([l]) => l === 'Êxodo');
    const regiao = (nome) => (m2.regioes.find((r) => r.nome === nome) || {}).capitulos || 0;
    checar(m2.capitulosDoAno === caps.length && m2.generos.reduce((x, g) => x + g.capitulos, 0) === caps.length && (m2.generos.find((g) => g.nome === 'Evangelhos') || {}).capitulos === mt
      && regiao('Mesopotâmia') === gn(1, 11) && regiao('Canaã e Israel') === gn(12, 38) && regiao('Egito') === gn(39, 50) + ex && regiao('Galileia e Judeia') === mt,
    'retrospectiva v2: os gêneros somam os capítulos do ano, e cada região conta os capítulos dela (Gênesis 1-11 na Mesopotâmia, 12-38 em Canaã, 39-50 e Êxodo 1 no Egito, Mateus na Galileia e Judeia)');
    const pessoa = (nome) => (m2.pessoas.find((p) => p.nome === nome) || {}).capitulos;
    checar(m2.pessoas.length === 5 && m2.pessoas.every((p, i) => !i || p.capitulos <= m2.pessoas[i - 1].capitulos) && (pessoa('Jacó') === undefined || pessoa('Jacó') === gn(25, 49))
      && (pessoa('Jesus') === undefined || pessoa('Jesus') === mt),
    'retrospectiva v2: até 5 personagens, do mais presente para o menos, pelos capítulos da história de cada um (' + m2.pessoas.map((p) => p.nome + ' ' + p.capitulos).join(', ') + ')');
    const gTotal = gn(1, 50) + ex;
    checar(m2.autor && m2.autor.nome === (gTotal > mt ? 'Moisés' : 'Mateus') && m2.autor.capitulos === Math.max(gTotal, mt) && m2.livrosDoAno[0].livro === (gn(1, 50) >= mt ? 'Gênesis' : 'Mateus') && m2.livrosDoAno.length <= 5,
      'retrospectiva v2: o autor do ano pela tradição (' + (m2.autor && m2.autor.nome) + ') e os livros do ano por capítulos');
    const soSalmos = R.meuAno(2026, { ...CC.normalizarEstado({}), lidos: [], marcadoEm: {} }, '2026-12-18');
    checar(!soSalmos.autor && !soSalmos.pessoas.length && !soSalmos.generos.length && !R.cartoes(soSalmos, [], 2026, '').some((k) => ['generos', 'lugares', 'pessoas', 'autor', 'encerramento'].includes(k.id)),
      'retrospectiva v2: sem leitura, nenhum cartão da fase 4 nem a pergunta do fim');
    const t4 = R.cartoes(m2, [], 2026, ', até hoje').filter((k) => ['generos', 'livros-do-ano', 'lugares', 'pessoas', 'autor', 'encerramento'].includes(k.id))
      .map((k) => [k.rotulo, k.valor, k.legenda, k.pergunta || '', ...k.frases].join(' ')).join(' | ');
    checar(/Pela tradição: /.test(t4) && /autoria incerta ficam fora/.test(t4) && /onde se passa a maior parte de cada livro/.test(t4) && /Qual foi o livro que mais falou com você em 2026\?/.test(t4)
      && !/[—–!]|jornada|incrível|transforma|poderos|mergulh|épic|faltou|perdeu|deixou de|menos que|mais que/i.test(t4),
    'retrospectiva v2: os textos da fase 4, calmos e honestos sobre a conta (' + t4.slice(0, 160) + '...)');
  }
  // a imagem para story (fase 3): até 5 números, os dias com a Palavra na frente; o tempo em horas
  const rotulosStory = (x) => R.numerosDoStory(x).map(([, r]) => r).join(' | ');
  const semCinco = { ...m2, minutos: 150, livros: [], temporadas: [], maiorSequencia: 0 };
  checar(rotulosStory(m2) === 'dias com a Palavra | capítulos | dias seguidos, a maior sequência do ano | livro terminado | temporadas concluídas'
    && rotulosStory(semCinco) === 'dias com a Palavra | capítulos | dias do plano lidos | horas de leitura, estimadas | semanas completas' && R.numerosDoStory(semCinco)[3][0] === '3'
    && R.dadosMeus(m2).mapa === m2 && R.dadosMeus({ ...m2, diasComAPalavra: 6 }).mapa === null && !R.numerosDoStory(vazio).length,
  'retrospectiva v2: a imagem leva até 5 números, na ordem do ano, sem zeros, e o mapa só com 7 dias ou mais (' + rotulosStory(m2) + ')');
  checar(!/[—–!]|jornada|incrível|transforma|poderos|mergulh|épic|faltou|perdeu|deixou de|menos que|mais que/i.test(frases + ' ' + textoDe(m3)),
    'retrospectiva v2: os textos sem exagero, sem o que faltou e sem comparação');
  const linhas = R.linhasMinhas(m).concat(R.linhasDaCelula(ano)).map(([v, r]) => v + ' ' + r).join(' | ');
  checar(!/[—–!]|jornada|incrível|transforma|poderos|mergulh/i.test(linhas) && !/^0 /.test(linhas), 'retrospectiva: os textos dos números sem exagero e sem zeros (' + linhas.slice(0, 120) + '...)');
}

// --- R2.2b: o dia 0 (a primeira leitura curta, antes do dia 1 do plano) ---
{
  const base = (extra) => ({ ...CC.normalizarEstado({}), ...extra });
  const zero = base({ diaZero: '2026-03-10' });
  checar(CC.datasFeitas(zero).has('2026-03-10') && CC.diasComAPalavra(zero) === 1 && datasFeitasDoServidor(zero).has('2026-03-10'),
    'dia 0: conta como dia com a Palavra, no aparelho e no servidor (as mesmas datas da chama)');
  checar(CC.simularOfensiva(CC.datasFeitas(zero), '2026-03-10', []).atual === 1 && CC.simularOfensiva(CC.datasFeitas({ ...zero, marcadoEm: { 1: '2026-03-11' }, lidos: [1] }), '2026-03-11', []).atual === 2,
    'dia 0: acende a chama, e o dia 1 no dia seguinte a continua');
  checar(!zero.lidos.length && CC.diaDoPlano(zero) === 1 && !CC.bauLiberado(7, zero) && !RC.FONTES.dias.detectar(zero).length,
    'dia 0: não é dia do plano (nada em lidos, o plano começa no dia 1, nem baú nem carta)');
  checar(CC.fundir(base({ atualizadoEm: 2, diaZero: '2026-03-12' }), base({ atualizadoEm: 1, diaZero: '2026-03-10' })).diaZero === '2026-03-10'
    && CC.fundir(base({ atualizadoEm: 2 }), base({ atualizadoEm: 1, diaZero: '2026-03-10' })).diaZero === '2026-03-10',
  'dia 0: entre aparelhos vale a data mais antiga, e um aparelho sem ele não o apaga');
  checar(CC.normalizarEstado({ diaZero: 'ontem' }).diaZero === '' && CC.normalizarEstado({ diaZero: '2026-03-10' }).diaZero === '2026-03-10', 'dia 0: o estado guarda só uma data ISO');
  checar(CC.PROGRESSO_DA_TRILHA.includes('diaZero'), 'dia 0: fica no andamento da trilha (o Zerar o recomeça; a data vai para os dias com a Palavra)');
  checar(CC.fundir(base({ diaZero: '2026-03-10', atualizadoEm: 1 }), { ...base({}), atualizadoEm: 5, zeradoEm: 5, diasComPalavra: ['2026-03-10'] }).diaZero === ''
    && CC.diasComAPalavra(CC.fundir(base({ diaZero: '2026-03-10', atualizadoEm: 1 }), { ...base({}), atualizadoEm: 5, zeradoEm: 5, diasComPalavra: ['2026-03-10'] })) === 1,
  'dia 0: o Zerar o tira, e a data continua nos dias com a Palavra');
  // a peça: só para quem nunca leu nada
  const D0 = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'conhecer.json'), 'utf8')).dias[0];
  checar(!!D0 && D0.trechos.map((t) => t.livro + ' ' + t.cap).join() === 'Gênesis 1,Gênesis 2', 'dia 0: o trecho é o do dia 1 do Conhecer Jesus (Gênesis 1.1 a 2.3), reaproveitado');
}

// --- R2.4: a fila do aparelho (o que ainda não chegou ao servidor) ---
{
  const r1 = await CC.enviarAgora();
  CC.gravar('apelido', CC.ler('apelido', '') || '');
  const r2 = await CC.enviarAgora();
  checar(r2 === false, 'fila: com uma mudança que ainda não chegou e sem servidor, enviar agora diz que não guardou (r1: ' + r1 + ')');
  const entrar = readFileSync(join(AQUI, 'src', 'entrar.html'), 'utf8');
  checar(/localStorage\.setItem\('cc\.app\.estado', JSON\.stringify\(\{ dono: usuario, atualizadoEm: 0 \}\)\)/.test(entrar),
    'fila: entrar marca o aparelho como de quem entrou, para a primeira leitura sem servidor não ficar sem dono');
  const roteador = readFileSync(join(AQUI, 'src', 'app', '10-roteador.js'), 'utf8');
  checar(/addEventListener\('pagehide', \(\) => \{ CC\.enviarAgora\(true\); \}\)/.test(roteador) && /addEventListener\('online'/.test(roteador)
    && /const guardado = await CC\.enviarAgora\(\);\s*const certo = await CC\.confirmar\(guardado \?/.test(readFileSync(join(AQUI, 'src', 'app', '07b-conta.js'), 'utf8')),
  'fila: fechar o app e ir para o segundo plano mandam o que falta, a rede que volta sincroniza, e sair sem conseguir mandar pergunta antes');
}

// --- em dia: baús antigos, fontes, Zerar, Semeadores, álbum novo ---
{
  const estado = (extra) => ({ ...CC.normalizarEstado({}), dono: 'ana', ...extra });
  const e1 = estado({ bausAbertos: { 'dia:14': { em: '2026-03-14', ref: 'Gênesis 50.20' }, 'dia:7': { em: '2026-03-07', ref: 'Gênesis 12.3' } } });
  // baús abertos antes das cartas: nada é pago calado; cada um volta a ficar pronto e paga no toque
  {
  const base = (extra) => ({ ...CC.normalizarEstado({}), ...extra });
  // o baú do dia 7: o dia 7 lido e pelo menos 5 dos dias 1 a 7 lidos aqui no app
  const semana = (papel, faltam = []) => base({ lidos: [1, 2, 3, 4, 5, 6, 7].filter((n) => !faltam.includes(n)), origens: Object.fromEntries(papel.map((n) => [n, 'papel'])) });
  checar(CC.bauLiberado(7, semana([])) && CC.bauLiberado(7, semana([1, 2])), 'o baú abre com 5 ou mais dos 7 dias lidos no app');
  checar(!CC.bauLiberado(7, semana([1, 2, 3])) && CC.faltamParaOBau(7, semana([1, 2, 3])).join() === '1,2,3', 'com 3 dias de papel, o baú não abre e diz quais dias faltam');
  checar(!CC.bauLiberado(7, semana([], [7])) && CC.bauLiberado(14, base({ lidos: [8, 9, 10, 11, 12, 13, 14] })), 'o dia do baú precisa estar lido; cada baú vale a semana dele');
  checar(!CC.bauLiberado(7, semana([], [1, 2, 3])), 'adiantar não abre baú: a semana tem de estar lida');
  checar(CC.bauLiberado(7, base({ lidos: [1, 2, 3, 4, 5, 6, 7] })), 'os dias marcados antes da regra (sem origem) abrem o baú como antes');
  // a unidade e os 100 dias pagam carta só com o que foi lido no app
  const u1 = D.unidades[0];
  const todos = Array.from({ length: 100 }, (_, i) => i + 1);
  const fontesDe = (e) => [...RC.FONTES.unidade.detectar(e), ...RC.FONTES.dias.detectar(e)];
  checar(fontesDe(base({ lidos: todos })).includes('unidade:1') && fontesDe(base({ lidos: todos })).includes('dias:100'), 'a unidade e os 100 dias lidos no app pagam a carta de marco');
  const comPapel = base({ lidos: todos, origens: { [u1.de]: 'papel' } });
  checar(!fontesDe(comPapel).includes('unidade:1') && !fontesDe(comPapel).includes('dias:100') && CC.unidadeCompletaEm(1, comPapel), 'com um dia de papel, a unidade conta como concluída, mas não paga carta');
  }
  checar(!RC.emDia(e1, { dono: 'ana', em: 100 }).novos.length && !CC.bauAberto(7, e1) && !CC.bauAberto(14, e1) && !!e1.bausAbertos['dia:7'],
    'baú aberto antes das cartas não é pago calado: fica pronto para abrir de novo (bausAbertos não muda)');
  const r1 = RC.emDia(e1, { dono: 'ana', em: 100, bau: 7 });
  const e1b = { ...e1, cartas: r1.cartas };
  checar(r1.novos.map((x) => x.chave).join() === 'bau:dia:7' && r1.novos[0].raridade === 'prata' && r1.cartas.eventos['bau:dia:7'].visto === 100 && e1.bausAbertos['dia:7'].ref === 'Gênesis 12.3',
    'o toque no baú antigo paga a carta dele, só dele, já vista, e o versículo não muda');
  checar(CC.bauAberto(7, e1b) && !CC.bauAberto(14, e1b), 'com a carta vista, o baú fica aberto na Trilha; o outro continua pronto');
  const r1c = RC.emDia(e1b, { dono: 'ana', em: 200, bau: 7 });
  checar(!r1c.novos.length && !r1c.mudou && RC.copias(r1c.cartas).length === 1, 'abrir de novo o mesmo baú não paga outra vez');
  // a carta paga calada (versão de 22/10), sem ter sido vista: o baú volta a ficar pronto e o toque revela a mesma carta
  const calado = { 'bau:dia:14': { em: Date.parse('2026-10-22T15:00:00'), carta: 'mar-vermelho', raridade: 'bronze' } };
  const e1d = { ...e1b, cartas: { eventos: { ...r1.cartas.eventos, ...calado } } };
  checar(!CC.bauAberto(14, e1d), 'baú com a carta paga calada, sem revelação, fica pronto para abrir');
  const r1d = RC.emDia(e1d, { dono: 'ana', em: 300, bau: 14 });
  checar(!r1d.novos.length && r1d.mudou && r1d.cartas.eventos['bau:dia:14'].carta === 'mar-vermelho' && r1d.cartas.eventos['bau:dia:14'].visto === 300
    && RC.copias(r1d.cartas).length === 2 && CC.bauAberto(14, { ...e1d, cartas: r1d.cartas }), 'e o toque revela a mesma carta, sem sortear de novo nem pagar duas vezes');
  // de antes da marca: paga no mesmo dia em que o baú abriu (a tela do baú de 22/10) conta como vista
  const hojeE = { ...estado({ bausAbertos: { 'dia:21': { em: '2026-10-22' } } }), cartas: { eventos: { 'bau:dia:21': { em: Date.parse('2026-10-22T15:00:00'), carta: 'poco-jaco', raridade: 'linho' } } } };
  checar(CC.bauAberto(21, hojeE), 'evento de antes da marca, pago no dia em que o baú abriu, conta como visto');
  // dois aparelhos abrem o mesmo baú: um evento só, e a marca mais antiga
  const a1 = RC.emDia(e1, { dono: 'ana', em: 500, bau: 14 }).cartas;
  const a2 = RC.emDia(e1, { dono: 'ana', em: 600, bau: 14 }).cartas;
  const a12 = CC.fundirCartas(a1, a2);
  checar(RC.copias(a12).length === 1 && a12.eventos['bau:dia:14'].visto === 500 && JSON.stringify(a12) === JSON.stringify(CC.fundirCartas(a2, a1)),
    'dois aparelhos abrindo o mesmo baú: uma cópia só na fusão, com a marca mais antiga, nos dois sentidos');
  // a marca de vista: limpa, funde por união e vale a mais antiga
  const semMarca = { eventos: { 'bau:dia:7': { em: 10, carta: 'mana', raridade: 'linho' } } };
  const comMarca = { eventos: { 'bau:dia:7': { em: 10, carta: 'mana', raridade: 'linho', visto: 40 } } };
  const outraMarca = { eventos: { 'bau:dia:7': { em: 10, carta: 'mana', raridade: 'linho', visto: 30 } } };
  checar(CC.fundirCartas(semMarca, comMarca).eventos['bau:dia:7'].visto === 40 && CC.fundirCartas(comMarca, semMarca).eventos['bau:dia:7'].visto === 40
    && CC.fundirCartas(comMarca, outraMarca).eventos['bau:dia:7'].visto === 30 && CC.fundirCartas(outraMarca, comMarca).eventos['bau:dia:7'].visto === 30,
    'a marca de vista passa na fusão (de um lado só ou dos dois), e vale a mais antiga');
  checar(CC.limparCartas({ eventos: { 'bau:dia:7': { em: 1, carta: 'mana', raridade: 'linho', visto: 'x' }, 'bau:dia:8': { em: 1, carta: 'mana', raridade: 'linho', visto: 9 } } }).eventos['bau:dia:7'].visto === undefined
    && CC.limparCartas({ eventos: { 'bau:dia:8': { em: 1, carta: 'mana', raridade: 'linho', visto: 9 } } }).eventos['bau:dia:8'].visto === 9
    && CC.normalizarEstado({ cartas: comMarca }).cartas.eventos['bau:dia:7'].visto === 40, 'a marca inválida sai na limpeza; a boa passa pelo normalizar do servidor');
  // a fila das não vistas: só fora dos baús, da mais antiga para a mais nova; marcar tira da fila
  const fila = { eventos: { 'bau:dia:7': { em: 1, carta: 'mana', raridade: 'linho' }, 'dias:100': { em: 5, carta: 'mana', raridade: 'ouro' },
    'conhecer:14': { em: 3, carta: 'mana', raridade: 'linho' }, 'passos:todos': { em: 2, carta: 'mana', raridade: 'linho', visto: 2 }, 'convite:tier:2': { em: 1, pendente: 1 } } };
  checar(RC.naoVistas(fila).join() === 'conhecer:14,dias:100' && RC.naoVistas(RC.marcarVistas(fila, ['conhecer:14'], 9).cartas).join() === 'dias:100',
    'a fila das cartas não vistas: fora as dos baús e as pendentes, da mais antiga para a mais nova; marcar tira da fila');
  const z = estado({ zeradoEm: 5000, cartas: r1.cartas, bausAbertos: { 'dia:7': { em: '2026-04-07', ref: 'Gênesis 12.3' } } });
  checar(!CC.bauAberto(7, z), 'depois de zerar, o baú do dia 7 reaberto ainda não tem a carta da geração nova');
  const rz = RC.emDia(z, { dono: 'ana', em: 300, bau: 7 });
  checar(rz.novos.length === 1 && rz.novos[0].chave === 'bau:dia:7@5000' && RC.copias(rz.cartas).length === 2 && rz.cartas.eventos['bau:dia:7'].carta === r1.cartas.eventos['bau:dia:7'].carta,
    'depois de zerar (ou recomeçar a Trilha), reabrir o baú do dia 7 paga um sorteio novo, e as cópias de antes ficam como estavam');
  const lidos = Array.from({ length: 100 }, (_, i) => i + 1);
  const e2 = estado({ lidos, conhecidos: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, '2026-01-01'])), licoes: D.licoes.slice(),
    parabolasLidas: Object.fromEntries(Array.from({ length: 15 }, (_, i) => ['p' + i, '2026-01-01'])), pratica: { 1: { melhor: 10, total: 10 }, 2: { melhor: 8, total: 10 } }, maiorProposito: 9 });
  CC.DESAFIOS = [{ id: 'sem-redes-21' }, { id: 'gratidao-14' }];
  const situacao = CC.situacaoDesafio;
  CC.situacaoDesafio = (d) => ({ concluido: d.id === 'gratidao-14' });
  const r2 = RC.emDia(e2, { dono: 'ana', em: 400 });
  CC.situacaoDesafio = situacao;
  delete CC.DESAFIOS;
  const chaves = r2.novos.map((x) => x.chave).sort().join();
  checar(chaves === 'conhecer:14,desafio:gratidao-14,dias:100,parabolas:14,parabolas:7,passos:todos,pratica:1,proposito:7,unidade:1,unidade:2,unidade:3',
    'as fontes do estado pagam cada evento alcançado (' + chaves + ')');
  checar(r2.novos.every((x) => x.carta) && r2.novos.filter((x) => x.marco).length === 4 && r2.novos.filter((x) => x.marco).every((x) => ['prata', 'ouro', 'gloria'].includes(x.raridade)),
    'todas pagam carta; as quatro de marco (3 unidades e 100 dias), com Prata ou melhor');
  checar(!RC.emDia({ ...e2, zeradoEm: 9000, cartas: r2.cartas }, { dono: 'ana', em: 500 }).novos.length, 'depois de zerar, refazer as mesmas coisas não paga de novo');
  const quem = { cartasServidor: { chaves: ['convite:tier:1', 'convite:tier:2', 'convidado', 'celula:primeiro', 'discipulado:primeiro', 'convite:tier:9', 'outra:1'] } };
  const r3 = RC.emDia(estado({}), { dono: 'ana', em: 600, quem });
  checar(r3.novos.map((x) => x.chave).sort().join() === 'celula:primeiro,convidado,convite:tier:1,convite:tier:2,discipulado:primeiro', 'as fontes do servidor pagam o que /api/quem confirma, e só chave conhecida');
  const t3 = RC.tem(r3.cartas);
  checar(t3['semente-lancada'].linho === 1 && t3['andre-chama-pedro'].bronze === 1 && t3['da-familia'].linho === 1 && !t3['venha-e-veja'],
    'quem pula limiares de uma vez recebe a carta de cada um, com a raridade fixa (Linho, Bronze), e quem chegou por convite, a de Boas-vindas em Linho');
  checar(!RC.emDia({ ...estado({}), cartas: r3.cartas }, { dono: 'ana', quem }).novos.length, 'nada paga duas vezes');
  let s1 = RC.vazio();
  for (let n = 1; n <= 5; n++) s1 = RC.receber(s1, 'convite', 'convite:tier:' + n, { em: n }).cartas;
  const semTier = [];
  const comTier = [];
  let c0 = RC.vazio();
  let c1 = s1;
  for (let d = 1; d <= 30; d++) {
    const x = RC.receber(c0, 'bau', 'bau:dia:' + d, { dono: 'ana', em: 100 + d }); c0 = x.cartas; semTier.push(x.resultado.carta + x.resultado.raridade);
    const y = RC.receber(c1, 'bau', 'bau:dia:' + d, { dono: 'ana', em: 100 + d }); c1 = y.cartas; comTier.push(y.resultado.carta + y.resultado.raridade);
  }
  checar(JSON.stringify(semTier) === JSON.stringify(comTier) && RC.resumo(s1).cartas === 0 && RC.resumo(s1).especiais.find((a) => a.id === 'semeadores').tem === 5
    && RC.tem(s1)['campos-maduros'].gloria === 1, 'as 5 cartas de Semeadores (a de 100 amigos já em Glória) não mexem no sorteio, nas proteções nem na contagem dos álbuns');
  checar(RC.receber(s1, 'convite', 'convite:tier:6', {}).resultado === null && RC.receber(s1, 'convite', 'convite:tier:1', {}).resultado.repetido, 'não há limiar além do quinto (100 amigos), e o mesmo limiar não paga de novo');
  checar(RC.chaveDoBau(7, { zeradoEm: 0 }) === 'bau:dia:7' && RC.chaveDoBau(7, { zeradoEm: 12 }) === 'bau:dia:7@12' && CC.limparCartas({ eventos: { 'bau:dia:7@1761100000000': { em: 1, carta: 'mana', raridade: 'linho' } } }).eventos['bau:dia:7@1761100000000'],
    'a chave do baú leva a geração do Zerar, e a forma dela passa na conferência');
  // o catálogo cresce: um álbum lançado depois entra no sorteio no dia dele, com prioridade
  contexto.window.CARTAS_INDICE = ESQ_TODAS.slice(0, 4).concat({ id: 'profetas', nome: 'Profetas', lancadoEm: '2027-03-01', capa: 'p-1', c: Array.from({ length: 13 }, (_, i) => 'p-' + (i + 1)).join(' ') }, ESQ_TODAS.slice(4));
  const dia = (iso) => Date.parse(iso + 'T12:00:00Z');
  let cg = RC.vazio();
  for (let d = 1; d <= 20; d++) cg = RC.receber(cg, 'bau', 'bau:dia:' + d, { dono: 'ana', em: dia('2026-11-01') + d * 864e5, hoje: '2026-11-30' }).cartas;
  const antes = JSON.stringify(cg.eventos);
  const antesDoDia = RC.receber(cg, 'bau', 'bau:dia:21', { dono: 'ana', em: dia('2027-02-20'), hoje: '2027-02-20' }).resultado;
  const noDia = RC.receber(cg, 'bau', 'bau:dia:21', { dono: 'ana', em: dia('2027-03-02'), hoje: '2027-03-02' });
  checar(RC.carta(antesDoDia.carta).album !== 'profetas' && RC.carta(noDia.resultado.carta).album === 'profetas' && noDia.resultado.nova && noDia.resultado.total === 13
    && JSON.stringify(Object.fromEntries(Object.entries(noDia.cartas.eventos).filter(([k]) => k !== 'bau:dia:21'))) === antes && RC.albuns('2027-03-02').length === 5 && RC.albuns('2027-02-28').length === 4,
  'um álbum novo entra no sorteio no dia do lançamento: o baú seguinte dá uma carta nova dele, e as cópias de antes ficam como estavam');
  contexto.window.CARTAS_INDICE = ESQ_TODAS;
}

// --- a simulação (ferramentas/simular-cartas.mjs, a mesma regra, com o catálogo inteiro lançado) ---
{
  const regular = simular({ contas: 40, porAno: 75, marcos: 14, anos: 1.5 });
  checar(regular.primeiraPrata && regular.estaveis && regular.piorSemAlta <= 5 && regular.entreOuros.pior <= 20 && !regular.marcoBaixo && regular.gloriaNoComum < 1.6,
    'na simulação: primeiro sorteio Prata, resultado estável, nunca mais de 5 sem Prata ou melhor, Ouro até o 20º, marco sem Linho nem Bronze, Glória comum perto de 1% (' + regular.gloriaNoComum + '%)');
  checar(regular.mesesParaCompletar.mediana >= 9 && regular.mesesParaCompletar.mediana <= 14,
    'leitor regular (75 sorteios e 14 marcos por ano): os 4 álbuns em ' + regular.mesesParaCompletar.mediana + ' meses (mediana); ' + regular.repetidasAno1 + '% de cartas repetidas e '
    + regular.versaoRepetidaAno1 + '% de versões repetidas no 1º ano; ' + regular.gloriasPorAno[0] + ' Glórias no ano');
  const oito = simular({ contas: 15, porAno: 75, marcos: 14, anos: 4, albuns: 8 });
  checar(oito.cartas === 104 && oito.mesesParaCompletar.p90 < 48 && oito.piorSemAlta <= 5, 'com 8 álbuns (104 cartas) a coleção base também completa: ' + oito.mesesParaCompletar.mediana + ' meses (mediana)');
}

// =========================================================================
secao('contas, amizades e propósito');
// =========================================================================
const pasta = mkdtempSync(join(tmpdir(), 'cc-teste-contas-'));
const arquivoContas = join(pasta, 'contas.json');
writeFileSync(arquivoContas, JSON.stringify({ versao: 1, contas: {
  ana: { usuario: 'ana', nome: 'Ana', sal: 'x', senha: 'y', criadaEm: '2026-01-01', segue: ['bia', 'caio'] },
  bia: { usuario: 'bia', nome: 'Bia', sal: 'x', senha: 'y', criadaEm: '2026-01-01', segue: ['ana'] },
  caio: { usuario: 'caio', nome: 'Caio', sal: 'x', senha: 'y', criadaEm: '2026-01-01', segue: [] },
} }));
const contas = await new Contas(arquivoContas).carregar();
checar(existsSync(join(pasta, 'contas.v1.bak.json')), 'a migração guarda cópia do arquivo antigo');
checar(contas.relacao('ana', 'bia') === 'amigos', 'quem se seguia dos dois lados vira amizade');
checar(contas.relacao('ana', 'caio') === 'enviado' && contas.relacao('caio', 'ana') === 'recebido', 'quem seguia sozinho vira pedido pendente');
checar(contas.lista().every((c) => !c.segue && c.seloConvite && c.fuso), 'contas migradas ganham selo de convite e fuso');

checar(!nascimentoValido('2999-01-01') && nascimentoValido('2004-02-29') && !nascimentoValido('2003-02-29'), 'data de nascimento é validada de verdade');

// ---------- idade mínima (LGPD art. 14) e consentimento sobre dado de fé (LGPD art. 11) ----------
checar(somaAnos('2024-02-29', -1) === '2023-02-28', 'somaAnos joga 29 de fevereiro para 28 num ano sem esse dia');
checar(idadeMinimaOk('2000-01-01', '2012-01-01') && !idadeMinimaOk('2000-01-02', '2012-01-01'),
  'idadeMinimaOk compara direitinho o dia do aniversário');

const hojeTeste = hojeNoFuso(FUSO_PADRAO);
const nasc11anos = somaAnos(hojeTeste, -(IDADE_MINIMA - 1));
const nasc12anos = somaAnos(hojeTeste, -IDADE_MINIMA);

let erroIdade = '';
try {
  await contas.criar({ usuario: 'crianca', senha: '12345678', nome: 'Crianca', email: 'crianca@x.com', nascimento: nasc11anos, consentimento: true });
} catch (e) { erroIdade = e.message; }
checar(erroIdade === 'o Geração Eleita é para quem tem 12 anos ou mais', 'com 11 anos, o cadastro é recusado pela idade');
await contas.criar({ usuario: 'douze', senha: '12345678', nome: 'Doze', email: 'doze@x.com', nascimento: nasc12anos, consentimento: true });
checar(!!contas.achar('douze'), 'com exatamente 12 anos completados hoje, o cadastro passa');

let erroConsentimento = '';
try {
  await contas.criar({ usuario: 'semsim', senha: '12345678', nome: 'SemSim', email: 'semsim@x.com', nascimento: nasc12anos });
} catch (e) { erroConsentimento = e.message; }
checar(erroConsentimento === 'para criar a conta, é preciso concordar com o uso dos dados sobre a sua fé', 'sem marcar o consentimento, o cadastro é recusado');
const comSim = await contas.criar({ usuario: 'comsim', senha: '12345678', nome: 'ComSim', email: 'comsim@x.com', nascimento: nasc12anos, consentimento: true });
checar(contas.consentiu(comSim), 'com o consentimento marcado, a conta nasce com consentiu() verdadeiro');

const antiga = await contas.criar({ usuario: 'antiga', senha: '12345678' }, { exigirPerfil: false });
checar(!contas.consentiu(antiga), 'conta importada sem exigirPerfil nasce sem consentimento');
await contas.registrarConsentimento('antiga');
checar(contas.consentiu(contas.achar('antiga')), 'registrarConsentimento liga o consentimento numa conta antiga');

await contas.salvar();
const contasRecarregadas = await new Contas(arquivoContas).carregar();
checar(contasRecarregadas.consentiu(contasRecarregadas.achar('comsim')) && contasRecarregadas.consentiu(contasRecarregadas.achar('antiga')),
  'o consentimento sobrevive a salvar e recarregar do banco');

let erro = '';
try { await contas.criar({ usuario: 'dora', senha: '12345678', nome: 'Dora' }); } catch (e) { erro = e.message; }
checar(/e-mail/.test(erro), 'cadastro sem e-mail é recusado');
await contas.criar({ usuario: 'dora', senha: '12345678', nome: 'Dora', email: 'Dora@X.com', nascimento: '2001-02-03', consentimento: true });
checar(!!(await contas.conferir('dora@x.com', '12345678')), 'entra com o e-mail, sem diferenciar maiúsculas');
for (const u of ['ana', 'bia', 'caio']) await contas.completarPerfil(u, { email: u + '@x.com', nascimento: '2000-01-01' });

// ---------- data de nascimento travada e e-mail só com a senha ----------
{
  const tentar = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  checar(/não muda depois do cadastro.*suporte\|403/.test(await tentar(() => contas.completarPerfil('dora', { nascimento: '1990-05-05' }))),
    'depois do cadastro, a data de nascimento não muda (403, "fale com o suporte")');
  checar(await tentar(() => contas.completarPerfil('dora', { nascimento: '2001-02-03', email: 'dora@x.com' })) === ''
    && contas.achar('dora').nascimento === '2001-02-03', 'mandar a mesma data e o mesmo e-mail de novo é aceito sem senha');
  checar(/não muda depois do cadastro/.test(await tentar(() => contas.completarPerfil('dora', { nascimento: nasc12anos }, { senhaConferida: true }))),
    'nem com a senha conferida a data muda (trocar para menor de idade também é recusado)');
  checar(contas.achar('dora').nascimento === '2001-02-03', 'a data gravada continua a do cadastro');
  checar(contas.trocaEmail('dora', 'outra@x.com') && !contas.trocaEmail('dora', 'DORA@x.com') && !contas.trocaEmail('dora', ''),
    'trocaEmail só é verdadeiro quando o e-mail novo é outro');
  checar(/senha atual\|403/.test(await tentar(() => contas.completarPerfil('dora', { email: 'outra@x.com' }))),
    'trocar o e-mail sem a senha conferida é recusado');
  checar(contas.achar('dora').email === 'dora@x.com', 'o e-mail continua o antigo');
  await contas.completarPerfil('dora', { email: 'outra@x.com' }, { senhaConferida: true });
  checar(contas.achar('dora').email === 'outra@x.com' && contas.achar('dora').nascimento === '2001-02-03',
    'com a senha conferida, o e-mail troca e o nascimento fica');
  await contas.completarPerfil('dora', { email: 'dora@x.com' }, { senhaConferida: true });
  const semNasc = await contas.criar({ usuario: 'semnasc', senha: '12345678', email: 'semnasc@x.com' }, { exigirPerfil: false });
  checar(!semNasc.nascimento, 'conta antiga pode não ter nascimento');
  checar(/12 anos/.test(await tentar(() => contas.completarPerfil('semnasc', { nascimento: nasc11anos }))), 'completar com menos de 12 anos é recusado');
  await contas.completarPerfil('semnasc', { nascimento: '1999-09-09' });
  checar(contas.achar('semnasc').nascimento === '1999-09-09' && contas.achar('semnasc').email === 'semnasc@x.com',
    'quem não tinha a data completa uma vez, sem senha, e o e-mail que já tinha fica');
  checar(/não muda depois do cadastro/.test(await tentar(() => contas.completarPerfil('semnasc', { nascimento: '1998-08-08' }))),
    'completada uma vez, a data também trava');
  await contas.apagar('semnasc');
}

// ---------- teto do nome (20) e do nome de célula ou propósito (24) ----------
// O que se digita agora precisa caber; o que já estava salvo com mais continua valendo.
{
  const tentar = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  const vinte = 'A'.repeat(20);
  checar(/até 20 caracteres\|400/.test(await tentar(() => contas.criar({ usuario: 'longa', senha: '12345678', nome: vinte + 'x', email: 'longa@x.com', nascimento: '2000-01-01', consentimento: true }))) && !contas.achar('longa'),
    'criar conta com nome de 21 caracteres é recusado com o motivo (e nada é criado)');
  await contas.criar({ usuario: 'cabe', senha: '12345678', nome: 'A'.repeat(20), email: 'cabe@x.com', nascimento: '2000-01-01', consentimento: true });
  checar(contas.achar('cabe').nome === 'A'.repeat(20), 'com 20, cabe');
  const velha = await contas.criar({ usuario: 'velhalonga', senha: '12345678', nome: 'Nome Antigo Bem Comprido Mesmo' }, { exigirPerfil: false });
  checar(velha.nome === 'Nome Antigo Bem Comprido Mesmo', 'conta antiga importada guarda o nome inteiro, sem cortar');
  await contas.completarPerfil('velhalonga', { email: 'velhalonga@x.com', nascimento: '2000-01-01' });
  checar(contas.achar('velhalonga').nome === 'Nome Antigo Bem Comprido Mesmo' && contas.perfilCompleto(contas.achar('velhalonga')),
    'completar o cadastro sem mexer no nome deixa o nome antigo como está');
  checar(/até 20 caracteres\|400/.test(await tentar(() => contas.completarPerfil('velhalonga', { nome: 'Outro Nome Comprido Demais' }))), 'mas trocar por outro nome maior que 20 é recusado');
  await contas.completarPerfil('velhalonga', { nome: 'Nome Novo' });
  checar(contas.achar('velhalonga').nome === 'Nome Novo', 'e trocar por um que cabe funciona');
  checar(/célula pode ter até 24 caracteres\|400/.test(await tentar(() => contas.criarCelula('cabe', { titulo: 'C'.repeat(25) }, '2026-03-01'))), 'nome de célula com 25 é recusado com o motivo');
  const cel24 = await contas.criarCelula('cabe', { titulo: 'C'.repeat(24) }, '2026-03-01');
  checar(cel24.titulo === 'C'.repeat(24), 'com 24, cabe');
  await contas.apagar('cabe');
  await contas.apagar('velhalonga');
}
checar(contas.procurar('dora', 'an') === null && contas.procurar('dora', 'ana').usuario === 'ana', 'a busca só acha pelo @ exato');

await contas.bloquear('dora', 'caio');
checar(contas.procurar('caio', 'dora') === null && await contas.pedir('caio', 'dora', '2026-03-01') === 'enviado'
  && !contas.amizade('caio', 'dora'), 'bloqueio é silencioso e não cria nada');

const assinar = (t) => createHmac('sha256', 'teste').update(t).digest('base64url');
const convite = contas.gerarConvite('dora', assinar);
await contas.usarConvite('bia', convite.token, assinar, '2026-03-02');
checar(contas.relacao('bia', 'dora') === 'amigos', 'aceitar um convite cria o propósito');
await contas.usarConvite('ana', convite.token, assinar, '2026-03-02');
checar(contas.relacao('ana', 'dora') === 'amigos', 'o mesmo link de convite vale para mais de uma pessoa');
checar(contas.lerConvite(convite.token, assinar, Date.now() + 31 * 24 * 60 * 60 * 1000) === null, 'o convite vence em 30 dias');
checar(contas.dados.convitesAceites.length === 2 && contas.dados.convitesAceites.every((x) => x.de === 'dora' && !x.contaNova),
  'cada aceite fica anotado; quem já tinha conta não conta como pessoa trazida');
checar(contas.lerConvite(convite.token.slice(0, -3) + 'abc', assinar) === null, 'convite adulterado é recusado');

for (const u of ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']) {
  await contas.criar({ usuario: u, senha: '12345678', nome: u, email: u + '@x.com', nascimento: '2000-01-01', consentimento: true });
  await contas.pedir(u, 'ana', '2026-03-01');
  await contas.aceitar('ana', u, '2026-03-01');
}
checar(contas.ativasDe('ana') === 8, 'amigos sem limite: a Ana passa de 5 (' + contas.ativasDe('ana') + ')');

const conviteDaAna = contas.gerarConvite('ana', assinar);
await contas.criar({ usuario: 'novo1', senha: '12345678', nome: 'Novo', email: 'novo1@x.com', nascimento: '2000-01-01', consentimento: true });
await contas.usarConvite('novo1', conviteDaAna.token, assinar, '2026-03-03', Date.now(), { contaNova: true });
checar(contas.achar('novo1').convidadoPor === 'ana' && contas.semeadorDe('ana') === 0,
  'quem cria a conta pelo link fica anotado, mas só conta depois da primeira lição');
await contas.ativarConvidado('novo1');
checar(contas.semeadorDe('ana') === 1, 'feita a primeira lição, a pessoa conta para quem convidou');
await contas.apagar('novo1');
checar(contas.semeadorDe('ana') === 0, 'conta apagada deixa de contar');

// ---------- conhecer jesus: convite com modo ----------
const conviteConhecer = contas.gerarConvite('ana', assinar, Date.now(), { modo: 'conhecer' });
checar(contas.lerConvite(conviteConhecer.token, assinar).modo === 'conhecer' && contas.lerConvite(convite.token, assinar).modo === '',
  'lerConvite devolve o modo do convite; o convite comum não tem modo');
await contas.criar({ usuario: 'novo2', senha: '12345678', nome: 'Novo2', email: 'novo2@x.com', nascimento: '2000-01-01', consentimento: true });
await contas.usarConvite('novo2', conviteConhecer.token, assinar, '2026-03-04', Date.now(), { contaNova: true });
checar(contas.achar('novo2').caminho === 'conhecer' && contas.achar('novo2').acompanhadoPor === 'ana',
  'o convite "conhecer" põe a conta nova nos 14 dias e anota quem convidou');
checar(!contas.duplaPlano('novo2', 'ana'), 'quem entra pelo convite "conhecer" não ganha a dupla de leitura do plano');
checar(contas.relacao('novo2', 'ana') === 'amigos', 'mesmo sem dupla, a amizade nasce normal');
// ---------- cartas que só o servidor confirma (docs/cartas.md, seção 3) ----------
{
  checar(JSON.stringify(LIMIARES_SEMEADORES) === JSON.stringify(LIMIARES_CATALOGO), 'os limiares de Semeadores do servidor são os do catálogo (1, 5, 15, 40 e 100)');
  checar(!contas.cartasDoServidor('ana').chaves.length && !contas.cartasDoServidor('novo2').chaves.includes('convidado'), 'convite aceito sem a primeira lição não dá carta a ninguém');
  await contas.ativarConvidado('novo2');
  const ana = contas.cartasDoServidor('ana');
  checar(ana.amigos === 1 && JSON.stringify(ana.chaves) === '["convite:tier:1"]', 'a primeira pessoa que veio pelo convite e leu dá o primeiro limiar a quem convidou');
  checar(contas.cartasDoServidor('novo2').chaves.includes('convidado'), 'e quem chegou pelo convite ganha a de Boas-vindas');
  const limiares = (n) => { contas.semeadorDe = () => n; const r = contas.cartasDoServidor('ana').chaves.filter((k) => k.startsWith('convite:')).length; delete contas.semeadorDe; return r; };
  checar([0, 1, 4, 5, 14, 15, 39, 40, 99, 100, 101, 500].map(limiares).join() === '0,1,1,2,2,3,3,4,4,5,5,5', 'os limiares valem em 1, 5, 15, 40 e 100 amigos, e além de 100 nada mais');
  // célula e discipulado: a primeira presença e o primeiro encontro
  contas.dados.propositos['teste-cartas'] = { id: 'teste-cartas', membros: [], encontros: [{ data: '2026-03-01', presentes: ['bia'] }] };
  contas.dados.discipulados['teste-cartas'] = { id: 'teste-cartas', discipulador: 'ana', discipulo: 'bia', estado: 'ativo', encontros: ['2026-03-02'] };
  const bia = contas.cartasDoServidor('bia').chaves;
  checar(bia.includes('celula:primeiro') && bia.includes('discipulado:primeiro') && contas.cartasDoServidor('ana').chaves.includes('discipulado:primeiro') && !contas.cartasDoServidor('ana').chaves.includes('celula:primeiro'),
    'presença marcada num encontro de célula e encontro de discipulado registrado dão a carta a quem esteve; a falta não aparece em lugar nenhum');
  delete contas.dados.propositos['teste-cartas'];
  delete contas.dados.discipulados['teste-cartas'];
  // a conferência antes de gravar: chave inventada sai (e com ela a cópia); a confirmada e a já gravada ficam
  const junto = { cartas: { eventos: { 'convite:tier:1': { em: 1, carta: 'semente-lancada', raridade: 'linho' }, 'convite:tier:2': { em: 1, carta: 'andre-chama-pedro', raridade: 'bronze' },
    'celula:primeiro': { em: 1, carta: 'mana', raridade: 'linho' }, 'bau:dia:7': { em: 1, carta: 'perola', raridade: 'linho' }, 'discipulado:primeiro': { em: 1, pendente: 1 } } } };
  const atual = { cartas: { eventos: { 'celula:primeiro': { em: 1, carta: 'mana', raridade: 'linho' } } } };
  conferirCartasDoServidor(atual, junto, ['convite:tier:1']);
  checar(Object.keys(junto.cartas.eventos).sort().join() === 'bau:dia:7,celula:primeiro,convite:tier:1',
    'um limiar inventado sai do estado com a cópia; o confirmado, o já gravado e o baú ficam');
}
{
  const [carga, firma] = conviteConhecer.token.split('.');
  const dado = JSON.parse(Buffer.from(carga, 'base64url').toString('utf8'));
  const cargaAdulterada = Buffer.from(JSON.stringify({ ...dado, m: '' })).toString('base64url');
  checar(contas.lerConvite(cargaAdulterada + '.' + firma, assinar) === null, 'trocar o modo na carga do convite invalida a assinatura');
}

checar(await contas.tocar('bia', 'dora', { hoje: '2026-03-02', euLeu: true, eleLeu: false, versiculo: 'Hebreus 10.24' }) === 'enviado'
  && await contas.tocar('bia', 'dora', { hoje: '2026-03-02', euLeu: true, eleLeu: false, versiculo: 'Salmos 119.105' }) === 'ja', 'um toque por amigo por dia');
// R1.5: o versículo vai com o toque; o segundo do dia não troca nada
checar(contas.versoDoToque('bia', 'dora') === 'Hebreus 10.24', 'o toque guarda o versículo do primeiro do dia (o segundo não o troca)');
checar(await contas.tocar('bia', 'dora', { hoje: '2026-03-03', euLeu: true, eleLeu: false, versiculo: 'Salmos 119.105' }) === 'enviado' && contas.versoDoToque('bia', 'dora') === 'Salmos 119.105',
  'no dia seguinte, um toque novo com outro versículo');
await contas.silenciar('dora', 'bia', true);
checar(!contas.toquesRecebidos('dora', '2026-03-02').includes('bia'), 'silenciar esconde os toques');
await contas.apagar('bia');
checar(!Object.keys(contas.dados.amizades).some((k) => k.includes('bia')), 'apagar a conta leva as amizades junto');

// ---------- menor de 18 só lidera ou auxilia célula com aprovação da liderança ----------
{
  const tentar = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  checar(menorDeIdade(somaAnos(hojeTeste, -17), hojeTeste) && !menorDeIdade(somaAnos(hojeTeste, -18), hojeTeste) && !menorDeIdade('', hojeTeste),
    'menorDeIdade: 17 anos é menor; 18 completados hoje, não; sem data, não decide');
  await contas.criar({ usuario: 'adulto', senha: '12345678', nome: 'Adulto', email: 'adulto@x.com', nascimento: '1990-01-01', consentimento: true });
  await contas.criar({ usuario: 'teen', senha: '12345678', nome: 'Teen', email: 'teen@x.com', nascimento: somaAnos(hojeTeste, -15), consentimento: true });
  const deAdulto = await contas.criarCelula('adulto', { titulo: 'Adultos' }, hojeTeste);
  checar(!deAdulto.aprovacoes.length && podeConduzir(deAdulto, 'adulto') && contas.gerarLinkCelula('adulto', deAdulto.id, assinar).token,
    'quem tem 18 ou mais cria a célula normal: conduz e manda o link');
  const deTeen = await contas.criarCelula('teen', { titulo: 'Jovens' }, hojeTeste);
  checar(deTeen.aprovacoes.length === 1 && deTeen.aprovacoes[0].estado === 'pendente' && deTeen.aprovacoes[0].papel === 'lider',
    'menor de 18 cria a célula aguardando aprovação');
  checar(!podeConduzir(deTeen, 'teen') && aguardandoAprovacao(deTeen, 'teen') === 'lider', 'enquanto espera, o menor não conduz (sem painel com nomes)');
  checar(/aguardando aprovação da liderança\|403/.test(await tentar(() => contas.gerarLinkCelula('teen', deTeen.id, assinar))), 'célula aguardando não gera link');
  checar(/aguardando aprovação da liderança\|403/.test(await tentar(() => contas.registrarEncontro('teen', deTeen.id, { data: hojeTeste, presentes: [] }, hojeTeste))),
    'nem registra presença');
  checar(contas.liderancasPendentes(hojeTeste).some((x) => x.proposito === deTeen.id && x.usuario === 'teen' && x.idade === 15),
    'o pedido aparece para o administrador, com a idade');
  await contas.decidirLideranca('dono', { proposito: deTeen.id, usuario: 'teen', papel: 'lider', aprovar: true }, hojeTeste);
  const aprov = contas.proposito(deTeen.id).aprovacoes[0];
  checar(aprov.estado === 'aprovada' && aprov.decididoPor === 'dono' && /^\d{4}-\d{2}-\d{2}T/.test(aprov.decididoEm),
    'aprovar registra quem aprovou e quando');
  checar(podeConduzir(contas.proposito(deTeen.id), 'teen') && contas.gerarLinkCelula('teen', deTeen.id, assinar).token, 'aprovado, o menor conduz e manda o link');
  checar(/não está mais pendente\|404/.test(await tentar(() => contas.decidirLideranca('dono', { proposito: deTeen.id, usuario: 'teen', papel: 'lider', aprovar: false }))),
    'um pedido decidido não se decide de novo');
  // auxiliar menor
  await contas.criar({ usuario: 'teen2', senha: '12345678', nome: 'Teen2', email: 'teen2@x.com', nascimento: somaAnos(hojeTeste, -16), consentimento: true });
  await contas.entrarNaCelula('teen2', contas.gerarLinkCelula('adulto', deAdulto.id, assinar).token, assinar, hojeTeste);
  await contas.definirAuxiliar('adulto', deAdulto.id, 'teen2', true);
  checar(aguardandoAprovacao(contas.proposito(deAdulto.id), 'teen2') === 'auxiliar' && !podeConduzir(contas.proposito(deAdulto.id), 'teen2'),
    'menor marcado como auxiliar espera a aprovação');
  await contas.decidirLideranca('dono', { proposito: deAdulto.id, usuario: 'teen2', papel: 'auxiliar', aprovar: false }, hojeTeste);
  const m2 = contas.proposito(deAdulto.id).membros.find((m) => m.usuario === 'teen2');
  checar(m2.estado === 'ativo' && m2.papel === '' && !contas.proposito(deAdulto.id).encerradoEm, 'recusar o auxiliar só tira o papel; a célula segue');
  await contas.definirAuxiliar('adulto', deAdulto.id, 'teen2', true);
  await contas.decidirLideranca('dono', { proposito: deAdulto.id, usuario: 'teen2', papel: 'auxiliar', aprovar: true }, hojeTeste);
  checar(podeConduzir(contas.proposito(deAdulto.id), 'teen2'), 'marcado de novo e aprovado, o auxiliar menor conduz');
  // recusar o líder encerra
  const outra = await contas.criarCelula('teen2', { titulo: 'Outra' }, hojeTeste);
  await contas.decidirLideranca('dono', { proposito: outra.id, usuario: 'teen2', papel: 'lider', aprovar: false }, hojeTeste);
  checar(!!contas.proposito(outra.id).encerradoEm && contas.proposito(outra.id).aprovacoes[0].estado === 'recusada', 'recusar o líder encerra a célula');
  // sobrevive ao banco
  await contas.salvar();
  const rec = await new Contas(arquivoContas).carregar();
  checar(rec.proposito(deTeen.id).aprovacoes[0].decididoPor === 'dono' && podeConduzir(rec.proposito(deAdulto.id), 'teen2'),
    'as aprovações sobrevivem a salvar e recarregar do banco');
  // célula antiga de menor, sem registro: passa a esperar ao abrir o banco
  delete rec.proposito(deTeen.id).aprovacoes;
  rec.proposito(deTeen.id).aprovacoes = [];
  await rec.salvar();
  const rec2 = await new Contas(arquivoContas).carregar();
  checar(aguardandoAprovacao(rec2.proposito(deTeen.id), 'teen') === 'lider', 'célula de menor criada antes da regra passa a aguardar aprovação');
  for (const u of ['adulto', 'teen', 'teen2']) await contas.apagar(u);
}

const resumo = resumoDeAmigo({ usuario: 'x', nome: 'X', email: 'x@x.com', nascimento: '2000-01-01' },
  { marcadoEm: { 1: '2026-03-02' }, oia: { 1: { oracao: 'segredo' } }, lidos: [1] }, '2026-03-02');
checar(resumo.leuHoje && !/segredo|x@x\.com|2000-01-01|xp/.test(JSON.stringify(resumo)), 'o que um amigo vê não leva escritos, e-mail, nascimento nem XP');

const p = (lista, protegidos = []) => ({ feitas: new Set(lista), protegidos: new Set(protegidos) });
checar(diasDeProposito(p(dias('2026-03-01', 5)), p(dias('2026-03-01', 5)), '2026-03-01', '2026-03-05') === 5, 'cinco dias juntos contam cinco');
checar(diasDeProposito(p(dias('2026-03-01', 5)), p(dias('2026-03-01', 4)), '2026-03-01', '2026-03-05') === 4, 'hoje só conta quando os dois leram');
checar(diasDeProposito(p(dias('2026-03-01', 5)), p(['2026-03-01', '2026-03-02', '2026-03-04', '2026-03-05'], ['2026-03-03']),
  '2026-03-01', '2026-03-05') === 4, 'escudo de um dos dois congela a contagem sem quebrar');
checar(diasDeProposito(p(dias('2026-03-01', 5)), p(['2026-03-01', '2026-03-02', '2026-03-04', '2026-03-05']),
  '2026-03-01', '2026-03-05') === 2, 'um dia sem os dois recomeça a contagem');
checar(diasDeProposito(p(dias('2026-03-01', 5)), p(dias('2026-03-01', 5)), '2026-03-04', '2026-03-05') === 2, 'o propósito conta só desde o aceite');
// No Windows, arquivo aberto não se apaga: o banco da pasta temporária fecha antes.
fecharBanco(arquivoDoBanco(pasta));
rmSync(pasta, { recursive: true, force: true });

// =========================================================================
secao('estudos da célula no servidor (estudos.mjs e Contas.salvarEstudo)');
// =========================================================================
// O que o líder salva passa pelo mesmo leitor de marcas do aparelho (ctxEstudo é o contexto que o
// servidor monta) e vai para celula_estudos; a célula guarda só o ponteiro. Só o líder prepara.
// docs/a-mesa-fase1.md, seções 1, 5.3 e 6.2.
{
  const C = ctxEstudo.window.CC;
  const erroDe = (f) => { try { f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  const tentar = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  // como o servidor (servidor.mjs, versiculosDa): só a contagem de versículos de cada capítulo
  const contagens = Object.fromEntries(TRADUCOES.map((s) => {
    const b = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', s + '.json'), 'utf8'));
    return [s, Object.fromEntries(Object.entries(b.livros).map(([l, caps]) => [l, caps.map((v) => (v || []).length)]))];
  }));
  const opcoes = (extra = {}) => ({
    regras: C, livros: [...LIVROS], capitulos: capitulosDoPlano,
    versiculos: (t) => (livro, cap) => ((contagens[t] || {})[livro] || [])[cap - 1] || 0, ...extra,
  });
  const linhasDono = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo.txt'), 'utf8').replace(/\s+$/, '').split('\n');
  linhasDono[linhasDono.length - 1] = 'Para guardar: ' + linhasDono[linhasDono.length - 1];
  const dono = linhasDono.join('\n');
  const esperado = JSON.parse(readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo-leitura.json'), 'utf8'));

  // --- os tetos e as mensagens (estudos.mjs) ---
  checar(ESTUDO_MAX === 10000, 'o teto do estudo passa de 3.000 para 10.000 caracteres');
  checar(JSON.stringify(TRADUCOES) === JSON.stringify(listaBiblias.map((b) => b.sigla)), 'as traduções do estudo são as siglas de window.BIBLIAS (' + TRADUCOES.join(', ') + ')');
  checar(JSON.stringify(limparPerguntas([' O que   marcou? ', 'O que marcou?', '', null])) === JSON.stringify(['O que marcou?']) && limparPerguntas(undefined).length === 0,
    'as perguntas saem numa linha só, sem repetir e sem vazias');
  checar(erroDe(() => limparPerguntas(['1', '2', '3', '4', '5', '6', '7'])) === MSG_ESTUDO.perguntas + '|400'
    && erroDe(() => limparPerguntas(['x'.repeat(301)])) === MSG_ESTUDO.pergunta + '|400' && erroDe(() => limparPerguntas('uma')) === MSG_ESTUDO.perguntas + '|400',
    'sete perguntas, uma de 301 caracteres ou uma lista que não é lista são recusadas');
  {
    const leitura = (blocos, extra = {}) => ({ titulo: 'Título', fonte: 'Título\nTexto', blocos, perguntas: [], ...extra });
    const val = (r) => erroDe(() => validarLeitura(r, { lerRef: C.lerRef, livros: [...LIVROS], capitulos: capitulosDoPlano }));
    const texto = { t: 'texto', texto: 'Um parágrafo.' };
    checar(val(leitura([texto], { fonte: 'x'.repeat(10001) })) === MSG_ESTUDO.tamanho + '|400', 'mais de 10.000 caracteres na fonte limpa: "' + MSG_ESTUDO.tamanho + '"');
    checar(val(leitura([texto], { titulo: '' })) === MSG_ESTUDO.titulo + '|400' && val(leitura([texto], { titulo: 'x'.repeat(121) })) === MSG_ESTUDO.titulo + '|400',
      'sem título, ou com mais de 120 caracteres: "' + MSG_ESTUDO.titulo + '"');
    checar(val(leitura([])) === MSG_ESTUDO.vazio + '|400' && val(leitura([texto], { fonte: '  ' })) === MSG_ESTUDO.vazio + '|400', 'estudo sem partes: "' + MSG_ESTUDO.vazio + '"');
    checar(val(leitura(Array.from({ length: 81 }, () => texto))) === MSG_ESTUDO.partes + '|400', 'mais de 80 partes: "' + MSG_ESTUDO.partes + '"');
    checar(val(leitura([{ t: 'texto', texto: 'x'.repeat(1501) }])) === MSG_ESTUDO.parte + '|400', 'uma parte de texto com mais de 1.500 caracteres é recusada');
    checar(val(leitura(Array.from({ length: 16 }, (_, i) => ({ t: 'versiculo', ref: 'Salmos ' + (i + 1) + '.1' })))) === MSG_ESTUDO.cartoes + '|400', 'mais de 15 versículos: "' + MSG_ESTUDO.cartoes + '"');
    checar(val(leitura([{ t: 'seta', itens: Array.from({ length: 13 }, () => ['Fé', 'confiança.']) }])) === MSG_ESTUDO.lista + '|400', 'lista com seta de 13 linhas é recusada');
    checar(val(leitura([{ t: 'seta', itens: [['Fé', ''], ['**', 'x']] }])) === MSG_ESTUDO.seta + '|400', 'lista com seta sem um dos lados é recusada');
    checar(val(leitura([texto], { avisos: [{ tipo: 'sem-versiculo', bloco: 0, ref: 'Efésios 7.1' }] })) === 'não achamos Efésios 7.1 na Bíblia do app. Confira a referência|400',
      'a referência de um capítulo que não existe, que o leitor deixou como texto com o aviso, é recusada');
    checar(/^não achamos Efésios 99\.1 na Bíblia do app/.test(val(leitura([{ t: 'versiculo', ref: 'Efésios 99.1' }]))) && /^não achamos/.test(val(leitura([{ t: 'versiculo', ref: 'Livro 1.1' }]))),
      'um cartão que não existe na Bíblia do app é recusado');
    const limpa = validarLeitura(leitura([{ t: 'versiculo', ref: 'Efésios 6.12', l: [3, 3] }, { t: 'seta', itens: [['Fé', 'confiança.']], l: [4, 4], linhas: 1 }]), { lerRef: C.lerRef, livros: [...LIVROS], capitulos: capitulosDoPlano });
    checar(JSON.stringify(limpa.blocos) === JSON.stringify([{ t: 'versiculo', ref: 'Efésios 6.12' }, { t: 'seta', itens: [['Fé', 'confiança.']], destaque: false }])
      && JSON.stringify(limpa.refs) === JSON.stringify(['Efésios 6.12']), 'o que se grava leva só as chaves de cada parte (sem a linha .l da fonte)');
  }

  // --- Fase 2: as regras puras (docs/a-mesa-fase2.md, seção 2) ---
  {
    // 1. o combinado: uma linha só, até 200 caracteres; sem o campo, null
    checar(COMBINADO_MAX === 200 && limparCombinado('  Orar   todo dia\npor alguém. ') === 'Orar todo dia por alguém.', 'o combinado sai numa linha só, com os espaços juntos');
    checar(limparCombinado('x'.repeat(200)).length === 200 && erroDe(() => limparCombinado('x'.repeat(201))) === MSG_ESTUDO.combinado + '|400'
      && MSG_ESTUDO.combinado === 'o combinado tem no máximo 200 caracteres', 'o combinado de 200 caracteres passa, e o de 201 dá 400: "' + MSG_ESTUDO.combinado + '"');
    checar(limparCombinado(undefined) === null && limparCombinado(null) === null && limparCombinado('') === '' && limparCombinado('   ') === '',
      'sem o campo, null (quem chama mantém o que estava); vazio é vazio');

    // 3. estudoUsado com a ligação ao encontro
    const usadoE = (x) => estudoUsado({ id: 'e2', criadoEm: '2026-10-18T12:00:00.000Z', nasceu: '2026-10-18', hoje: '2026-10-20', encontro: -1, encontros: [], ...x });
    const reg = (data, em, estudo, semEncontro = false) => ({ encontros: [{ data, em, estudo, semEncontro }] });
    checar(usadoE(reg('2026-10-18', '2026-10-18T08:00:00.000Z', 'e2')) && usadoE(reg('2026-10-11', '2026-10-11T08:00:00.000Z', 'e2')),
      'um encontro ligado ao estudo marca usado, sem olhar a hora do registro');
    checar(!usadoE(reg('2026-10-19', '2026-10-19T23:00:00.000Z', 'e1')) && !usadoE(reg('2026-10-19', '2026-10-19T23:00:00.000Z', '-'))
      && !usadoE(reg('2026-10-19', '2026-10-19T23:00:00.000Z', 'e2', true)),
    'um encontro ligado a outro estudo, ou a um de fora do app, não conta, mesmo registrado depois (nem o "não houve encontro")');
    checar(usadoE(reg('2026-10-19', '2026-10-19T23:00:00.000Z', '')) && !usadoE(reg('2026-10-18', '2026-10-18T08:00:00.000Z', ''))
      && usadoE({ encontro: 1 }) && !usadoE({ encontro: 0, hoje: '2026-10-18' }),
    'sem estudo ligado (os registros de antes da v20), vale a regra da Fase 1, e a do dia da semana continua');

    // 4. o estudo que valia num dia, no fuso do líder
    const diaSP = (iso) => hojeNoFuso('America/Sao_Paulo', new Date(iso));
    const diaLX = (iso) => hojeNoFuso('Europe/Lisbon', new Date(iso));
    // A nasceu em 01/10 e foi o atual até 08/10 às 23h de Brasília; B, daí até 15/10 às 10h; C é o atual
    const A = { id: 'A', criadoEm: '2026-10-01T15:00:00.000Z', atualAte: '2026-10-09T02:00:00.000Z' };
    const B = { id: 'B', criadoEm: '2026-10-09T02:00:00.000Z', atualAte: '2026-10-15T13:00:00.000Z' };
    const Cc = { id: 'C', criadoEm: '2026-10-15T13:00:00.000Z', atualAte: '' };
    const doDia = (data, diaDe = diaSP) => estudoDoDia([Cc, A, B], data, diaDe);
    checar(doDia('2026-10-07') === 'A' && doDia('2026-10-08') === 'B' && doDia('2026-10-15') === 'C' && doDia('2026-10-18') === 'C',
      'o estudo do dia: 07/10 dá A, 08/10 dá B (preparado no dia do encontro) e 15/10 dá C');
    checar(doDia('2026-09-30') === '' && doDia('ontem') === '' && estudoDoDia([], '2026-10-08', diaSP) === '', 'antes do primeiro estudo, ou sem estudo, não há estudo do dia');
    checar(doDia('2026-10-08', diaLX) === 'A', 'o fuso entra pelo dia de cada instante: em Lisboa, B nasceu em 09/10, e o 08/10 ainda é de A');
    checar(estudoDoDia([{ id: 'T', criadoEm: '2026-10-01T15:00:00.000Z', atualAte: '2026-10-05T15:00:00.000Z' }], '2026-10-06', diaSP) === '',
      'o estudo tirado sem outro no lugar deixa de valer no dia em que saiu');

    // 6. o combinado de antes
    const ant = { id: 'a', combinado: 'Ligar para alguém que faltou.', criadoEm: '2026-10-05T12:00:00.000Z', atualAte: '2026-10-17T12:00:00.000Z' };
    const comb = (extra = {}, encontros = []) => combinadoDoAnterior({ anterior: { ...ant, ...extra }, encontros, hoje: '2026-10-18', diaDe: diaSP });
    const ligadoEm = (data, estudo = 'a', semEncontro = false) => [{ data, estudo, semEncontro, presentes: [], visitantes: 0 }];
    checar(JANELA_COMBINADO === 10 && JSON.stringify(comb({}, ligadoEm('2026-10-11'))) === JSON.stringify({ texto: 'Ligar para alguém que faltou.', data: '2026-10-11', estudo: 'a' }),
      'com o encontro ligado há 7 dias, o combinado de antes aparece, com a data do encontro');
    checar(comb({}, ligadoEm('2026-10-07')) === null && comb({ combinado: '' }, ligadoEm('2026-10-11')) === null && comb({}, ligadoEm('2026-10-19')) === null
      && combinadoDoAnterior({ anterior: null, hoje: '2026-10-18', diaDe: diaSP }) === null,
    'há 11 dias, sem combinado, com a data depois de hoje ou sem anterior: nada');
    // sem encontro ligado: o registro de antes da v20 (estudo '') feito depois que ele nasceu, ou o
    // dia da semana do encontro (quinta, 4) que passou enquanto ele era o atual
    const semLigar = (data, em) => [{ data, em, estudo: '', semEncontro: false, presentes: [], visitantes: 0 }];
    const combQ = (extra = {}, encontros = []) => combinadoDoAnterior({ anterior: { ...ant, ...extra }, encontros, encontro: 4, hoje: '2026-10-18', diaDe: diaSP });
    checar(JSON.stringify(combQ({ atualAte: '2026-10-15T12:00:00.000Z' })) === JSON.stringify({ texto: 'Ligar para alguém que faltou.', data: '2026-10-15', estudo: 'a' })
      && JSON.stringify(comb({ atualAte: '2026-10-15T12:00:00.000Z' }, semLigar('2026-10-08', '2026-10-08T23:00:00.000Z'))) === JSON.stringify({ texto: 'Ligar para alguém que faltou.', data: '2026-10-15', estudo: 'a' })
      && combQ({ atualAte: '2026-10-05T12:00:00.000Z' }) === null,
    'sem encontro ligado, vale o dia em que ele deixou de ser o atual, quando ele conta como usado (3 dias atrás aparece; 13, não)');
    checar(comb({ atualAte: '2026-10-15T12:00:00.000Z' }) === null && combQ({ criadoEm: '2026-10-16T12:00:00.000Z', atualAte: '2026-10-17T12:00:00.000Z' }) === null,
      'o combinado de um estudo que nunca foi usado (sem encontro e sem passar o dia da semana) não abre a acolhida');
    checar(combQ({ atualAte: '2026-10-15T12:00:00.000Z' }, ligadoEm('2026-10-08', '-')) === null && combQ({ atualAte: '2026-10-15T12:00:00.000Z' }, ligadoEm('2026-10-08', 'outro')) === null,
      'a semana feita com um estudo de fora do app ou com outro estudo também não: a célula não combinou aquilo');

    // 7. a data na lista
    const e7 = { id: 'e7', criadoEm: '2026-10-05T12:00:00.000Z' };
    checar(JSON.stringify(dataNoHistorico(e7, [...ligadoEm('2026-10-08', 'e7'), ...ligadoEm('2026-10-15', 'e7'), ...ligadoEm('2026-10-16', 'e7', true), ...ligadoEm('2026-10-17', 'outro')], diaSP))
      === JSON.stringify({ data: '2026-10-15', dataDe: 'encontro' }), 'com dois encontros ligados, a data é a do mais novo; o "não houve encontro" e o de outro estudo não contam');
    checar(JSON.stringify(dataNoHistorico(e7, [], diaSP)) === JSON.stringify({ data: '2026-10-05', dataDe: 'preparo' }), 'sem encontro ligado, a data em que foi preparado ("Preparado em")');
    checar(JSON.stringify(encontrosDoEstudo(e7, [{ data: '2026-10-08', estudo: 'e7', presentes: ['ana', 'bia'], visitantes: 3 }, { data: '2026-10-15', estudo: 'e7', presentes: ['ana'], visitantes: 0 },
      { data: '2026-10-16', estudo: 'e7', semEncontro: true, presentes: [], visitantes: 0 }])) === JSON.stringify([{ data: '2026-10-15', pessoas: 1 }, { data: '2026-10-08', pessoas: 5 }]),
    'os encontros do estudo, do mais novo para o mais velho, contam quem tem conta e quem não tem');

    // 5. quem lê qual estudo: a tabela inteira
    const P = { id: 'P', estudoId: 'E3', mae: '' };
    const F = { id: 'F', estudoId: 'EF', mae: 'P', multiplicadaEm: '2026-10-10' };
    const E1 = { id: 'E1', proposito: 'P', criadoEm: '2026-10-01T12:00:00.000Z' };
    const E2 = { id: 'E2', proposito: 'P', criadoEm: '2026-10-11T01:00:00.000Z' }; // 10/10 às 22h em Brasília: antes do fim do dia da multiplicação
    const E3 = { id: 'E3', proposito: 'P', criadoEm: '2026-10-12T12:00:00.000Z' }; // a mãe preparou depois da multiplicação
    const EF = { id: 'EF', proposito: 'F', criadoEm: '2026-10-12T12:00:00.000Z' };
    const EX = { id: 'EX', proposito: 'Q', criadoEm: '2026-10-01T12:00:00.000Z' };
    const papeis = {
      lider: { ativo: true, papel: '', conduz: true, lidera: true }, auxiliar: { ativo: true, papel: 'auxiliar', conduz: true },
      membro: { ativo: true, papel: '' }, visitante: { ativo: true, papel: 'visitante' },
      saiu: { ativo: false }, convidado: { ativo: false }, admin: { ativo: false },
    };
    const ac = (e, p, quem) => { const r = acessoAoEstudo(e, p, { ...quem, corte: p.multiplicadaEm || '', diaDe: diaSP }); return [r.ler ? 'ler' : r.codigo, r.presenca ? 'presenca' : '', r.usarComoBase ? 'base' : '', r.daMae ? 'mae' : '', r.atual ? 'atual' : ''].filter(Boolean).join(' '); };
    const tabela = {
      lider: ['ler presenca atual', 'ler presenca base', 404], auxiliar: ['ler presenca atual', 'ler presenca', 404], membro: ['ler atual', 'ler', 404],
      visitante: ['ler atual', 403, 404], saiu: [404, 404, 404], convidado: [404, 404, 404], admin: [404, 404, 404],
    };
    for (const [quem, [atual, anterior, outra]] of Object.entries(tabela)) {
      checar(ac(E3, P, papeis[quem]) === String(atual) && ac(E1, P, papeis[quem]) === String(anterior) && ac(EX, P, papeis[quem]) === String(outra),
        'na célula: ' + quem + ' lê o atual (' + atual + '), o anterior (' + anterior + ') e o de outra célula (' + outra + ')');
    }
    const daFilha = { lider: papeis.lider, membro: papeis.membro, visitante: papeis.visitante, saiu: papeis.saiu };
    const tabelaFilha = { lider: ['ler presenca atual', 'ler mae', 'ler mae', 404], membro: ['ler atual', 'ler mae', 'ler mae', 404], visitante: ['ler atual', 403, 403, 404], saiu: [404, 404, 404, 404] };
    for (const [quem, [atual, e1, e2, e3]] of Object.entries(tabelaFilha)) {
      checar(ac(EF, F, daFilha[quem]) === String(atual) && ac(E1, F, daFilha[quem]) === String(e1) && ac(E2, F, daFilha[quem]) === String(e2) && ac(E3, F, daFilha[quem]) === String(e3)
        && ac(EX, F, daFilha[quem]) === '404',
      'na filha: ' + quem + ' lê o atual dela (' + atual + '), os da mãe até a multiplicação (' + e1 + ') e não os de depois (' + e3 + ')');
    }
    checar(ac(E1, F, papeis.lider) === 'ler mae' && ac(E2, F, papeis.lider) === 'ler mae', 'o líder da filha nunca tem "Usar como base" nem a presença num estudo da mãe');
    checar(acessoAoEstudo(E2, F, { ...papeis.membro, corte: '2026-10-10', diaDe: (iso) => iso.slice(0, 10) }).codigo === 404, 'o corte é o dia no fuso do líder: em UTC, E2 já seria do dia 11');
    checar(acessoAoEstudo(E1, { id: 'G', mae: 'F', multiplicadaEm: '2026-10-20' }, { ...papeis.membro, corte: '2026-10-20', diaDe: diaSP }).codigo === 404,
      'um nível só: a neta não lê os estudos da avó');
    // o corte pelo instante (v21) e pela última mudança
    const corteEm = '2026-10-10T20:00:00.000Z'; // 10/10 às 17h em Brasília
    const pelaFilha = (e, extra = {}) => acessoAoEstudo(e, F, { ...papeis.membro, corte: '2026-10-10', corteEm, diaDe: diaSP, ...extra }).ler;
    checar(pelaFilha(E1) && !pelaFilha(E2) && !pelaFilha({ ...E1, editadoEm: '2026-10-10T21:00:00.000Z' }) && pelaFilha({ ...E1, editadoEm: '2026-10-10T19:00:00.000Z' }),
      'com o instante da multiplicação, a filha não lê o que a mãe preparou depois no mesmo dia (E2) nem o estudo mudado depois dele');
    checar(!pelaFilha({ ...E1, editadoEm: '2026-10-11T12:00:00.000Z' }, { corteEm: '' }) && pelaFilha({ ...E1, editadoEm: '2026-10-10T12:00:00.000Z' }, { corteEm: '' })
      && daMaeAteOCorte(E1, { corte: '2026-10-10', diaDe: diaSP }) && !daMaeAteOCorte(E1, { corte: '', diaDe: diaSP }),
    'sem o instante (a filha de antes da v21), vale o dia, para o nascimento e para a última mudança');
    checar(JSON.stringify(encontrosAteOCorte([{ data: '2026-10-08' }, { data: '2026-10-10', em: '2026-10-10T19:00:00.000Z' }, { data: '2026-10-10', em: '2026-10-10T22:00:00.000Z' }, { data: '2026-10-11' }],
      { corte: '2026-10-10', corteEm }).map((x) => x.em || x.data)) === JSON.stringify(['2026-10-08', '2026-10-10T19:00:00.000Z']),
    'os encontros da mãe que a filha vê: até a multiplicação, os do mesmo dia só se registrados antes dela');
    // o estudo guardado antes do histórico: só para quem o via enquanto era o atual
    const velho = { ...E1, antesDoHistorico: true, atualAte: '2026-10-05T12:00:00.000Z' };
    const comEntrada = (entrouEm, saiuEm = '') => ({ ...papeis.membro, diaDe: diaSP, noDono: { entrouEm, saiuEm } });
    checar(acessoAoEstudo(velho, P, comEntrada('2026-10-01')).ler && acessoAoEstudo(velho, P, comEntrada('2026-10-05')).ler
      && acessoAoEstudo(velho, P, comEntrada('2026-10-06')).codigo === 404 && acessoAoEstudo(velho, P, { ...papeis.membro, diaDe: diaSP }).codigo === 404,
    'o estudo guardado antes do histórico fica para quem estava na célula enquanto ele era o atual; quem entrou depois recebe 404');
    checar(acessoAoEstudo({ ...velho, id: 'E3', atualAte: '' }, P, comEntrada('2026-10-15')).ler && acessoAoEstudo({ ...E1, atualAte: '2026-10-05T12:00:00.000Z' }, P, comEntrada('2026-10-15')).ler,
      'como estudo atual, todos leem; e o estudo gravado com o histórico já de pé vale para quem entrou depois');
    checar(acessoAoEstudo(velho, F, { ...comEntrada('2026-10-01', '2026-10-10'), corte: '2026-10-10' }).ler
      && acessoAoEstudo(velho, F, { ...comEntrada('2026-10-07', '2026-10-10'), corte: '2026-10-10' }).codigo === 404
      && acessoAoEstudo(velho, F, { ...papeis.membro, corte: '2026-10-10', diaDe: diaSP }).codigo === 404,
    'na filha, o da mãe guardado antes do histórico fica para quem estava na mãe enquanto ele era o atual');

    // quem não veio
    const membros = [
      { usuario: 'lider', estado: 'ativo', papel: '', entrouEm: '2026-10-01' }, { usuario: 'aux', estado: 'ativo', papel: 'auxiliar', entrouEm: '2026-10-01' },
      { usuario: 'ana', estado: 'ativo', papel: '', entrouEm: '2026-10-01' }, { usuario: 'bia', estado: 'ativo', papel: '', entrouEm: '2026-10-01' },
      { usuario: 'vera', estado: 'ativo', papel: 'visitante', entrouEm: '2026-10-01' }, { usuario: 'caio', estado: 'ativo', papel: '', entrouEm: '2026-10-16' },
      { usuario: 'duda', estado: 'saiu', papel: '', entrouEm: '2026-10-01' }, { usuario: 'eva', estado: 'convidado', papel: '', entrouEm: '' },
    ];
    checar(JSON.stringify(quemFaltou({ membros, presentes: ['ana'], registradoPor: 'aux', quemConduz: ['lider', 'aux'], data: '2026-10-15' })) === '["bia"]',
      'quem não veio: sem visitante, sem quem conduz, sem quem registrou, sem quem entrou depois, sem os presentes e sem quem saiu ou só foi convidado');
    checar(JSON.stringify(quemFaltou({ membros, presentes: [], registradoPor: 'lider', data: '2026-10-16' })) === '["aux","ana","bia"]',
      'quem entrou no próprio dia do encontro (o Caio, em 16/10) não faltou: a mesma regra de "Precisam de atenção"');
    checar(quemFaltou({ membros, presentes: [], registradoPor: 'aux', data: '2026-10-15', semEncontro: true }).length === 0, '"não houve encontro" não tem falta de ninguém');

    // a linha da lista e a folha de registro
    const item = itemDoHistorico({ id: 'e1', tipo: 'blocos', titulo: 'Batalha espiritual', refs: ['Efésios 6.12'], criadoPor: 'lider', criadoEm: '2026-10-05T12:00:00.000Z', fonte: 'x', blocos: [{ t: 'texto' }], perguntas: ['?'], combinado: 'c' },
      { data: '2026-10-15', dataDe: 'encontro', nomeDe: (u) => 'Nome de ' + u });
    checar(Object.keys(item).sort().join() === 'criadoPor,criadoPorNome,data,dataDe,id,refs,tipo,titulo' && item.criadoPorNome === 'Nome de lider',
      'a linha da lista leva só o que mostra: nada de fonte, partes, perguntas, combinado ou presença');
    checar(itemDoHistorico({ id: 's', tipo: 'semana', titulo: 'x', refs: [] }).titulo === '' && itemDoHistorico({ id: 't', tipo: 'trecho', titulo: '', ref: 'Romanos 8', refs: [] }).titulo === 'Romanos 8'
      && itemDoHistorico({ id: 'l', tipo: 'livre', titulo: '', refs: [], criadoPor: '' }).criadoPorNome === '', 'na lista, a leitura da semana vai sem título (a tela escreve) e o trecho com a referência');
    checar(JSON.stringify(estudoDoRegistro({ id: 'e1', tipo: 'blocos', titulo: 'T', refs: ['Efésios 6.12'], criadoEm: '2026-10-09T02:00:00.000Z' }, diaSP))
      === JSON.stringify({ id: 'e1', tipo: 'blocos', titulo: 'T', refs: ['Efésios 6.12'], em: '2026-10-09T02:00:00.000Z', dia: '2026-10-08' }), 'o estudo da folha de registro leva o dia em que foi preparado, no fuso do líder');
    checar(cursorDe({ criadoEm: '2026-10-05T12:00:00.000Z', id: 'e1' }) === '2026-10-05T12:00:00.000Z|e1' && JSON.stringify(lerCursor('2026-10-05T12:00:00.000Z|e1')) === JSON.stringify({ criadoEm: '2026-10-05T12:00:00.000Z', id: 'e1' })
      && lerCursor('') === null && lerCursor('sem-barra') === null && lerCursor('x'.repeat(121) + '|e') === null, 'o cursor da lista vai e volta, e um cursor estranho é ignorado');
  }

  // --- a célula de ensaio: líder, auxiliar, membro, visitante e o líder de outra célula ---
  const pastaE = mkdtempSync(join(tmpdir(), 'cc-teste-estudos-'));
  const arquivoE = join(pastaE, 'contas.json');
  let ce = await new Contas(arquivoE).carregar();
  const nova = (u, nascimento = '1990-01-01') => ce.criar({ usuario: u, senha: '12345678', nome: u[0].toUpperCase() + u.slice(1), email: u + '@x.com', nascimento, consentimento: true });
  for (const u of ['lider', 'aux', 'ana', 'vera', 'outro']) await nova(u);
  await nova('teen', somaAnos(hojeTeste, -15));
  const cel = await ce.criarCelula('lider', { titulo: 'Quinta' }, hojeTeste);
  const ID = cel.id;
  const tok = ce.gerarLinkCelula('lider', ID, assinar).token;
  for (const u of ['aux', 'ana']) await ce.entrarNaCelula(u, tok, assinar, hojeTeste);
  await ce.entrarNaCelula('vera', tok, assinar, hojeTeste, Date.now(), { visitante: true });
  await ce.definirAuxiliar('lider', ID, 'aux', true);
  await ce.criarCelula('outro', { titulo: 'Outra' }, hojeTeste);
  const deTeen = await ce.criarCelula('teen', { titulo: 'Jovens' }, hojeTeste);
  const linhas = (sql, ...p) => ce.banco().prepare(sql).all(...p);
  const dia = (n) => new Date(Date.UTC(2026, 9, n, 12));

  // --- só o líder prepara ---
  const doDono = { estudo: 'blocos', fonte: dono, traducao: 'nbv', perguntas: ['O que mais marcou você?', 'O que muda na sua semana?'] };
  checar(podeConduzir(ce.proposito(ID), 'aux'), 'o auxiliar conduz a célula (recado, encontro, presença, Painel)');
  for (const u of ['aux', 'ana', 'vera', 'outro']) {
    checar(await tentar(() => ce.salvarEstudo(u, ID, doDono, opcoes())) === MSG_ESTUDO.soLider + '|403', u + ' recebe 403: "' + MSG_ESTUDO.soLider + '"');
  }
  checar(await tentar(() => ce.salvarEstudo('aux', ID, { acolhida: 'Oi' }, opcoes())) === MSG_ESTUDO.soLider + '|403' && !ce.proposito(ID).estudoAcolhida,
    'o auxiliar também não grava acolhida, adoração e testemunho: são do estudo');
  checar(/aguardando aprovação da liderança\|403/.test(await tentar(() => ce.salvarEstudo('teen', deTeen.id, doDono, opcoes()))), 'o líder menor que espera a aprovação recebe o 403 dessa espera');
  checar(/célula não encontrada\|404/.test(await tentar(() => ce.salvarEstudo('lider', 'nenhuma', doDono, opcoes()))), 'célula que não existe: 404');
  checar(linhas('SELECT * FROM celula_estudos').length === 0 && !ce.proposito(ID).estudoId, 'nada foi gravado pelas tentativas recusadas');

  // --- o estudo do dono ---
  const r1 = await ce.salvarEstudo('lider', ID, doDono, opcoes(), dia(10));
  const e1 = r1.estudo;
  checar(/^e[0-9a-f]{12}$/.test(e1.id) && ce.proposito(ID).estudoId === e1.id && e1.tipo === 'blocos' && e1.criadoPor === 'lider' && e1.traducao === 'nbv'
    && e1.criadoEm === dia(10).toISOString() && e1.atualAte === '' && e1.editadoEm === '', 'o líder salva: nasce uma linha com o @ dele, e a célula aponta para ela');
  checar(e1.titulo === 'Batalha espiritual, vigilância e Armadura de Deus' && JSON.stringify(e1.refs) === JSON.stringify(esperado.refs)
    && JSON.stringify(e1.blocos) === JSON.stringify(esperado.blocos), 'as partes gravadas são as do leitor, iguais aos dados de exemplo do cliente (estudo-exemplo-leitura.json)');
  checar(!['A nossa luta', 'Estejam alertas e vigiem.”', 'Orem no Espírito', 'Fortaleça-se'].some((t) => e1.fonte.includes(t)) && e1.fonte === esperado.fonte,
    'a fonte gravada é a limpa, sem as citações da NVI');
  checar(JSON.stringify(e1.perguntas) === JSON.stringify(doDono.perguntas), 'as perguntas escolhidas vão junto');
  {
    const bruta = linhas('SELECT * FROM celula_estudos WHERE id = ?', e1.id)[0];
    checar(!/A nossa luta|Orem no Espírito/.test(JSON.stringify(bruta)) && !/"l":/.test(bruta.blocos), 'no banco não fica texto da NVI nem a linha .l das partes');
  }
  const doMembro = estudoNoRetrato(ce.estudo(ce.proposito(ID).estudoId), { souQuemPrepara: false, nomeDe: (u) => 'Nome de ' + u });
  const doLider = estudoNoRetrato(ce.estudo(ce.proposito(ID).estudoId), { souQuemPrepara: true, nomeDe: (u) => 'Nome de ' + u });
  checar(!('fonte' in doMembro) && !('texto' in doMembro) && doMembro.blocos.length === 32 && doMembro.criadoPorNome === 'Nome de lider' && doMembro.em === e1.criadoEm,
    'quem só lê recebe as partes, sem a fonte');
  checar(doLider.fonte === e1.fonte && Object.keys(doLider).sort().join() === 'blocos,combinado,criadoPor,criadoPorNome,editadoEm,em,fonte,id,perguntas,planoAte,ref,refs,tipo,titulo,traducao,usado'
    && doLider.usado === false && !('usado' in doMembro), 'quem prepara recebe a fonte, para "Mudar o estudo", e se o estudo já foi usado (só ele)');

  // --- mudar o mesmo estudo (base igual) atualiza a linha ---
  const r2 = await ce.salvarEstudo('lider', ID, { ...doDono, fonte: dono.replace(/^Estudo: .*/, 'A armadura de Deus'), base: e1.id, traducao: 'blivre' }, opcoes(), dia(11));
  checar(r2.estudo.id === e1.id && r2.estudo.titulo === 'A armadura de Deus' && r2.estudo.traducao === 'blivre' && r2.estudo.editadoEm === dia(11).toISOString()
    && r2.estudo.criadoEm === e1.criadoEm && linhas('SELECT * FROM celula_estudos').length === 1, '"Mudar o estudo" (base igual ao atual) atualiza a mesma linha');

  // --- só os 4 Ws: o estudo fica ---
  await ce.salvarEstudo('lider', ID, { acolhida: '  O que fez você rir   nos últimos dias? ', adoracao: 'Uma música', testemunho: 'Convidar o vizinho' }, opcoes(), dia(12));
  checar(ce.proposito(ID).estudoAcolhida === 'O que fez você rir nos últimos dias?' && ce.proposito(ID).estudoId === e1.id && ce.estudo(e1.id).editadoEm === dia(11).toISOString(),
    'sem o campo "estudo", só acolhida, adoração e testemunho mudam; o estudo fica como estava');
  checar(await tentar(() => ce.salvarEstudo('lider', ID, { ...doDono, acolhida: 'x'.repeat(301) }, opcoes())) === 'o campo "acolhida" tem no máximo 300 caracteres|400'
    && linhas('SELECT * FROM celula_estudos').length === 1 && ce.proposito(ID).estudoAcolhida === 'O que fez você rir nos últimos dias?',
  'um campo recusado não deixa nada gravado pela metade');

  // --- as recusas do estudo ---
  const recusa = (entrada) => tentar(() => ce.salvarEstudo('lider', ID, entrada, opcoes()));
  checar(await recusa({ estudo: 'outro' }) === MSG_ESTUDO.tipo + '|400', 'tipo desconhecido: "' + MSG_ESTUDO.tipo + '"');
  checar(await recusa({ estudo: 'blocos', fonte: '   ' }) === MSG_ESTUDO.vazio + '|400', 'estudo escrito vazio: "' + MSG_ESTUDO.vazio + '"');
  checar(await recusa({ estudo: 'blocos', fonte: 'x'.repeat(10001) }) === MSG_ESTUDO.tamanho + '|400', 'texto puro de 10.001 caracteres: "' + MSG_ESTUDO.tamanho + '"');
  {
    const semLer = opcoes({ regras: Object.assign(Object.create(C), { lerEstudo: () => { throw new Error('o leitor rodou'); } }) });
    checar(ESTUDO_BRUTO_MAX === 20000 && await tentar(() => ce.salvarEstudo('lider', ID, { estudo: 'blocos', fonte: 'T\n' + 'x '.repeat(10001) }, semLer)) === MSG_ESTUDO.tamanho + '|400'
      && await tentar(() => ce.salvarEstudo('lider', ID, { estudo: 'semana', fonte: 'x'.repeat(20001) }, semLer)) === MSG_ESTUDO.tamanho + '|400',
    'o texto bruto acima de 20.000 caracteres volta antes de o leitor de marcas rodar');
  }
  checar(await recusa({ estudo: 'blocos', fonte: '1. Um tópico logo de cara\nTexto' }) === MSG_ESTUDO.titulo + '|400', 'estudo sem título: "' + MSG_ESTUDO.titulo + '"');
  checar(await recusa({ ...doDono, perguntas: ['1', '2', '3', '4', '5', '6', '7'] }) === MSG_ESTUDO.perguntas + '|400', '7 perguntas: "' + MSG_ESTUDO.perguntas + '"');
  checar(await recusa({ estudo: 'blocos', fonte: 'Título\nTexto\nPerguntas:\n1. ' + 'x'.repeat(301) + '?' }) === MSG_ESTUDO.pergunta + '|400',
    'sem as perguntas escolhidas (o app antigo), a pergunta do texto com mais de 300 caracteres também é recusada');
  checar(await recusa({ ...doDono, traducao: 'nvi' }) === MSG_ESTUDO.traducao + '|400', 'a tradução "nvi": "' + MSG_ESTUDO.traducao + '"');
  checar(await recusa({ estudo: 'blocos', fonte: 'Título\nEfésios 6.99' }) === 'não achamos Efésios 6.99 na Bíblia do app. Confira a referência|400', 'um versículo que a Bíblia do app não tem é recusado');
  checar(await recusa({ estudo: 'trecho', ref: 'Livro Nenhum 3' }) === MSG_ESTUDO.trecho + '|400' && await recusa({ estudo: 'trecho', ref: 'João 3.18-16' }) === MSG_ESTUDO.trecho + '|400',
    'trecho que não é referência: "' + MSG_ESTUDO.trecho + '"');
  checar(await recusa({ estudo: 'trecho', ref: 'Romanos 8.40' }) === 'não achamos Romanos 8.40 na Bíblia do app. Confira a referência|400', 'trecho com versículo que não existe é recusado');
  checar(linhas('SELECT * FROM celula_estudos').length === 1 && ce.proposito(ID).estudoId === e1.id, 'nenhuma recusa mexeu no estudo');

  // --- um estudo novo não apaga o anterior ---
  const r3 = await ce.salvarEstudo('lider', ID, { estudo: 'trecho', ref: 'Rm 8:28–30', fonte: 'Tudo coopera para o bem.', base: '' }, opcoes(), dia(13));
  checar(r3.estudo.id !== e1.id && r3.estudo.ref === 'Romanos 8.28-30' && r3.estudo.titulo === 'Romanos 8.28-30' && JSON.stringify(r3.estudo.refs) === '["Romanos 8.28-30"]'
    && r3.estudo.fonte === 'Tudo coopera para o bem.' && r3.estudo.perguntas.length === 0, 'o trecho aceita sigla, dois pontos e meia-risca, e grava a referência escrita do jeito do app');
  checar(ce.estudo(e1.id).atualAte === dia(13).toISOString() && ce.proposito(ID).estudoId === r3.estudo.id && linhas('SELECT * FROM celula_estudos').length === 2,
    'o estudo anterior fica na tabela, com atual_ate: pronto para o histórico');
  const r4 = await ce.salvarEstudo('lider', ID, { estudo: 'trecho', ref: 'Romanos 8' }, opcoes(), dia(14));
  checar(r4.estudo.ref === 'Romanos 8' && r4.estudo.titulo === 'Romanos 8', 'o trecho pode ser o capítulo inteiro');
  const r5 = await ce.salvarEstudo('lider', ID, { estudo: 'semana', fonte: 'Confiar sem ver.' }, opcoes({ planoAte: 30, refSemana: 'Gênesis 50.20' }), dia(15));
  checar(r5.estudo.tipo === 'semana' && r5.estudo.planoAte === 30 && JSON.stringify(r5.estudo.refs) === '["Gênesis 50.20"]' && r5.estudo.fonte === 'Confiar sem ver.',
    'a leitura da semana congela até que dia do plano ela vai, com a referência-chave');
  checar(estudoNoRetrato(r5.estudo, {}).texto === 'Confiar sem ver.' && !('fonte' in estudoNoRetrato(r5.estudo, { souQuemPrepara: true })), 'em semana e trecho, a palavra do líder vai como "texto"');
  {
    const comCitacao = await ce.salvarEstudo('lider', ID, { estudo: 'semana', fonte: 'Confiar sem ver.\nEfésios 6:12 \u201cA nossa luta não é contra seres humanos\u201d (NVI)', base: r5.estudo.id }, opcoes({ planoAte: 30, refSemana: 'Gênesis 50.20' }), dia(15));
    checar(comCitacao.estudo.fonte === 'Confiar sem ver.\nEfésios 6.12', 'a palavra do líder também perde a citação de outra tradução: fica a referência');
  }
  // o aparelho que ainda tem o app antigo manda "livre" e "texto"
  const r6 = await ce.salvarEstudo('lider', ID, { estudo: 'livre', texto: 'Hoje vamos falar de perdão.\r\nLeiam Mateus 18.21-22.' }, opcoes(), dia(16));
  checar(r6.estudo.tipo === 'blocos' && r6.estudo.titulo === 'Hoje vamos falar de perdão.' && r6.estudo.fonte === 'Hoje vamos falar de perdão.\nLeiam Mateus 18.21-22.'
    && r6.estudo.refs.length === 0, 'o app antigo ("livre" com "texto") vira um estudo escrito');

  // --- tirar o estudo: a linha fica ---
  await ce.salvarEstudo('lider', ID, { estudo: '' }, opcoes(), dia(17));
  checar(ce.proposito(ID).estudoId === '' && ce.estudo(r6.estudo.id).atualAte === dia(17).toISOString() && linhas('SELECT * FROM celula_estudos').length === 5,
    '"Tirar o estudo" zera o ponteiro e deixa a linha, com atual_ate');
  checar(linhas("SELECT count(*) n FROM celula_estudos WHERE atual_ate = ''")[0].n === 0, 'sem estudo atual, nenhuma linha fica marcada como atual');

  // --- o ponteiro sobrevive ao banco (a armadilha do INSERT OR REPLACE de sincronizar) ---
  const r7 = await ce.salvarEstudo('lider', ID, doDono, opcoes(), dia(18));
  ce = await new Contas(arquivoE).carregar();
  checar(ce.proposito(ID).estudoId === r7.estudo.id && ce.estudo(r7.estudo.id).blocos.length === 32, 'recarregado do banco, a célula continua apontando para o estudo');
  ce.proposito(ID).recado = 'Tragam a Bíblia';
  await ce.salvar();
  ce = await new Contas(arquivoE).carregar();
  checar(ce.proposito(ID).recado === 'Tragam a Bíblia' && ce.proposito(ID).estudoId === r7.estudo.id
    && linhas("SELECT estudo_tipo, estudo_texto, estudo_id FROM propositos WHERE id = ?", ID)[0].estudo_id === r7.estudo.id,
  'regravar a célula por outro motivo não zera o estudo_id (paraLinhas grava o ponteiro)');
  checar(!('estudo' in ce.proposito(ID)), 'o objeto antigo p.estudo não mora mais na memória');
  {
    // v20: a mesma armadilha em celula_encontros. Um encontro gravado com o estudo ligado, relido do
    // banco, e a célula regravada por outro motivo: o estudo do encontro continua lá
    ce.proposito(ID).encontros = [{ data: '2026-10-19', em: dia(19).toISOString(), visitantes: 1, presentes: ['ana'], registradoPor: 'lider', semEncontro: false, estudo: '' }];
    await ce.salvar();
    ce.banco().prepare("UPDATE celula_encontros SET estudo = 'e1' WHERE proposito = ? AND data = '2026-10-19'").run(ID);
    ce = await new Contas(arquivoE).carregar();
    checar(ce.proposito(ID).encontros[0].estudo === 'e1', 'o estudo ligado ao encontro é lido do banco (deLinhas)');
    ce.proposito(ID).recado = 'Tragam a Bíblia e um caderno';
    await ce.salvar();
    ce = await new Contas(arquivoE).carregar();
    checar(ce.proposito(ID).encontros[0].estudo === 'e1' && linhas('SELECT estudo FROM celula_encontros WHERE proposito = ?', ID)[0].estudo === 'e1',
      'regravar a célula por outro motivo não zera o estudo dos encontros (paraLinhas grava a coluna)');
    ce.proposito(ID).encontros = [];
    ce.proposito(ID).recado = 'Tragam a Bíblia';
    await ce.salvar();
  }

  // --- a linha antiga e a multiplicação ---
  ce.banco().prepare("INSERT INTO celula_estudos (id, proposito, tipo, ref, fonte, criado_por, criado_em) VALUES ('lx', ?, 'trecho', 'João 3.16-18', '', '', '2026-01-01')").run(ID);
  const legado = ce.estudo('lx');
  checar(legado.titulo === 'João 3.16-18' && JSON.stringify(legado.refs) === '["João 3.16-18"]' && estudoNoRetrato(legado, {}).criadoPorNome === '',
    'o trecho de antes da v19 ganha título e referência da própria ref, e fica sem "preparado por"');
  checar(estudoDaLinha({ id: 'z', tipo: 'livre', blocos: 'quebrado', traducao: 'nvi' }).blocos.length === 0 && estudoDaLinha({ id: 'z', tipo: 'livre', traducao: 'nvi' }).traducao === 'nbv',
    'uma linha com JSON quebrado ou tradução desconhecida não derruba a leitura');
  ce.banco().prepare("DELETE FROM celula_estudos WHERE id = 'lx'").run();

  // --- mudar um estudo que já foi usado num encontro é preparar o próximo: o usado fica ---
  {
    const usado = (x) => estudoUsado({ criadoEm: '2026-10-18T12:00:00.000Z', nasceu: '2026-10-18', hoje: '2026-10-20', encontro: -1, encontros: [], ...x });
    checar(!usado({}) && !usado({ encontro: 2 }) && usado({ encontro: 1 }) && usado({ encontro: 0 }) && !usado({ encontro: 0, hoje: '2026-10-18' }),
      'pelo dia da semana: usado quando já passou um dia de encontro desde que nasceu (o de hoje não conta)');
    const reg = (data, em, semEncontro = false) => ({ encontros: [{ data, em, semEncontro }] });
    checar(usado(reg('2026-10-19', '2026-10-19T23:00:00.000Z')) && !usado(reg('2026-10-18', '2026-10-18T08:00:00.000Z')) && !usado(reg('2026-10-19', '2026-10-19T23:00:00.000Z', true))
      && !usado(reg('2026-10-17', '2026-10-19T23:00:00.000Z')) && usado({ nasceu: '' }),
    'pelo registro: usado quando o encontro foi registrado depois que o estudo nasceu (não o "não houve encontro"); sem data, conta como usado');
    ce.proposito(ID).encontros = [{ data: '2026-10-19', em: dia(19).toISOString(), visitantes: 0, presentes: [], registradoPor: 'lider', semEncontro: false }];
    const proximo = await ce.salvarEstudo('lider', ID, { ...doDono, fonte: dono.replace(/^Estudo: .*/, 'O estudo da semana seguinte'), base: r7.estudo.id }, opcoes(), dia(20));
    checar(proximo.estudo.id !== r7.estudo.id && ce.estudo(r7.estudo.id).titulo === 'Batalha espiritual, vigilância e Armadura de Deus' && ce.estudo(r7.estudo.id).atualAte === dia(20).toISOString(),
      'com o estudo já usado, "Mudar" com a base atual cria o estudo novo, e o usado continua na tabela, inteiro');
    ce.proposito(ID).encontros = [];
  }
  {
    // o histórico de uma célula tem teto: além de 200, sai o mais antigo que não é o atual
    const outra = Object.values(ce.dados.propositos).find((p) => p.celula && p.criadoPor === 'outro');
    const inserir = ce.banco().prepare("INSERT INTO celula_estudos (id, proposito, tipo, fonte, criado_por, criado_em) VALUES (?, ?, 'blocos', '', 'outro', ?)");
    for (let i = 0; i < ESTUDOS_POR_CELULA; i++) inserir.run('velho' + i, outra.id, new Date(Date.UTC(2020, 0, 1) + i * 86400000).toISOString());
    await ce.salvarEstudo('outro', outra.id, doDono, opcoes(), dia(20));
    const restam = linhas('SELECT id FROM celula_estudos WHERE proposito = ? ORDER BY criado_em', outra.id).map((x) => x.id);
    checar(ESTUDOS_POR_CELULA === 200 && restam.length === 200 && restam[0] === 'velho1' && restam.includes(ce.proposito(outra.id).estudoId), 'com 200 estudos guardados, o novo entra e o mais antigo sai');
  }

  // --- apagar a conta de quem preparou: os estudos ficam, com o @ ---
  await ce.apagar('lider');
  checar(linhas("SELECT count(*) n FROM celula_estudos WHERE criado_por = 'lider'")[0].n === 7 && ce.proposito(ID).estudoId !== '',
    'apagar a conta do líder deixa os estudos dele na célula');
  checar(estudoNoRetrato(ce.estudo(ce.proposito(ID).estudoId), {}).criadoPorNome === '@lider', 'sem a conta, "preparado por" mostra o @');
  checar(await tentar(() => nova('lider')) === 'esse @ já existe|400' && await tentar(() => nova('outro2')) === '',
    'o @ de quem apagou a conta e deixou estudos na célula fica guardado: uma conta nova não o pega');
  {
    // quem sai da célula deixa de ser o líder dela, mesmo com o @ em criadoPor
    const sai = await ce.criarCelula('outro2', { titulo: 'Sai' }, hojeTeste);
    const t2 = ce.gerarLinkCelula('outro2', sai.id, assinar).token;
    for (const u of ['aux', 'ana']) await ce.entrarNaCelula(u, t2, assinar, hojeTeste);
    await ce.sairDoProposito('outro2', sai.id, hojeTeste);
    checar(await tentar(() => ce.salvarEstudo('outro2', sai.id, doDono, opcoes())) === MSG_ESTUDO.soLider + '|403'
      && /só o líder da célula pode fazer isso\|403/.test(await tentar(() => ce.definirAuxiliar('outro2', sai.id, 'ana', true))), 'o líder que saiu da célula recebe 403 no estudo e no que é só do líder');
  }

  fecharBanco(arquivoDoBanco(pastaE));
  rmSync(pastaE, { recursive: true, force: true });
}

// =========================================================================
secao('estudos da célula no servidor, Fase 2 (combinado, histórico, encontro ligado)');
// =========================================================================
// docs/a-mesa-fase2.md, seções 1 a 3 e 9.2 (itens 2 e 8 a 14). Uma célula com líder (Marcos),
// auxiliar (Paulo), Ana e Bia (membros), Vera (visitante) e Caio (entra depois); a outra célula, e
// a filha que nasce de uma multiplicação. Tudo pelas contas, com as datas passadas como parâmetro.
{
  const C = ctxEstudo.window.CC;
  const tentar = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  const erroDe = (f) => { try { f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  const contagens = Object.fromEntries(TRADUCOES.map((t) => {
    const b = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', t + '.json'), 'utf8'));
    return [t, Object.fromEntries(Object.entries(b.livros).map(([l, caps]) => [l, caps.map((v) => (v || []).length)]))];
  }));
  const opcoes = (extra = {}) => ({
    regras: C, livros: [...LIVROS], capitulos: capitulosDoPlano,
    versiculos: (t) => (livro, cap) => ((contagens[t] || {})[livro] || [])[cap - 1] || 0, ...extra,
  });
  const linhasDono = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo.txt'), 'utf8').replace(/\s+$/, '').split('\n');
  linhasDono[linhasDono.length - 1] = 'Para guardar: ' + linhasDono[linhasDono.length - 1];
  const doDono = { estudo: 'blocos', fonte: linhasDono.join('\n'), traducao: 'nbv', perguntas: ['O que mais marcou você?'] };
  // dia(n, h): o dia n de outubro de 2026 às h horas de Brasília (UTC-3)
  const dia = (n, h = 9) => new Date(Date.UTC(2026, 9, n, h + 3));

  const pasta = mkdtempSync(join(tmpdir(), 'cc-teste-estudos2-'));
  const arquivo = join(pasta, 'contas.json');
  let ce = await new Contas(arquivo).carregar();
  const nomes = { lider: 'Marcos', aux: 'Paulo', ana: 'Ana', bia: 'Bia', vera: 'Vera', caio: 'Caio', outro: 'Otto' };
  for (const [u, nome] of Object.entries(nomes)) await ce.criar({ usuario: u, senha: '12345678', nome, email: u + '@x.com', nascimento: '1990-01-01', consentimento: true });
  const ID = (await ce.criarCelula('lider', { titulo: 'Esperança' }, '2026-10-01')).id;
  const tok = ce.gerarLinkCelula('lider', ID, assinar).token;
  for (const u of ['aux', 'ana', 'bia']) await ce.entrarNaCelula(u, tok, assinar, '2026-10-01');
  await ce.entrarNaCelula('vera', tok, assinar, '2026-10-01', Date.now(), { visitante: true });
  await ce.definirAuxiliar('lider', ID, 'aux', true);
  const OUTRA = (await ce.criarCelula('outro', { titulo: 'Outra' }, '2026-10-01')).id;
  const linhas = (sql, ...x) => ce.banco().prepare(sql).all(...x);
  const p = () => ce.proposito(ID);

  // --- 2. o combinado no salvarEstudo, e 8. os 4 Ws de quem prepara ---
  const r1 = await ce.salvarEstudo('lider', ID, { ...doDono, combinado: '  Ligar para alguém   que faltou. ', testemunho: 'Orem pelo Jonas, que está doente.' }, opcoes(), dia(5));
  const S1 = r1.estudo.id;
  checar(r1.estudo.combinado === 'Ligar para alguém que faltou.' && linhas('SELECT combinado FROM celula_estudos WHERE id = ?', S1)[0].combinado === 'Ligar para alguém que faltou.'
    && estudoNoRetrato(r1.estudo, {}).combinado === 'Ligar para alguém que faltou.', 'o combinado é gravado numa linha só e volta no estudo, para todos');
  checar(p().estudoTestemunho === 'Orem pelo Jonas, que está doente.', 'o estudo novo grava os 4 Ws que vieram no pedido');
  const mudar = (extra, quando = dia(6)) => ce.salvarEstudo('lider', ID, { ...doDono, base: S1, ...extra }, opcoes(), quando);
  const comCitacao = await mudar({ combinado: 'Efésios 6:10 “Fortaleça-se no Senhor” (NVI)' });
  checar(comCitacao.estudo.id === S1 && comCitacao.estudo.combinado === 'Efésios 6.10' && !JSON.stringify(linhas('SELECT * FROM celula_estudos WHERE id = ?', S1)).includes('Fortaleça-se'),
    'uma citação colada no combinado vira só a referência: o texto de outra tradução não fica guardado');
  checar((await mudar({})).estudo.combinado === 'Efésios 6.10', 'mudar o mesmo estudo sem o campo mantém o combinado');
  checar((await mudar({ combinado: 'Ligar para alguém que faltou.' })).estudo.combinado === 'Ligar para alguém que faltou.' && p().estudoTestemunho === 'Orem pelo Jonas, que está doente.',
    'mudar o mesmo estudo troca o combinado e não mexe nos 4 Ws');
  checar(await tentar(() => mudar({ combinado: 'x'.repeat(201) })) === MSG_ESTUDO.combinado + '|400', 'o combinado de 201 caracteres dá 400: "' + MSG_ESTUDO.combinado + '"');
  checar(await tentar(() => mudar({ combinado: 'Ler todo dia Efésios 6:10 “Fortaleça-se no Senhor” (NVI) e orar' })) === MSG_ESTUDO.combinadoCitacao + '|400',
    'a citação no meio da frase, que o leitor não troca, é recusada: "' + MSG_ESTUDO.combinadoCitacao + '"');
  checar(ce.estudo(S1).combinado === 'Ligar para alguém que faltou.' && linhas('SELECT count(*) n FROM celula_estudos WHERE proposito = ?', ID)[0].n === 1, 'as recusas não mexeram no estudo');
  checar(await tentar(() => ce.salvarEstudo('aux', ID, { ...doDono, base: S1, combinado: 'Do auxiliar' }, opcoes())) === MSG_ESTUDO.soLider + '|403' && ce.estudo(S1).combinado === 'Ligar para alguém que faltou.',
    'o auxiliar não escreve o combinado: 403');

  // --- 9 e 10. o encontro de quinta, registrado pelo Paulo sem o campo "estudo" (o app antigo) ---
  const caixaAntes = linhas("SELECT count(*) n FROM sqlite_master WHERE name = 'push_caixa'")[0].n ? linhas('SELECT count(*) n FROM push_caixa')[0].n : 0;
  const reg1 = await ce.registrarEncontro('aux', ID, { data: '2026-10-08', presentes: ['aux', 'ana', 'vera'], visitantes: 2 }, '2026-10-08', dia(8, 22));
  checar(reg1.registro.estudo === S1 && p().encontros.find((x) => x.data === '2026-10-08').estudo === S1, 'sem o campo, o encontro fica ligado ao estudo que valia naquele dia');
  checar(JSON.stringify(reg1.faltaram) === '["bia"]', 'quem não veio: a Bia, sem a visitante, sem quem registrou e sem o líder (quem conduz não entra, como em "Precisam de atenção")');
  checar(ce.estudoJaUsado(p(), ce.estudo(S1), dia(9)), 'o estudo ligado a um encontro está usado');
  await ce.entrarNaCelula('caio', tok, assinar, '2026-10-10');

  // --- 8 e 11. o próximo estudo: linha nova, 4 Ws vazios, e o registro de dias atrás com o antigo ---
  const r2 = await ce.salvarEstudo('lider', ID, { estudo: 'trecho', ref: 'Romanos 8.28-30', fonte: 'Tudo coopera para o bem.', base: S1, combinado: 'Orar todo dia por alguém que ainda não conhece Jesus.' }, opcoes(), dia(12));
  const S2 = r2.estudo.id;
  checar(S2 !== S1 && ce.estudo(S1).atualAte === dia(12).toISOString() && r2.estudo.combinado === 'Orar todo dia por alguém que ainda não conhece Jesus.',
    'preparar o próximo cria a linha nova com o combinado dela, e o anterior vai para o histórico');
  checar(p().estudoTestemunho === '' && p().estudoAcolhida === '' && p().estudoAdoracao === '', 'o estudo novo sem os 4 Ws começa com os três vazios: o testemunho com nomes não passa para a semana seguinte');
  checar(r2.estudo.combinado && (await ce.salvarEstudo('lider', ID, { estudo: 'trecho', ref: 'Romanos 8.28-30', base: S2 }, opcoes(), dia(12, 10))).estudo.combinado === r2.estudo.combinado,
    'mudar o estudo novo antes de usar continua na mesma linha, com o combinado');
  const reg2 = await ce.registrarEncontro('lider', ID, { data: '2026-10-12', presentes: ['lider', 'ana'], visitantes: 0, estudo: S1 }, '2026-10-12', dia(12, 21));
  checar(reg2.registro.estudo === S1 && !ce.estudoJaUsado(p(), ce.estudo(S2), dia(12, 22)),
    'registrar no mesmo dia o encontro feito com o estudo antigo não marca o novo como usado (o líder continua com "Mudar o estudo")');
  checar(JSON.stringify(reg2.faltaram) === '["bia","caio"]', 'quem entrou antes do encontro (o Caio) entra em quem não veio; o visitante e o auxiliar continuam fora');
  checar(JSON.stringify((await ce.registrarEncontro('lider', ID, { data: '2026-10-09', presentes: [], visitantes: 0 }, '2026-10-12', dia(12, 21))).faltaram) === '["ana","bia"]',
    'quem entrou depois da data (o Caio, num encontro de antes da entrada) não entra em quem não veio');

  // --- 9. as recusas e as escolhas do estudo do registro ---
  const registrar = (extra, data = '2026-10-12') => ce.registrarEncontro('lider', ID, { data, presentes: ['lider'], visitantes: 0, ...extra }, '2026-10-12', dia(12, 23));
  const rOutra = await ce.salvarEstudo('outro', OUTRA, doDono, opcoes(), dia(5));
  for (const [como, estudo] of [['de outra célula', rOutra.estudo.id], ['preparado depois da data', S2], ['que não existe', 'enada'], ['com um id de 65 letras', 'e'.repeat(65)]]) {
    checar(await tentar(() => registrar({ estudo }, '2026-10-08')) === MSG_ESTUDO.estudoDoRegistro + '|400', 'um estudo ' + como + ' no registro dá 400: "' + MSG_ESTUDO.estudoDoRegistro + '"');
  }
  checar(p().encontros.find((x) => x.data === '2026-10-08').estudo === S1 && p().encontros.find((x) => x.data === '2026-10-08').presentes.length === 3, 'as recusas não mexeram no registro');
  checar((await registrar({ estudo: '-' })).registro.estudo === '-' && (await registrar({ estudo: S2 })).registro.estudo === S2,
    'regravar a mesma data troca o estudo: "-" (um estudo de fora do app) e depois o atual');
  checar((await registrar({ estudo: S2, semEncontro: true })).registro.estudo === '' && (await registrar({ semEncontro: true })).faltaram.length === 0,
    '"Não houve encontro" não liga estudo nenhum e não tem falta de ninguém');
  await registrar({ estudo: S1 });
  checar(caixaAntes === (linhas("SELECT count(*) n FROM sqlite_master WHERE name = 'push_caixa'")[0].n ? linhas('SELECT count(*) n FROM push_caixa')[0].n : 0),
    'registrar o encontro não põe nada no sino de ninguém');
  checar(await tentar(() => ce.registrarEncontro('ana', ID, { data: '2026-10-12', presentes: [], visitantes: 0, estudo: S1 }, '2026-10-12')) === 'só quem conduz a célula pode fazer isso|403',
    'membro não registra nem troca o estudo do registro: 403');
  ce = await new Contas(arquivo).carregar();
  checar(p().encontros.find((x) => x.data === '2026-10-12').estudo === S1 && p().encontros.find((x) => x.data === '2026-10-08').estudo === S1, 'o estudo de cada encontro sobrevive ao banco');

  // --- o que o retrato leva (dadosDoEstudo) ---
  {
    const membro = ce.dadosDoEstudo(p(), { membro: true }, dia(13));
    checar(JSON.stringify(membro.combinadoAnterior) === JSON.stringify({ texto: 'Ligar para alguém que faltou.', data: '2026-10-12', estudo: S1 })
      && membro.temAnteriores === true && membro.daMae === null && !('registro' in membro),
    'o membro recebe o combinado de antes (com a data do encontro mais recente), que há anteriores, e nada da folha de registro');
    const visita = ce.dadosDoEstudo(p(), { membro: false }, dia(13));
    checar(visita.combinadoAnterior === null && visita.temAnteriores === false && visita.daMae === null, 'o visitante não recebe o combinado de antes nem que há anteriores: ele vê só o estudo atual');
    checar(ce.dadosDoEstudo(p(), { membro: true }, dia(23)).combinadoAnterior === null, 'onze dias depois do encontro, o combinado de antes não aparece mais');
    const conduz = ce.dadosDoEstudo(p(), { membro: true, conduz: true, hoje: '2026-10-13' }, dia(13));
    const d = conduz.registro.dias;
    checar(d.length === 8 && d[0].data === '2026-10-13' && d[7].data === '2026-10-06' && d[0].padrao === S2 && d[0].estudo === null
      && d.find((x) => x.data === '2026-10-12').estudo === S1 && d.find((x) => x.data === '2026-10-12').padrao === S2
      && d.find((x) => x.data === '2026-10-08').padrao === S1 && d.find((x) => x.data === '2026-10-08').visitantes === 2 && d.find((x) => x.data === '2026-10-06').padrao === S1,
    'quem conduz recebe os 8 dias do registro: o estudo de cada dia, o que o registro já tem e as pessoas sem conta de cada um');
    checar(conduz.registro.estudos.map((e) => e.id).join() === [S2, S1].join(), 'e os estudos que a folha oferece, do mais novo para o mais velho');
  }

  // --- 12. a lista de estudos anteriores ---
  {
    const lista = ce.estudosAnteriores('ana', ID);
    checar(lista.itens.length === 1 && lista.itens[0].e.id === S1 && lista.itens[0].data === '2026-10-12' && lista.itens[0].dataDe === 'encontro' && lista.mais === false && lista.antes === '',
      'a lista traz só os que já deixaram de ser o atual, com a data do encontro mais recente');
    checar(ce.estudosAnteriores('caio', ID).itens.length === 1, 'quem entrou depois também lê os anteriores');
    checar(await tentar(() => ce.estudosAnteriores('vera', ID)) === MSG_ESTUDO.soMembros + '|403', 'o visitante recebe 403: "' + MSG_ESTUDO.soMembros + '"');
    for (const u of ['outro', 'ninguem']) checar(await tentar(() => ce.estudosAnteriores(u, ID)) === 'célula não encontrada|404', u + ' recebe 404 na lista');
    checar(await tentar(() => ce.estudosAnteriores('ana', ID, { de: 'mae' })) === 'célula não encontrada|404', 'a lista "da mãe" numa célula sem mãe dá 404');
    const inserir = ce.banco().prepare("INSERT INTO celula_estudos (id, proposito, tipo, titulo, fonte, criado_por, criado_em, atual_ate) VALUES (?, ?, 'blocos', ?, '', 'lider', ?, ?)");
    for (let i = 0; i < 25; i++) inserir.run('vx' + String(i).padStart(2, '0'), OUTRA, 'Velho ' + i, new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), new Date(Date.UTC(2026, 0, 2 + i)).toISOString());
    const pag1 = ce.estudosAnteriores('outro', OUTRA);
    const pag2 = ce.estudosAnteriores('outro', OUTRA, { antes: pag1.antes });
    checar(pag1.itens.length === 20 && pag1.mais === true && pag1.itens[0].e.id === 'vx24' && pag1.itens[0].dataDe === 'preparo' && pag1.itens[0].data === '2026-01-24'
      && pag2.itens.length === 5 && pag2.mais === false && pag2.antes === '' && pag2.itens[4].e.id === 'vx00' && !pag2.itens.some((x) => pag1.itens.some((y) => y.e.id === x.e.id)),
    '25 anteriores vêm em duas páginas, 20 e 5, sem repetir, do mais novo para o mais velho');
    // um estudo guardado antes do histórico (a marca da v21): a Ana, que estava na célula enquanto
    // ele era o atual, lê; o Caio, que entrou depois, nem o vê na lista
    ce.banco().prepare("INSERT INTO celula_estudos (id, proposito, tipo, titulo, fonte, criado_por, criado_em, atual_ate, antes_do_historico) VALUES ('fx1', ?, 'blocos', 'Da Fase 1', '', 'lider', ?, ?, 1)")
      .run(ID, dia(2).toISOString(), dia(4).toISOString());
    checar(ce.estudosAnteriores('ana', ID).itens.some((x) => x.e.id === 'fx1') && ce.estudoParaLer('ana', 'fx1').acesso.ler
      && !ce.estudosAnteriores('caio', ID).itens.some((x) => x.e.id === 'fx1') && await tentar(() => ce.estudoParaLer('caio', 'fx1')) === MSG_ESTUDO.naoAberto + '|404',
    'o estudo guardado antes do histórico fica para quem o via quando era o atual: quem entrou depois não o vê na lista e recebe 404');
    checar(ce.dadosDoEstudo(p(), { membro: true, eu: 'caio' }, dia(13)).temAnteriores === true && ce.estudosAnteriores('caio', ID).itens.length === 1,
      'o Caio continua com o anterior gravado depois do histórico');
    ce.banco().prepare("DELETE FROM celula_estudos WHERE id = 'fx1'").run();
  }

  // --- 13. um estudo para ler ---
  {
    const lido = ce.estudoParaLer('ana', S1);
    checar(lido.p.id === ID && lido.acesso.ler && !lido.acesso.atual && !lido.acesso.presenca && !lido.acesso.usarComoBase, 'sem a célula, o servidor acha a célula do estudo');
    checar(ce.estudoParaLer('lider', S1, ID).acesso.usarComoBase && ce.estudoParaLer('aux', S1, ID).acesso.presenca && !ce.estudoParaLer('aux', S1, ID).acesso.usarComoBase,
      'o líder pode usar como base; o auxiliar vê a presença, mas não usa como base');
    checar(ce.estudoParaLer('vera', S2).acesso.atual && await tentar(() => ce.estudoParaLer('vera', S1)) === MSG_ESTUDO.soMembros + '|403', 'o visitante lê o atual, e no anterior recebe 403');
    for (const [quem, f] of [['de outra célula', () => ce.estudoParaLer('outro', S1)], ['pela célula errada', () => ce.estudoParaLer('ana', S1, OUTRA)],
      ['que não existe', () => ce.estudoParaLer('ana', 'enada')], ['com um id de 65 letras', () => ce.estudoParaLer('ana', 'e'.repeat(65))]]) {
      checar(await tentar(f) === MSG_ESTUDO.naoAberto + '|404', 'um estudo ' + quem + ': 404 "' + MSG_ESTUDO.naoAberto + '"');
    }
    await ce.sairDoProposito('bia', ID, '2026-10-13');
    checar(await tentar(() => ce.estudoParaLer('bia', S1)) === MSG_ESTUDO.naoAberto + '|404' && await tentar(() => ce.estudosAnteriores('bia', ID)) === 'célula não encontrada|404',
      'quem saiu da célula perde a leitura e a lista na hora: 404');
  }

  // --- a multiplicação: a filha lê os da mãe até o dia em que nasceu, só para leitura ---
  {
    // a multiplicação foi no dia 12 às 23h30 de Brasília, depois do registro do encontro daquele dia
    const multiplicou = new Date(dia(12, 23).getTime() + 30 * 60000);
    const { filha } = await ce.multiplicarCelula('lider', ID, { auxiliar: 'aux', titulo: 'Nova', pessoas: ['ana'] }, '2026-10-12', multiplicou);
    checar(ce.proposito(filha.id).multiplicadaInstante === multiplicou.toISOString(), 'a filha guarda o instante da multiplicação, além do dia');
    const daMae0 = ce.estudosAnteriores('ana', filha.id, { de: 'mae' });
    checar(daMae0.dono.id === ID && daMae0.itens.map((x) => x.e.id).join() === [S2, S1].join(), 'a filha lê os estudos da mãe até a multiplicação (o atual daquele momento incluído)');
    // a mãe registra um encontro depois da multiplicação e muda o estudo atual, ainda sem uso, na mesma linha
    await ce.registrarEncontro('lider', ID, { data: '2026-10-13', presentes: ['lider'], visitantes: 0, estudo: S1 }, '2026-10-13', dia(13, 21));
    const mudado = await ce.salvarEstudo('lider', ID, { estudo: 'trecho', ref: 'Romanos 8.28-30', fonte: 'Escrito depois da multiplicação.', base: S2, combinado: 'Combinado de depois' }, opcoes(), dia(13, 22));
    checar(mudado.estudo.id === S2, 'a mãe mudou o S2 na mesma linha, depois da multiplicação');
    const r3 = await ce.salvarEstudo('lider', ID, { ...doDono, base: '' }, opcoes(), dia(14));
    const S3 = r3.estudo.id;
    const daMae = ce.estudosAnteriores('ana', filha.id, { de: 'mae' });
    checar(daMae.itens.map((x) => x.e.id).join() === S1 && await tentar(() => ce.estudoParaLer('ana', S2, filha.id)) === MSG_ESTUDO.naoAberto + '|404',
      'o estudo que a mãe mudou depois da multiplicação sai da filha (404): o texto já é de outro grupo');
    checar(daMae.itens[0].data === '2026-10-12' && ce.estudosAnteriores('caio', ID).itens.find((x) => x.e.id === S1).data === '2026-10-13',
      'na filha, a data do S1 é a do último encontro antes da multiplicação; na mãe, a do encontro de depois');
    checar(JSON.stringify(ce.dadosDoEstudo(filha, { membro: true }, dia(14)).daMae) === JSON.stringify({ titulo: 'Esperança', ate: '2026-10-12' }), 'o retrato da filha diz que há estudos da mãe, e até quando');
    const pelaFilha = ce.estudoParaLer('ana', S1);
    checar(pelaFilha.p.id === filha.id && pelaFilha.acesso.daMae && pelaFilha.dono.id === ID, 'sem a célula, quem saiu da mãe pela multiplicação lê pela filha');
    checar(await tentar(() => ce.estudoParaLer('ana', S1, ID)) === MSG_ESTUDO.naoAberto + '|404' && await tentar(() => ce.estudoParaLer('ana', S3)) === MSG_ESTUDO.naoAberto + '|404',
      'pela mãe (de onde saiu), 404; e o estudo que a mãe preparou depois, 404');
    const doNovoLider = ce.estudoParaLer('aux', S1, filha.id).acesso;
    checar(doNovoLider.ler && !doNovoLider.usarComoBase && !doNovoLider.presenca, 'o líder da filha lê o da mãe sem "Usar como base" e sem a presença');
    checar(await tentar(() => ce.registrarEncontro('aux', filha.id, { data: '2026-10-12', presentes: ['aux'], visitantes: 0, estudo: S1 }, '2026-10-12')) === MSG_ESTUDO.estudoDoRegistro + '|400',
      'o registro da filha não aceita um estudo da mãe');
  }

  // --- 14. o líder apaga a conta: os estudos e a ligação com os encontros ficam ---
  await ce.apagar('lider');
  {
    const lista = ce.estudosAnteriores('caio', ID);
    checar(lista.itens.some((x) => x.e.id === S1 && x.e.criadoPor === 'lider') && itemDoHistorico(lista.itens[0].e, { nomeDe: (u) => (ce.achar(u) ? nomes[u] : '@' + u) }).criadoPorNome === '@lider',
      'sem a conta do líder, a lista continua, com o @ de quem preparou');
    checar(p().encontros.find((x) => x.data === '2026-10-12').estudo === S1 && dataNoHistorico(ce.estudo(S1), p().encontros, ce.diaNaCelula(p())).data === '2026-10-13',
      'e os encontros continuam ligados aos estudos');
  }
  checar(erroDe(() => limparCombinado({ toString: () => 'x'.repeat(300) })) === MSG_ESTUDO.combinado + '|400', 'um combinado que não é texto também passa pelo teto');

  fecharBanco(arquivoDoBanco(pasta));
  rmSync(pasta, { recursive: true, force: true });
}
{
  // a política de privacidade conta o que a Fase 2 guarda e quem vê (docs/a-mesa-fase2.md, seção 7)
  const pol = readFileSync(join(AQUI, 'src', 'privacidade.html'), 'utf8');
  const historico = pol.slice(pol.indexOf('<ul class="historico">'));
  checar(historico.indexOf('<b>Versão 7, 15 de novembro de 2026.</b>') > -1
    && historico.indexOf('<b>Versão 7,') < historico.indexOf('<b>Ajuste da versão 6,'), 'a versão 7 (15 de novembro, o "leu hoje" que a pessoa tira da célula) segue no histórico, acima da 6');
  // R4.2: a lista de oração (docs/r4-celula.md): versão 8, a mais nova; contagem sem nomes, Respondidas, filtro
  checar(/<p class="atualizada">Versão 8 · atualizada em 19 de novembro de 2026<\/p>/.test(pol) && historico.indexOf('<b>Versão 8, 19 de novembro de 2026.</b>') > -1
    && historico.indexOf('<b>Versão 8,') < historico.indexOf('<b>Segundo ajuste da versão 7,'), 'a política está na versão 8 (19 de novembro, a lista de oração), a mais nova no histórico');
  checar(/<tr><td>Pedido de oração ou de ajuda<\/td><td>[^<]*só o número\. Ninguém vê quem está orando, nem você\.[^<]*Respondidas/.test(pol) && !/Quem orou e quem pode ajudar, só você vê/.test(pol),
    'o quadro de quem vê: "Estou orando" só como número, ninguém vê quem; o respondido em Respondidas');
  checar(/telefone, e-mail, link, @ de rede social, endereço/.test(pol) && /tirar um pedido sem esperar denúncia/.test(pol), 'a política conta o filtro dos pedidos e o "Tirar" de quem conduz');
  checar(historico.indexOf('<b>Ajuste da versão 8, 19 de novembro de 2026.</b>') > -1 && historico.indexOf('<b>Ajuste da versão 8,') < historico.indexOf('<b>Versão 8,')
    && /O QR do encontro, que só quem conduz a célula mostra, leva ao mesmo link e vale por 4 horas\./.test(pol), 'a política conta o QR do encontro, num ajuste da versão 8');
  checar(/<tr><td>Se leu hoje<\/td><td>[^<]*"Mostrar na célula se eu li hoje"[^<]*quem conduz a célula continua vendo/.test(pol),
    'o quadro de quem vê: o "leu hoje" sai da célula se a pessoa desligar, e quem conduz continua vendo');
  // R3.3: o calendário da célula, só números somados, no quadro de quem vê e no histórico
  checar(/<tr><td>Calendário da célula[^<]*<\/td><td>[^<]*só números somados da célula, sem nomes[^<]*Ninguém vê quanto você leu/.test(pol)
    && historico.indexOf('<b>Ajuste da versão 7, 15 de novembro de 2026.</b>') > -1 && historico.indexOf('<b>Ajuste da versão 7,') < historico.indexOf('<b>Versão 7,'),
  'a política conta o calendário da célula (números somados, sem nomes), num ajuste da versão 7');
  // R3.4: a retrospectiva: o ano da pessoa só para ela; o da célula somado e com 3 pessoas ou mais
  checar(/<tr><td>Retrospectiva de dezembro: "Seu ano na Palavra"<\/td><td>Só você\./.test(pol)
    && /<tr><td>Retrospectiva de dezembro: "O ano da célula"<\/td><td>[^<]*só números somados da célula, sem nomes[^<]*Com menos de 3 pessoas/.test(pol)
    && historico.indexOf('<b>Segundo ajuste da versão 7, 15 de novembro de 2026.</b>') > -1 && historico.indexOf('<b>Segundo ajuste da versão 7,') < historico.indexOf('<b>Ajuste da versão 7,'),
  'a política conta a retrospectiva (o seu ano só para você; o da célula somado, com 3 pessoas ou mais), num segundo ajuste da versão 7');
  checar(historico.indexOf('<b>Versão 6, 9 de novembro de 2026.</b>') > -1
    && historico.indexOf('<b>Ajuste da versão 6, 15 de novembro de 2026.</b>') > -1 && historico.indexOf('<b>Ajuste da versão 6,') < historico.indexOf('<b>Versão 6,')
    && historico.indexOf('<b>Versão 6,') < historico.indexOf('<b>Ajuste da versão 5,'), 'a versão 6 e o ajuste de 15 de novembro (dias com a Palavra) seguem no histórico, abaixo da 7');
  checar(/<tr><td>Se leu hoje<\/td><td>[^<]*visitantes da célula veem só quantas pessoas leram, sem nomes/.test(pol)
    && /<tr><td>Etapa de Minha caminhada<\/td><td>[^<]*só se você ligar "Quem conduz a minha célula vê"/.test(pol),
    'o quadro de quem vê: a visitante vê só o número de quem leu, e a etapa de Minha caminhada só vai para quem conduz se a pessoa ligar');
  checar(/conquistas e pontos, cartas e álbuns\)/.test(pol) && /as suas anotações e as suas cartas continuam guardadas/.test(pol)
    && historico.indexOf('<b>Ajuste da versão 5, 22 de outubro de 2026.</b>') > -1 && historico.indexOf('<b>Ajuste da versão 5,') < historico.indexOf('<b>Versão 5,'),
    'a política lista cartas e álbuns no progresso, diz que ficam ao zerar e tem o ajuste no histórico');
  checar(historico.indexOf('<b>Versão 5, 19 de outubro de 2026.</b>') > -1 && historico.indexOf('<b>Versão 5,') < historico.indexOf('<b>Versão 4, 18 de outubro de 2026.</b>')
    && historico.indexOf('<b>Versão 4,') < historico.indexOf('<b>Ajuste da versão 3'), 'o histórico tem a versão 5 e a 4, das mais novas para as mais antigas');
  checar(/<tr><td>O estudo da célula<\/td><td>[^<]*estudos anteriores, só quem faz parte da célula hoje, inclusive quem entrou depois[^<]*guardados antes desta versão ficam só para quem já fazia parte da célula[^<]*célula de origem preparados até a multiplicação, como estavam naquele momento/.test(pol),
    'o quadro de quem vê diz quem lê os estudos anteriores (os de antes desta versão, só quem já os via), inclusive na célula que nasceu de uma multiplicação');
  checar(/O lugar de cada anotação \([^)]*o estudo da célula\) fica sem criptografia/.test(pol) && /Junto com a presença fica qual estudo foi usado no encontro/.test(pol)
    && /mensagem pronta pelo WhatsApp do próprio celular\. O app não manda nada sozinho\./.test(pol) && /Acolhida, adoração e testemunho não ficam guardados nos estudos anteriores/.test(pol),
  'a política diz o lugar da anotação sem cifra, o estudo junto da presença, a mensagem a quem faltou e o que não vai para o histórico');
  checar(!/[\u2013\u2014]/.test(pol), 'a política não tem travessão nem meia-risca');
}

// =========================================================================
secao('próximos estudos: as regras da fila (estudos.mjs, docs/a-mesa-fila.md)');
// =========================================================================
// Uma célula de quinta (encontro = 4). Outubro de 2026: 22 e 29 são quintas, 25 é domingo.
{
  const Q = 4;
  const erroDe = (f) => { try { f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  const ids = (l) => (l || []).map((x) => x.id + '@' + x.data).join(' ');
  checar(FILA_MAX === 12, 'a fila tem até 12 estudos');
  // --- as datas ---
  checar(encontroDepois('2026-10-22', Q) === '2026-10-29' && encontroDepois('2026-10-25', Q) === '2026-10-29' && encontroDepois('2026-10-28', Q) === '2026-10-29'
    && encontroDepois('2026-10-29', Q) === '2026-11-05', 'encontroDepois(): a quinta seguinte, sem contar o próprio dia');
  checar(encontroDepois('2026-10-25', -1) === '2026-11-01' && encontroDepois('2026-12-28', 4) === '2026-12-31' && encontroDepois('2026-12-31', 4) === '2027-01-07' && encontroDepois('x', Q) === '',
    'encontroDepois(): sem dia marcado, uma semana depois; atravessa o ano; data inválida dá vazio');
  checar(limiteDaFila({ hoje: '2026-10-25', encontro: Q }) === '2026-10-29' && limiteDaFila({ hoje: '2026-10-29', encontro: Q }) === '2026-11-05'
    && limiteDaFila({ hoje: '2026-10-25', encontro: -1 }) === '2026-11-01', 'limiteDaFila(): o primeiro encontro depois de hoje (na própria quinta, já a seguinte)');
  checar(primeiraDataDaFila({ hoje: '2026-10-25', encontro: Q }) === '2026-10-29' && primeiraDataDaFila({ hoje: '2026-10-25', encontro: Q, atualEspera: true }) === '2026-11-05',
    'primeiraDataDaFila(): o próximo encontro; com o atual esperando o dele, o seguinte');
  checar(primeiraDataDaFila({ hoje: '2026-10-29', encontro: Q }) === '2026-10-29' && primeiraDataDaFila({ hoje: '2026-10-29', encontro: Q, ultimoEncontro: '2026-10-29' }) === '2026-11-05'
    && primeiraDataDaFila({ hoje: '2026-10-29', encontro: Q, ultimoEncontro: '2026-10-22' }) === '2026-10-29',
  'primeiraDataDaFila(): na quinta, a própria quinta, a não ser que o encontro de hoje já esteja registrado ("Não houve encontro" incluído)');
  checar(primeiraDataDaFila({ hoje: '2026-10-25', encontro: -1, atualEspera: true }) === '2026-11-01' && primeiraDataDaFila({ hoje: 'x', encontro: Q }) === '',
    'primeiraDataDaFila(): sem dia marcado, uma semana depois de hoje');
  const ctx = { hoje: '2026-10-25', encontro: Q, atualEspera: true };
  checar(proximaDataDaFila([], ctx) === '2026-11-05' && proximaDataDaFila([{ id: 'a', data: '2026-11-05' }], ctx) === '2026-11-12'
    && proximaDataDaFila([{ id: 'a', data: '2026-11-19' }, { id: 'b', data: '2026-11-05' }], ctx) === '2026-11-26'
    && proximaDataDaFila([{ id: 'a', data: '2026-10-15' }], ctx) === '2026-11-05', 'proximaDataDaFila(): depois do último da fila; com a fila vazia ou só com datas passadas, a primeira data livre');
  // --- encaixar, reordenar, ajustar ---
  const fila = [{ id: 'b', data: '2026-11-12' }, { id: 'a', data: '2026-11-05' }, { id: 'c', data: '2026-12-03' }];
  checar(ids(encaixarNaFila(fila, { id: 'n', data: '2026-11-19' }, Q)) === 'a@2026-11-05 b@2026-11-12 n@2026-11-19 c@2026-12-03', 'encaixarNaFila(): numa data livre, o estudo entra no meio, e nada muda');
  checar(ids(encaixarNaFila(fila, { id: 'n', data: '2026-11-05' }, Q)) === 'n@2026-11-05 a@2026-11-12 b@2026-11-19 c@2026-12-03',
    'encaixarNaFila(): numa data ocupada, ela e as seguintes passam para os encontros seguintes; a que já fica depois (3/12) não muda');
  checar(ids(encaixarNaFila(fila, { id: 'c', data: '2026-11-05' }, Q)) === 'c@2026-11-05 a@2026-11-12 b@2026-11-19' && ids(encaixarNaFila(fila, { id: 'a', data: '2026-11-26' }, Q)) === 'b@2026-11-12 a@2026-11-26 c@2026-12-03',
    'encaixarNaFila(): mudar a data de um da fila tira ele do lugar antigo');
  checar(ids(reordenarFila(fila, ['b', 'c', 'a'])) === 'b@2026-11-05 c@2026-11-12 a@2026-12-03', 'reordenarFila(): os estudos trocam de lugar e as datas ficam onde estavam');
  checar(reordenarFila(fila, ['a', 'b']) === null && reordenarFila(fila, ['a', 'b', 'b']) === null && reordenarFila(fila, ['a', 'b', 'x']) === null && reordenarFila(fila, 'abc') === null,
    'reordenarFila(): a lista que não é a fila de agora (faltou, repetiu ou sobrou) dá null');
  checar(ids(ajustarDatasDaFila(fila, '2026-10-29', Q)) === 'a@2026-10-29 b@2026-11-05 c@2026-11-12' && ajustarDatasDaFila([], '2026-10-29', Q).length === 0,
    'ajustarDatasDaFila(): a fila inteira, na mesma ordem, um estudo por encontro');
  checar(limparDataDaFila(' 2026-10-25 ', '2026-10-25') === '2026-10-25' && limparDataDaFila('2027-10-26', '2026-10-25') === '2027-10-26'
    && erroDe(() => limparDataDaFila('2026-10-24', '2026-10-25')) === MSG_ESTUDO.dataDaFila + '|400' && erroDe(() => limparDataDaFila('2027-10-27', '2026-10-25')) === MSG_ESTUDO.dataDaFila + '|400'
    && erroDe(() => limparDataDaFila('2026-02-30', '2026-01-01')) === MSG_ESTUDO.dataDaFila + '|400' && erroDe(() => limparDataDaFila(undefined, '2026-10-25')) === MSG_ESTUDO.dataDaFila + '|400',
  'limparDataDaFila(): de hoje até um ano à frente, só dia que existe; "' + MSG_ESTUDO.dataDaFila + '"');
  // --- já teve o encontro dele, contra estudoUsado ---
  const A = { id: 'eA', criadoEm: '2026-10-20T12:00:00.000Z' };
  const teve = (hoje, encontros, encontro = Q) => jaTeveEncontro({ id: A.id, criadoEm: A.criadoEm, nasceu: '2026-10-20', hoje, encontro, encontros });
  const usado = (hoje, encontros, encontro = Q) => estudoUsado({ id: A.id, criadoEm: A.criadoEm, nasceu: '2026-10-20', hoje, encontro, encontros });
  checar(!teve('2026-10-22', []) && teve('2026-10-23', []) && usado('2026-10-23', []), 'jaTeveEncontro(): a quinta que passou sem registro conta (quem conduz esqueceu de registrar), como em estudoUsado; a própria quinta ainda não');
  checar(teve('2026-10-22', [{ data: '2026-10-22', estudo: 'eA', em: '2026-10-22T23:00:00Z' }]), 'jaTeveEncontro(): o encontro ligado a ele conta na hora');
  const sem = [{ data: '2026-10-22', semEncontro: true, estudo: '' }];
  checar(!teve('2026-10-23', sem) && usado('2026-10-23', sem) && teve('2026-10-30', sem), 'jaTeveEncontro(): a quinta com "Não houve encontro" não conta (estudoUsado conta); a quinta seguinte, sem registro, conta');
  const outro = [{ data: '2026-10-22', estudo: '-', em: '2026-10-22T23:00:00Z' }];
  checar(!teve('2026-10-23', outro) && !teve('2026-10-23', [{ data: '2026-10-22', estudo: 'eZ', em: '2026-10-22T23:00:00Z' }]), 'jaTeveEncontro(): a quinta feita com outro estudo (de fora do app ou outro id) não conta');
  checar(teve('2026-10-23', [{ data: '2026-10-21', estudo: '', em: '2026-10-21T23:00:00Z' }]) && !teve('2026-10-21', [{ data: '2026-10-19', estudo: '', em: '2026-10-19T23:00:00Z' }]),
    'jaTeveEncontro(): o registro sem estudo de um app antigo, feito depois que ele entrou, conta; o de antes, não');
  checar(!teve('2026-10-30', [], -1) && teve('2026-10-23', [{ data: '2026-10-22', estudo: 'eA', em: '2026-10-22T23:00:00Z' }], -1) && !jaTeveEncontro({ id: 'eA', nasceu: '', hoje: '2026-10-30' }),
    'jaTeveEncontro(): sem dia marcado, só o encontro registrado; sem data que se leia, não');
  // --- devePromover ---
  const diaSP = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const B = { id: 'eB', agendadoPara: '2026-10-29' };
  const pode = (hoje, extra = {}) => devePromover({ atual: A, cabeca: B, hoje, encontro: Q, encontros: [], diaDe: diaSP, ...extra });
  checar(!pode('2026-10-21') && !pode('2026-10-22') && pode('2026-10-23'), 'devePromover(): o atual de 22/10 ainda espera o encontro dele; na sexta, com a quinta passada, B (29/10) entra');
  const hojeReg = [{ data: '2026-10-22', estudo: 'eA', em: '2026-10-22T20:00:00Z' }];
  checar(!pode('2026-10-22', { encontros: hojeReg }) && pode('2026-10-23', { encontros: hojeReg }),
    'devePromover(): registrado o encontro de hoje com o atual, B espera o dia acabar (a célula ainda pode estar reunida); no dia seguinte, entra');
  checar(pode('2026-10-24', { encontros: [{ data: '2026-10-22', estudo: 'eA', em: '2026-10-24T13:00:00Z' }] }) && jaTeveEncontro({ id: 'eA', criadoEm: A.criadoEm, nasceu: '2026-10-20', hoje: '2026-10-22', encontro: Q, encontros: hojeReg }),
    'devePromover(): o encontro de um dia que já acabou, registrado depois, deixa B entrar na hora; jaTeveEncontro() sem diaAcabou ainda conta o de hoje');
  checar(!pode('2026-10-29', { encontros: sem }) && !pode('2026-10-23', { encontros: outro }) && pode('2026-10-30', { encontros: sem }),
    'devePromover(): a semana sem encontro e a feita com outro estudo seguram a fila; passada a quinta seguinte, a fila segue');
  checar(!pode('2026-10-23', { cabeca: { id: 'eB', agendadoPara: '2026-11-05' } }) && pode('2026-10-30', { cabeca: { id: 'eB', agendadoPara: '2026-11-05' } }),
    'devePromover(): o primeiro da fila só entra se for do próximo encontro (5/11 espera até a sexta, 30/10)');
  checar(pode('2026-10-23', { atual: null }) && !pode('2026-10-21', { atual: null }) && !pode('2026-10-23', { atual: null, cabeca: { id: 'eB', agendadoPara: '2026-11-05' } }) && !pode('2026-10-23', { cabeca: null }),
    'devePromover(): sem estudo atual, o primeiro do próximo encontro entra logo; sem fila, nada');
  checar(pode('2026-11-06', { cabeca: { id: 'eB', agendadoPara: '2026-10-29' } }), 'devePromover(): a data que já passou também serve');
  // --- quem lê um estudo da fila ---
  const P = { id: 'P', estudoId: 'eA' };
  const naFila = { id: 'eF', proposito: 'P', agendadoPara: '2026-10-29', criadoEm: '2026-10-20T12:00:00.000Z', atualAte: '' };
  const le = (quem, p = P) => { const r = acessoAoEstudo(naFila, p, { diaDe: diaSP, ...quem }); return r.ler ? 'ler' + (r.fila ? ' fila' : '') + (r.usarComoBase ? ' base' : '') + (r.presenca ? ' presenca' : '') : r.codigo; };
  checar(le({ ativo: true, conduz: true, lidera: true }) === 'ler fila' && le({ ativo: true, conduz: true, papel: 'auxiliar' }) === 'ler fila',
    'acessoAoEstudo(): o líder e o auxiliar leem o estudo da fila (sem presença e sem "Usar como base")');
  checar(le({ ativo: true }) === 404 && le({ ativo: true, papel: 'visitante' }) === 404 && le({ ativo: false, conduz: true }) === 404
    && le({ ativo: true, conduz: true }, { id: 'F', mae: 'P', multiplicadaEm: '2026-10-25' }) === 404,
  'acessoAoEstudo(): o membro, a visitante, quem saiu e a filha recebem 404, nunca 403: não descobrem que o estudo existe');
  checar(estudoDaLinha({ id: 'x', tipo: 'blocos', agendado_para: '2026-10-29', preparado_em: '2026-10-01T10:00:00.000Z' }).agendadoPara === '2026-10-29'
    && estudoDaLinha({ id: 'x', tipo: 'blocos' }).agendadoPara === '' && estudoDaLinha({ id: 'x', tipo: 'blocos', preparado_em: 'z' }).preparadoEm === 'z',
  'estudoDaLinha(): lê agendado_para e preparado_em (vazios fora da fila)');
  const item = itemDaFila({ id: 'eF', tipo: 'semana', titulo: 'x', refs: ['Efésios 6.12'], agendadoPara: '2026-10-29', criadoPor: 'marcos', criadoEm: '2026-10-20T12:00:00.000Z', fonte: 'segredo', blocos: [{ t: 'texto' }] },
    { nomeDe: () => 'Marcos' });
  checar(JSON.stringify(item) === JSON.stringify({ id: 'eF', tipo: 'semana', titulo: '', refs: ['Efésios 6.12'], data: '2026-10-29', criadoPor: 'marcos', criadoPorNome: 'Marcos', editadoEm: '' }),
    'itemDaFila(): só o que a lista mostra (sem fonte nem partes), com o título da lista');
}

// =========================================================================
secao('próximos estudos: a fila nas contas (agendar, mexer, promover, docs/a-mesa-fila.md)');
// =========================================================================
// Uma célula de quinta: Marcos (líder), Paulo (auxiliar), Ana (membro), Vera (visitante) e, de fora,
// Otto, líder de outra célula. As datas vêm como parâmetro: quando(dia, hora) é aquele dia de 2026
// àquela hora de Brasília. Outubro e novembro: 22, 29, 5 e 12 são quintas.
{
  const C = ctxEstudo.window.CC;
  const tentar = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + e.codigo + (e.precisaConfirmar ? '|confirmar' : ''); } };
  const contagens = Object.fromEntries(TRADUCOES.map((t) => {
    const b = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', t + '.json'), 'utf8'));
    return [t, Object.fromEntries(Object.entries(b.livros).map(([l, caps]) => [l, caps.map((v) => (v || []).length)]))];
  }));
  const opcoes = { regras: C, livros: [...LIVROS], capitulos: capitulosDoPlano, versiculos: (t) => (livro, cap) => ((contagens[t] || {})[livro] || [])[cap - 1] || 0 };
  const quando = (dm, h = 9) => new Date(Date.parse('2026-' + dm + 'T00:00:00Z') + (h + 3) * 3600000);
  const texto = (titulo, ref = 'João 3.16') => titulo + '\nUm parágrafo para conversar sobre o texto.\n' + ref;
  const estudo = (titulo, extra = {}) => ({ estudo: 'blocos', fonte: texto(titulo), traducao: 'nbv', ...extra });

  const pasta = mkdtempSync(join(tmpdir(), 'cc-teste-fila-'));
  let ce = await new Contas(join(pasta, 'contas.json')).carregar();
  const nomes = { lider: 'Marcos', aux: 'Paulo', ana: 'Ana', vera: 'Vera', outro: 'Otto' };
  for (const [u, nome] of Object.entries(nomes)) await ce.criar({ usuario: u, senha: '12345678', nome, email: u + '@x.com', nascimento: '1990-01-01', consentimento: true });
  const ID = (await ce.criarCelula('lider', { titulo: 'Esperança' }, '2026-10-01')).id;
  const tok = ce.gerarLinkCelula('lider', ID, assinar).token;
  for (const u of ['aux', 'ana']) await ce.entrarNaCelula(u, tok, assinar, '2026-10-01');
  await ce.entrarNaCelula('vera', tok, assinar, '2026-10-01', Date.now(), { visitante: true });
  await ce.definirAuxiliar('lider', ID, 'aux', true);
  await ce.definirEncontro('lider', ID, 4);
  const OUTRA = (await ce.criarCelula('outro', { titulo: 'Outra' }, '2026-10-01')).id;
  const p = () => ce.proposito(ID);
  // B12: a hora e o lugar do encontro são opcionais; sem o campo (o app antigo), ficam como estavam
  {
    await ce.definirEncontro('lider', ID, 4, { hora: '19:30', lugar: '  Casa   da Ana ' });
    checar(p().encontroHora === '19:30' && p().encontroLugar === 'Casa da Ana', 'o encontro guarda a hora e o lugar (uma linha, sem espaço sobrando)');
    await ce.definirEncontro('lider', ID, 4);
    checar(p().encontroHora === '19:30' && p().encontroLugar === 'Casa da Ana', 'marcar o dia sem os campos não apaga a hora nem o lugar');
    const falha = async (extra) => { try { await ce.definirEncontro('lider', ID, 4, extra); return false; } catch { return true; } };
    checar(await falha({ hora: '25:00' }) && await falha({ hora: '7h' }) && await falha({ lugar: 'x'.repeat(81) }), 'hora que não existe e lugar com mais de 80 letras são recusados');
    ce = await new Contas(join(pasta, 'contas.json')).carregar();
    checar(p().encontroHora === '19:30' && p().encontroLugar === 'Casa da Ana', 'a hora e o lugar voltam do banco');
    await ce.definirEncontro('lider', ID, 4, { hora: '', lugar: '' });
    checar(p().encontroHora === '' && p().encontroLugar === '', 'e podem ser apagados');
  }
  // B21: "Entrei numa célula" já vem com a data da entrada para quem é membro; visitante não
  {
    checar(ce.marcosDe('ana').celula === '2026-10-01' && ce.marcosDe('lider').celula === '2026-10-01' && !ce.marcosDe('vera').celula,
      'quem é membro da célula já tem o marco "Entrei numa célula", com a data da entrada; a visitante não');
    await ce.definirMarco('ana', 'celula', '2025-03-09');
    checar(ce.marcosDe('ana').celula === '2025-03-09' && !ce.achar('lider').marcos?.celula, 'a data que a pessoa marcou vale, e nada é gravado por ela');
    await ce.definirMarco('ana', 'celula', '');
  }
  const fila = () => ce.filaDe(ID).map((x) => x.titulo + '@' + x.agendadoPara).join(' ');
  const linha = (id) => ce.banco().prepare('SELECT * FROM celula_estudos WHERE id = ?').get(id);

  // --- agendar ---
  const A = (await ce.salvarEstudo('lider', ID, estudo('Estudo A', { testemunho: 'Orem pelo Jonas.' }), opcoes, quando('10-20'))).estudo.id;
  const rB = await ce.salvarEstudo('lider', ID, estudo('Estudo B', { agendar: true, combinado: 'Ligar para alguém.', testemunho: 'Não grava.' }), opcoes, quando('10-21'));
  const B = rB.estudo.id;
  checar(rB.agendado === '2026-10-29' && p().estudoId === A && linha(B).agendado_para === '2026-10-29' && rB.estudo.combinado === 'Ligar para alguém.',
    'agendar: sem data, o estudo vai para o encontro depois do do atual (29/10), e o atual continua o mesmo');
  checar(p().estudoTestemunho === 'Orem pelo Jonas.' && !rB.promovido, 'agendar não mexe em acolhida, adoração e testemunho da célula, e nada entra na célula');
  const D1 = (await ce.salvarEstudo('lider', ID, estudo('Estudo C', { agendar: true }), opcoes, quando('10-21', 10))).estudo.id;
  checar(fila() === 'Estudo B@2026-10-29 Estudo C@2026-11-05', 'o segundo vai para o encontro seguinte (5/11)');
  const daFila = ce.dadosDaFila(p(), quando('10-21', 11));
  checar(daFila.itens.length === 2 && daFila.proxima === '2026-11-12' && daFila.primeira === '2026-10-29', 'dadosDaFila(): os estudos, a próxima data (12/11) e a primeira livre (29/10)');
  checar(await tentar(() => ce.salvarEstudo('lider', ID, estudo('X', { agendar: true, data: '2026-10-20' }), opcoes, quando('10-21'))) === MSG_ESTUDO.dataDaFila + '|400',
    'agendar para um dia que já passou dá 400');

  // --- quem pode ---
  for (const u of ['aux', 'ana', 'vera', 'outro']) {
    checar(await tentar(() => ce.salvarEstudo(u, ID, estudo('Do ' + u, { agendar: true }), opcoes, quando('10-21'))) === MSG_ESTUDO.soLider + '|403'
      && await tentar(() => ce.reordenarAFila(u, ID, [D1, B], quando('10-21'))) === MSG_ESTUDO.soLider + '|403'
      && await tentar(() => ce.tirarDaFila(u, ID, B, quando('10-21'))) === MSG_ESTUDO.soLider + '|403'
      && await tentar(() => ce.usarDaFila(u, ID, B, true, quando('10-21'))) === MSG_ESTUDO.soLider + '|403'
      && await tentar(() => ce.mudarDataNaFila(u, ID, B, '2026-11-19', quando('10-21'))) === MSG_ESTUDO.soLider + '|403'
      && await tentar(() => ce.ajustarAFila(u, ID, quando('10-21'))) === MSG_ESTUDO.soLider + '|403',
    'só o líder mexe na fila: ' + u + ' recebe 403 em agendar, reordenar, tirar, usar, mudar a data e ajustar');
  }
  checar(fila() === 'Estudo B@2026-10-29 Estudo C@2026-11-05', 'as recusas não mudaram a fila');
  checar(ce.estudoParaLer('aux', B, ID).acesso.fila && ce.estudoParaLer('lider', B).acesso.fila, 'o líder e o auxiliar abrem um estudo da fila');
  checar(await tentar(() => ce.estudoParaLer('ana', B, ID)) === MSG_ESTUDO.naoAberto + '|404' && await tentar(() => ce.estudoParaLer('vera', B)) === MSG_ESTUDO.naoAberto + '|404'
    && await tentar(() => ce.estudoParaLer('outro', B)) === MSG_ESTUDO.naoAberto + '|404', 'o membro, a visitante e quem é de fora recebem 404 num estudo da fila');
  checar(!ce.estudosAnteriores('ana', ID).itens.length && !ce.dadosDoEstudo(p(), { membro: true, eu: 'ana' }, quando('10-21')).temAnteriores,
    'a fila não entra em Estudos anteriores');
  const reg = ce.dadosDoEstudo(p(), { conduz: true, hoje: '2026-10-21' }, quando('10-21')).registro;
  checar(reg.estudos.map((x) => x.id).join() === A && reg.dias.every((d) => d.padrao === A || d.padrao === ''), 'a folha de registro e o estudo de cada dia não veem a fila');
  checar(await tentar(() => ce.registrarEncontro('lider', ID, { data: '2026-10-21', presentes: [], visitantes: 0, estudo: B }, '2026-10-21', quando('10-21'))) === MSG_ESTUDO.estudoDoRegistro + '|400',
    'o registro não aceita um estudo da fila');

  // --- reordenar, mudar a data, ajustar ---
  await ce.reordenarAFila('lider', ID, [D1, B], quando('10-21'));
  checar(fila() === 'Estudo C@2026-10-29 Estudo B@2026-11-05', 'reordenar: os estudos trocam de lugar e as datas ficam');
  checar(await tentar(() => ce.reordenarAFila('lider', ID, [B], quando('10-21'))) === MSG_ESTUDO.filaMudou + '|409', 'reordenar com uma fila velha (outro aparelho) dá 409');
  await ce.mudarDataNaFila('lider', ID, B, '2026-10-29', quando('10-21'));
  checar(fila() === 'Estudo B@2026-10-29 Estudo C@2026-11-05', 'mudar a data para a de outro estudo empurra esse para o encontro seguinte');
  await ce.mudarDataNaFila('lider', ID, D1, '2026-11-19', quando('10-21'));
  checar(fila() === 'Estudo B@2026-10-29 Estudo C@2026-11-19', 'mudar a data para um dia livre só muda aquele');
  checar(await tentar(() => ce.mudarDataNaFila('lider', ID, A, '2026-11-26', quando('10-21'))) === MSG_ESTUDO.foraDaFila + '|404', 'o estudo atual não é da fila: 404');
  await ce.ajustarAFila('lider', ID, quando('10-21'));
  checar(fila() === 'Estudo B@2026-10-29 Estudo C@2026-11-05', 'ajustar as datas: um por encontro, a partir da primeira data livre');

  // --- mudar um estudo da fila ---
  const mB = await ce.salvarEstudo('lider', ID, estudo('Estudo B mudado', { base: B, baseEm: '' }), opcoes, quando('10-21', 12));
  checar(mB.estudo.id === B && mB.agendado === '2026-10-29' && linha(B).titulo === 'Estudo B mudado' && linha(B).agendado_para === '2026-10-29' && p().estudoId === A
    && linha(B).combinado === 'Ligar para alguém.', 'mudar um estudo da fila: a mesma linha, que continua na fila, na mesma data, com o combinado de antes');
  checar(await tentar(() => ce.salvarEstudo('lider', ID, estudo('Velho', { base: B, baseEm: '' }), opcoes, quando('10-21', 13))) === MSG_ESTUDO.estudoMudou + '|409',
    'mudar com a versão velha (o rascunho de outro aparelho) dá 409, e nada muda');
  checar(linha(B).titulo === 'Estudo B mudado', 'a versão salva ficou');

  // --- a promoção pelo dia ---
  checar(ce.promoverDaFila(p(), quando('10-22', 20)) === null && p().estudoId === A, 'na quinta do encontro do atual, ainda nada entra');
  const B0 = linha(B).criado_em;
  const entrou = ce.promoverDaFila(p(), quando('10-23', 8));
  checar(entrou && entrou.id === B && p().estudoId === B && linha(B).agendado_para === '' && linha(B).criado_em === quando('10-23', 8).toISOString() && linha(B).preparado_em === B0,
    'na sexta, sem registro, a quinta passou: B entra, com criado_em de agora e preparado_em de quando foi escrito');
  checar(ce.estudo(A).atualAte === quando('10-23', 8).toISOString() && p().estudoTestemunho === '' && ce.estudosAnteriores('ana', ID).itens.map((x) => x.e.id).join() === A,
    'A vai para Estudos anteriores, e acolhida, adoração e testemunho voltam às sugestões');
  checar(ce.promoverDaFila(p(), quando('10-23', 9)) === null && fila() === 'Estudo C@2026-11-05', 'um por vez: C espera B ter o encontro dele');

  // --- a promoção pelo registro ---
  const r29 = await ce.registrarEncontro('lider', ID, { data: '2026-10-29', presentes: ['lider', 'ana'], visitantes: 0, estudo: B }, '2026-10-29', quando('10-29', 21));
  checar(!r29.promovido && r29.amanha && r29.amanha.id === D1 && p().estudoId === B && ce.promoverDaFila(p(), quando('10-29', 23)) === null && p().estudoId === B,
    'registrado o encontro de hoje com B, C não entra no meio do encontro: a resposta diz que ele entra amanhã');
  checar(ce.promoverDaFila(p(), quando('10-30', 8)).id === D1 && p().estudoId === D1 && !ce.filaDe(ID).length, 'no dia seguinte, na primeira leitura, C entra');

  // --- a semana sem encontro segura a fila ---
  const E = (await ce.salvarEstudo('lider', ID, estudo('Estudo E', { agendar: true }), opcoes, quando('10-30', 9))).estudo.id;
  checar(fila() === 'Estudo E@2026-11-12', 'com C esperando o encontro dele (5/11), o novo vai para 12/11');
  await ce.registrarEncontro('lider', ID, { data: '2026-11-05', semEncontro: true, presentes: [], visitantes: 0 }, '2026-11-05', quando('11-05', 21));
  checar(ce.promoverDaFila(p(), quando('11-06', 8)) === null && p().estudoId === D1, 'com "Não houve encontro" em 5/11, C não teve o encontro dele, e E espera');
  checar(ce.promoverDaFila(p(), quando('11-13', 8)) && p().estudoId === E, 'passada a quinta seguinte (12/11) sem registro, E entra');

  // --- usar agora e tirar o estudo ---
  const F = (await ce.salvarEstudo('lider', ID, estudo('Estudo F', { agendar: true, data: '2026-12-03' }), opcoes, quando('11-13', 9))).estudo.id;
  checar(await tentar(() => ce.usarDaFila('lider', ID, F, false, quando('11-13', 10))) === MSG_ESTUDO.confirmarUsar + '|409|confirmar' && p().estudoId === E,
    '"Usar agora" por cima de um atual sem uso pede confirmação (409), e nada muda');
  const usado = await ce.usarDaFila('lider', ID, F, true, quando('11-13', 10));
  checar(usado.promovido.id === F && p().estudoId === F && ce.estudo(E).atualAte !== '', 'confirmado, F entra, e E vai para Estudos anteriores');
  const G = (await ce.salvarEstudo('lider', ID, estudo('Estudo G', { agendar: true, data: '2026-11-19' }), opcoes, quando('11-13', 11))).estudo.id;
  const tirado = await ce.salvarEstudo('lider', ID, { estudo: '' }, opcoes, quando('11-13', 12));
  checar(tirado.promovido && tirado.promovido.id === G && p().estudoId === G, '"Tirar o estudo": sem estudo atual, o primeiro da fila, do próximo encontro, entra');

  // --- dividir: as partes seguintes na fila ---
  const H = (await ce.salvarEstudo('lider', ID, estudo('Estudo H', { agendar: true }), opcoes, quando('11-13', 13))).estudo.id;
  checar(fila() === 'Estudo H@2026-11-26', 'H, agendado, vai para 26/11 (G espera o de 19/11)');
  const antesDeDividir = ce.dadosDaFila(p(), quando('11-13', 14)).depoisDoAtual;
  const dividido = await ce.salvarEstudo('lider', ID, estudo('Longo (parte 1)', { seguintes: [texto('Longo (parte 2)'), texto('Longo (parte 3)', 'Romanos 8.28')] }), opcoes, quando('11-13', 14));
  checar(p().estudoId === dividido.estudo.id && fila() === 'Longo (parte 2)@2026-11-26 Longo (parte 3)@2026-12-03 Estudo H@2026-12-10',
    'dividido e usado agora: as partes 2 e 3 entram na fila logo depois, e H é empurrado');
  checar(antesDeDividir === '2026-11-26' && dividido.datasDasPartes.join() === '2026-11-26,2026-12-03',
    'UX4.3: antes de salvar, depoisDoAtual já dá a data da parte 2 (26/11), e o salvar devolve a data de cada parte');
  checar(await tentar(() => ce.salvarEstudo('lider', ID, estudo('Outro (parte 1)', { seguintes: [Array.from({ length: 17 }, (_, i) => (i ? 'Salmos 119.' + i : 'Outro (parte 2)')).join('\n')] }), opcoes, quando('11-13', 15)))
    === 'na parte 2: ' + MSG_ESTUDO.cartoes + '|400' && ce.estudo(p().estudoId).titulo === 'Longo (parte 1)', 'uma parte acima dos tetos recusa o pedido inteiro, e nada muda');
  const ag = await ce.salvarEstudo('lider', ID, estudo('Agendado (parte 1)', { agendar: true, data: '2026-12-03', seguintes: [texto('Agendado (parte 2)')] }), opcoes, quando('11-13', 16));
  checar(ag.agendado === '2026-12-03' && fila() === 'Longo (parte 2)@2026-11-26 Agendado (parte 1)@2026-12-03 Agendado (parte 2)@2026-12-10 Longo (parte 3)@2026-12-17 Estudo H@2026-12-24',
    'agendado e dividido: a parte 2 vai para o encontro seguinte ao da parte 1, empurrando o resto');
  checar(ag.datasDasPartes.join() === '2026-12-10', 'UX4.3: agendado e dividido, o salvar devolve a data da parte 2 (10/12)');

  // --- as partes do celular ---
  const r5 = await ce.porPartesNaFila('lider', ID, [{ fonte: texto('Do celular (parte 2)'), traducao: 'blivre' }], opcoes, quando('11-13', 17));
  checar(r5.fila[0].titulo === 'Do celular (parte 2)' && r5.fila[0].agendadoPara === '2026-11-26' && r5.fila[0].traducao === 'blivre' && r5.fila.length === 6,
    'as partes guardadas no celular entram logo depois do encontro do atual, com a tradução delas');
  checar((await tentar(() => ce.porPartesNaFila('lider', ID, [{ fonte: '' }], opcoes, quando('11-13', 18)))).startsWith('na parte 2: ')
    && await tentar(() => ce.porPartesNaFila('aux', ID, [{ fonte: texto('X') }], opcoes, quando('11-13', 18))) === MSG_ESTUDO.soLider + '|403', 'a parte recusada diz qual; o auxiliar recebe 403');

  // --- a fila cheia ---
  for (let i = ce.filaDe(ID).length; i < FILA_MAX; i++) await ce.salvarEstudo('lider', ID, estudo('Mais ' + i, { agendar: true }), opcoes, quando('11-13', 19));
  checar(ce.filaDe(ID).length === FILA_MAX && await tentar(() => ce.salvarEstudo('lider', ID, estudo('Demais', { agendar: true }), opcoes, quando('11-13', 20))) === MSG_ESTUDO.filaCheia + '|400',
    'a fila tem até 12 estudos: o 13º dá 400');
  await ce.tirarDaFila('lider', ID, H, quando('11-13', 20));
  checar(ce.filaDe(ID).length === FILA_MAX - 1 && !linha(H) && await tentar(() => ce.tirarDaFila('lider', ID, H, quando('11-13', 20))) === MSG_ESTUDO.foraDaFila + '|404',
    'tirar da fila apaga a linha; tirar de novo dá 404');

  // --- quem sai e quem apaga a conta leva a fila ---
  const doOtto = (await ce.salvarEstudo('outro', OUTRA, estudo('Do Otto'), opcoes, quando('11-13'))).estudo.id;
  const naFilaDoOtto = (await ce.salvarEstudo('outro', OUTRA, estudo('Fila do Otto', { agendar: true }), opcoes, quando('11-13'))).estudo.id;
  await ce.apagar('outro');
  checar(!linha(naFilaDoOtto) && !!linha(doOtto), 'a conta apagada leva a fila dela; o estudo publicado fica com o @');
  await ce.sairDoProposito('lider', ID, '2026-11-13');
  checar(!ce.filaDe(ID).length && ce.estudo(p().estudoId).criadoPor === 'lider', 'o líder que sai leva a fila da célula; o atual fica');

  fecharBanco(arquivoDoBanco(pasta));
  rmSync(pasta, { recursive: true, force: true });
}

// =========================================================================
secao('colocar um estudo na célula direto no banco (ferramentas/colocar-estudo.mjs)');
// =========================================================================
// A ferramenta do dono grava pelo mesmo Contas.salvarEstudo e com as mesmas opções do servidor
// (regras-app.mjs), com o pedido que o preparo manda num estudo novo. Aqui as funções puras dela e
// o caminho inteiro numa pasta de ensaio, sem o servidor.
{
  const F = await import('./ferramentas/colocar-estudo.mjs');
  const { carregarRegrasDoApp } = await import('./regras-app.mjs');
  const R = F.carregarRegras(AQUI);
  const OIA = R.regras.estudoRegras.PERGUNTAS_OIA;
  const reflexao244 = D.reflexoes['244'][0];

  // --- a linha de comando ---
  const args = (...x) => JSON.stringify(F.lerArgumentos(x));
  checar(args('@maarcos_e') === JSON.stringify({ usuario: '@maarcos_e', celula: '', arquivo: '', sim: false, ajuda: false })
    && F.lerArgumentos(['maarcos_e', '--celula', 'p1', '--arquivo=a.txt', '--sim']).celula === 'p1'
    && F.lerArgumentos(['maarcos_e', '--celula=p1', '--arquivo', 'a.txt']).arquivo === 'a.txt' && F.lerArgumentos(['x', '--sim']).sim === true,
  'a linha de comando: o @, --celula e --arquivo (com espaço ou =) e --sim');
  checar(!!F.lerArgumentos([]).erro && !!F.lerArgumentos(['a', 'b']).erro && !!F.lerArgumentos(['a', '--celula']).erro
    && !!F.lerArgumentos(['a', '--celula', '--sim']).erro && !!F.lerArgumentos(['a', '--rapido']).erro && F.lerArgumentos(['--ajuda']).ajuda === true,
  'sem o @, com dois @, sem o valor de --celula ou com uma opção que não existe: erro, e nada roda');

  // --- quais células ---
  const cel = (id, titulo, criadoPor, membros, extra = {}) => ({ id, titulo, celula: true, criadoPor, membros: membros.map(([usuario, estado]) => ({ usuario, estado })), encerradoEm: '', ...extra });
  const propositos = [
    cel('c2', 'Vida', 'marcos', [['marcos', 'ativo']]),
    cel('c1', 'Esperança', 'marcos', [['marcos', 'ativo'], ['ana', 'ativo']]),
    cel('c3', 'Encerrada', 'marcos', [['marcos', 'ativo']], { encerradoEm: '2026-10-01' }),
    cel('c4', 'Saiu', 'marcos', [['marcos', 'saiu']]),
    cel('c5', 'Da Ana', 'ana', [['ana', 'ativo'], ['marcos', 'ativo']]),
    { ...cel('g1', 'Grupo de leitura', 'marcos', [['marcos', 'ativo']]), celula: false },
  ];
  checar(JSON.stringify(F.celulasQueLidera(propositos, '@Marcos')) === JSON.stringify([{ id: 'c1', titulo: 'Esperança' }, { id: 'c2', titulo: 'Vida' }]),
    'as células que a pessoa lidera: só as abertas que ela criou e em que continua, em ordem de título (não a de que só é membro, nem grupo)');
  checar(F.escolherCelula([], '').motivo === 'nenhuma' && F.escolherCelula([], 'c1').motivo === 'nenhuma'
    && F.escolherCelula([{ id: 'c1' }, { id: 'c2' }], '').motivo === 'varias' && F.escolherCelula([{ id: 'c1' }], 'c9').motivo === 'outra'
    && F.escolherCelula([{ id: 'c1' }], '').celula.id === 'c1' && F.escolherCelula([{ id: 'c1' }, { id: 'c2' }], 'c2').celula.id === 'c2',
  'a escolha: sem célula, nenhuma; várias sem --celula, para; --celula de outra, para; uma só, ela');

  // --- as perguntas marcadas de saída ---
  const g = (titulo, perguntas, marcadas) => ({ titulo, perguntas, marcadas });
  checar(JSON.stringify(F.perguntasEscolhidas([g('A', ['a1', 'a2'], ['a1']), g('B', ['b1', 'x'.repeat(301)], ['x'.repeat(301)]), g('C', ['a1', 'c1'], ['a1', 'c1'])]))
    === JSON.stringify([{ texto: 'a1', de: 'A' }, { texto: 'c1', de: 'C' }]), 'as perguntas escolhidas: as marcadas, na ordem dos grupos, sem repetir e sem as de mais de 300 caracteres');
  checar(F.perguntasEscolhidas([g('T', ['1', '2', '3', '4', '5', '6', '7'], ['1', '2', '3', '4', '5', '6', '7'])]).length === 6, 'no máximo 6 perguntas, como no preparo');

  // --- o estudo do dono, do texto ao pedido ---
  const texto = readFileSync(join(AQUI, 'ferramentas', 'estudo-exemplo.txt'), 'utf8');
  const sug = F.aceitarSugestoes(texto, R.regras.lerEstudo, { capitulos: R.capitulos, versiculos: R.versiculosDa('nbv') });
  const linhasSug = sug.fonte.split('\n');
  checar(JSON.stringify(sug.aceitas) === JSON.stringify(['Lucas 11.24-26']) && linhasSug[linhasSug.findIndex((l) => l.startsWith('Em Lucas 11:24')) + 1] === 'Lucas 11.24-26',
    'a sugestão do app (Lucas 11.24-26, citada no meio do parágrafo) vira cartão numa linha só, logo depois do parágrafo, como "Mostrar o cartão"');
  const montado = F.montarPedido({ id: 'c1', texto, R });
  checar(JSON.stringify(montado.corpo.perguntas) === JSON.stringify([reflexao244.perguntas[0], OIA[2]])
    && JSON.stringify(montado.perguntas.map((x) => x.de)) === JSON.stringify(['Da reflexão do dia 244', 'Do método OIA']),
  'as perguntas do pedido: a primeira da reflexão do dia 244 (Efésios 6) e a de aplicação do OIA');
  const c = montado.corpo;
  checar(c.acao === 'estudo' && c.id === 'c1' && c.estudo === 'blocos' && c.traducao === 'nbv' && c.base === '' && c.combinado === ''
    && c.acolhida === '' && c.adoracao === '' && c.testemunho === '' && c.ref === '' && c.fonte === sug.fonte,
  'o pedido é o do preparo num estudo novo: blocos, NBV, base vazia, sem combinado e com acolhida, adoração e testemunho vazios');

  // --- as mesmas opções do servidor ---
  const srv = readFileSync(join(AQUI, 'servidor.mjs'), 'utf8');
  checar(/CONTAS\.salvarEstudo\(eu, id, corpo, APP\.opcoesDoEstudo\(await lerEstado\(arquivoDe\(eu\)\)\)\)/.test(srv) && /const APP = carregarRegrasDoApp\(AQUI\);/.test(srv),
    'o servidor grava o estudo com as opções de regras-app.mjs, as mesmas da ferramenta');
  checar(/const reacesas = reacesasDesde\(DB, somaDias\(hoje, -JANELA_CHAMA\)\);/.test(srv)
    && /REGRAS\.simularOfensiva\(\[\.\.\.\(datas\.get\(u\) \|\| \[\]\)\], dele < hoje \? dele : hoje, reacesas\.get\(u\) \|\| \[\]\)/.test(srv),
    'UX4.7: o painel da igreja simula a chama de cada membro com o reacender dele (chama_reacesa), como o Início');
  {
    const A = carregarRegrasDoApp(AQUI);
    const o = A.opcoesDoEstudo({ lidos: [1, 2, 250] });
    checar(o.planoAte === 250 && o.refSemana === D.reflexoes['247'][0].ref && A.opcoesDoEstudo(null).planoAte === 7 && o.capitulos.Efésios === capitulosDoPlano.Efésios
      && o.livros.length === 66 && o.versiculos('nbv')('Efésios', 6) === 24 && o.versiculos('nao-existe') === null,
    'opcoesDoEstudo: a semana do líder pelo que ele leu, a referência dela, os capítulos e a contagem de versículos por tradução');
    // R2.1: o dia que a célula lê hoje sai do líder (o maior dia lido; o seguinte, se não foi hoje)
    checar(A.diaDaCelula({ lidos: [1, 2, 40], marcadoEm: { 40: '2026-03-10' } }, '2026-03-10') === 40 && A.diaDaCelula({ lidos: [1, 2, 40], marcadoEm: { 40: '2026-03-09' } }, '2026-03-10') === 41
      && A.diaDaCelula({ lidos: [] }, '2026-03-10') === 0 && A.diaDaCelula(null, '2026-03-10') === 0 && A.diaDaCelula({ lidos: [365], marcadoEm: {} }, '2026-03-10') === 365,
    'diaDaCelula: o dia de hoje do líder (lido hoje, ou o próximo), 0 sem leitura, nunca depois do 365');
    const ferramenta = readFileSync(join(AQUI, 'ferramentas', 'colocar-estudo.mjs'), 'utf8');
    const copia = new Set(((readFileSync(join(AQUI, 'Dockerfile'), 'utf8').match(/^COPY (.*\.mjs.*) \.\/$/m) || [])[1] || '').split(/\s+/));
    const faltam = [...ferramenta.matchAll(/from '\.\.\/([\w-]+\.mjs)'/g)].map((m) => m[1]).filter((m) => !copia.has(m));
    checar(faltam.length === 0, 'os módulos que a ferramenta carrega estão na imagem (COPY do Dockerfile)' + (faltam.length ? ' (faltam: ' + faltam.join(', ') + ')' : ''));
  }

  // --- o caminho inteiro numa pasta de ensaio ---
  const pastaC = mkdtempSync(join(tmpdir(), 'cc-teste-colocar-'));
  const ce = await new Contas(join(pastaC, 'contas.json')).carregar();
  for (const u of ['lider', 'ana']) await ce.criar({ usuario: u, senha: '12345678', nome: u, email: u + '@x.com', nascimento: '1990-01-01', consentimento: true });
  const ID = (await ce.criarCelula('lider', { titulo: 'Esperança' }, hojeTeste)).id;
  await ce.entrarNaCelula('ana', ce.gerarLinkCelula('lider', ID, assinar).token, assinar, hojeTeste);
  const antes = (await ce.salvarEstudo('lider', ID, { estudo: 'trecho', ref: 'Romanos 8.28-30', testemunho: 'Orem pelo Jonas.' }, R.opcoesDoEstudo(null))).estudo;
  checar(F.escolherCelula(F.celulasQueLidera(Object.values(ce.dados.propositos), 'ana')).motivo === 'nenhuma', 'quem é só membro não lidera célula nenhuma');
  const so = F.escolherCelula(F.celulasQueLidera(Object.values(ce.dados.propositos), 'lider'));
  const r = await ce.salvarEstudo('lider', so.celula.id, F.montarPedido({ id: so.celula.id, texto, R }).corpo, R.opcoesDoEstudo(null));
  const e = r.estudo;
  checar(e.tipo === 'blocos' && e.titulo === 'Batalha espiritual, vigilância e Armadura de Deus' && e.traducao === 'nbv' && e.criadoPor === 'lider' && e.combinado === ''
    && JSON.stringify(e.refs) === JSON.stringify(['Efésios 6.12', 'Lucas 11.24-26', '1 Pedro 5.8', 'Efésios 6.13-17', 'Efésios 6.18', 'Efésios 6.10'])
    && e.blocos.filter((b) => b.t === 'versiculo').length === 6 && e.perguntas.length === 2,
  'gravado pelo salvarEstudo: o estudo do dono, na NBV, com os 6 cartões e as 2 perguntas, preparado pelo líder');
  checar(ce.proposito(ID).estudoId === e.id && ce.estudo(antes.id).atualAte !== '' && ce.proposito(ID).estudoTestemunho === '',
    'o estudo de antes vai para os anteriores (atual_ate), e o testemunho da semana dele não passa para o novo');
  await ce.criarCelula('lider', { titulo: 'Vida' }, hojeTeste);
  checar(F.escolherCelula(F.celulasQueLidera(Object.values(ce.dados.propositos), 'lider')).motivo === 'varias', 'com duas células e sem --celula, a ferramenta para e lista');
  fecharBanco(arquivoDoBanco(pastaC));
  rmSync(pastaC, { recursive: true, force: true });
}

// =========================================================================
secao('painel pastoral agregado (Fase 5, seção 2)');
// =========================================================================
{
  const HOJE = '2026-04-01';
  // Uma igreja pequena de propósito: menos de 5 em quase tudo, para o "menos de 5" aparecer.
  const contasPainel = [
    { usuario: 'lider1', criadaEm: '2026-01-01', conversouEm: '' },
    { usuario: 'joao1', criadaEm: '2026-01-01', conversouEm: '' },
    { usuario: 'maria1', criadaEm: '2026-01-01', conversouEm: '2026-03-20' },
    { usuario: 'pedro1', criadaEm: '2026-01-01', conversouEm: '' },
  ];
  const setDatas = (lista) => Object.fromEntries(lista.map((d, i) => [String(i + 1), d]));
  const estadosPainel = {
    // lidos em 5 dos últimos 7 (Power of 4: entra).
    lider1: { lidos: [1, 2, 3, 4, 5], marcadoEm: setDatas(dias('2026-03-26', 5)) },
    // só 2 dos últimos 7 (não entra no Power of 4).
    joao1: { lidos: [1, 2], marcadoEm: setDatas(['2026-03-30', '2026-03-31']) },
    // conheceu os 14 dias inteiros.
    maria1: { lidos: [1], marcadoEm: { 1: '2026-03-15' }, conhecidos: setDatas(Array.from({ length: 14 }, () => '2026-03-15')) },
    // começou a conhecer, mas não terminou.
    pedro1: { lidos: [], marcadoEm: {}, conhecidos: { 1: '2026-03-10', 2: '2026-03-11' } },
  };
  const celulaPainel = {
    id: 'pc1', celula: true, encerradoEm: '', tipo: 'plano',
    mae: '', multiplicadaEm: '',
    membros: [
      { usuario: 'lider1', estado: 'ativo', papel: '', tornouMembroEm: '' },
      { usuario: 'joao1', estado: 'ativo', papel: '', tornouMembroEm: '2026-03-25' }, // virou membro há 7 dias
      { usuario: 'maria1', estado: 'ativo', papel: 'visitante', tornouMembroEm: '' },
    ],
    encontros: [
      { data: '2026-03-28', presentes: ['lider1', 'joao1'], visitantes: 3 },
      { data: '2026-01-14', presentes: ['lider1'], visitantes: 0 }, // fora das últimas 4 semanas (mais de 28 dias atrás)
    ],
  };
  const filhaPainel = {
    id: 'pc2', celula: true, encerradoEm: '', tipo: 'plano',
    mae: 'pc1', multiplicadaEm: '2026-03-20',
    membros: [{ usuario: 'pedro1', estado: 'ativo', papel: '', tornouMembroEm: '' }],
    encontros: [],
  };
  const pedidosPainel = [
    { tipo: 'oracao', estado: 'ativo', venceEm: '2026-04-10', denuncias: [] },
    { tipo: 'oracao', estado: 'removido', venceEm: '2026-04-10', denuncias: [] },
    { tipo: 'necessidade', estado: 'ativo', venceEm: '2026-04-10', denuncias: [] },
    { tipo: 'oracao', estado: 'ativo', venceEm: '2026-04-10', denuncias: [{ usuario: 'a', motivo: 'x' }, { usuario: 'b', motivo: 'y' }] },
  ];
  const discipuladosPainel = [
    { discipulador: 'lider1', discipulo: 'joao1', estado: 'ativo' },
    { discipulador: 'joao1', discipulo: 'maria1', estado: 'ativo' }, // joao1 é discípulo e discipulador: 2ª geração
    { discipulador: 'pedro1', discipulo: 'maria1', estado: 'encerrado' },
  ];

  const painel = montarPainel({
    contas: contasPainel, estados: estadosPainel, propositos: [celulaPainel, filhaPainel],
    comPush: [], hoje: HOJE, pedidos: pedidosPainel, discipulados: discipuladosPainel,
  });
  const c = painel.celulasECuidado;

  checar(c.celulasAtivas === 2, 'as duas células (mãe e filha) contam como ativas: ' + c.celulasAtivas);
  checar(c.celulasComEncontro === 1, 'só a célula mãe registrou encontro nas últimas 4 semanas: ' + c.celulasComEncontro);
  checar(c.frequenciaMedia === 5, 'frequência média do único encontro recente (2 presentes + 3 visitantes): ' + c.frequenciaMedia);
  checar(c.visitantesViraramMembros === 'menos de 5', 'com 1 pessoa (joao1), aparece "menos de 5": ' + c.visitantesViraramMembros);
  checar(c.multiplicacoes === 1, 'uma multiplicação nos últimos 12 meses: ' + c.multiplicacoes);
  checar(c.diasNaPalavra.pct === 25, 'só lider1 bate o Power of 4 entre as 4 contas ativas nos últimos 30 dias: ' + c.diasNaPalavra.pct);
  checar(c.diasNaPalavra.base === 'menos de 5', 'a base do Power of 4 também é mascarada quando pequena: ' + c.diasNaPalavra.base);
  checar(c.conhecer.comecaram === 'menos de 5' && c.conhecer.terminaram === 'menos de 5' && c.conhecer.quiseramConversar === 'menos de 5',
    'conhecer Jesus: começaram (maria1, pedro1), terminaram (maria1) e quiseram conversar (maria1) aparecem mascarados');
  checar(c.discipulado.ativos === 'menos de 5' && c.discipulado.segundaGeracao === 'menos de 5',
    '2 relações ativas e 1 de 2ª geração (joao1), mascarados por serem poucos');
  checar(c.cuidado.pedidosAtivos === 'menos de 5' && c.cuidado.denunciasAbertas === 'menos de 5',
    '2 pedidos de oração ativos e 1 denúncia aberta (2 denúncias no mesmo pedido), mascarados');

  const semNomeOuTexto = !/lider1|joao1|maria1|pedro1|@/.test(JSON.stringify(c));
  checar(semNomeOuTexto, 'a saída do painel não leva nenhum nome, @ ou texto de ninguém');

  // Com uma igreja "grande" (5 ou mais em cada conta), o número exato aparece.
  const muitos = Array.from({ length: 6 }, (_, i) => 'gente' + i);
  const contasGrandes = muitos.map((u) => ({ usuario: u, criadaEm: '2026-01-01', conversouEm: '' }));
  const estadosGrandes = Object.fromEntries(muitos.map((u) => [u, {}]));
  const celulaGrande = {
    id: 'pg1', celula: true, encerradoEm: '', tipo: 'plano', mae: '', multiplicadaEm: '',
    membros: muitos.map((u) => ({ usuario: u, estado: 'ativo', papel: '', tornouMembroEm: '2026-03-25' })),
    encontros: [],
  };
  const painelGrande = montarPainel({
    contas: contasGrandes, estados: estadosGrandes, propositos: [celulaGrande], comPush: [], hoje: HOJE, pedidos: [], discipulados: [],
  });
  checar(painelGrande.celulasECuidado.visitantesViraramMembros === 6, 'com 6 pessoas (5 ou mais), o painel mostra o número exato: ' + painelGrande.celulasECuidado.visitantesViraramMembros);

  // --- os primeiros dias de quem chega: só contagens, por idade da conta ---
  {
    const HOJE2 = '2026-04-10';
    const contasNovas = [
      { usuario: 'nova1', criadaEm: '2026-04-01', acessos: ['2026-04-01', '2026-04-02', '2026-04-04'] }, // leu nos dias 1 e 2; abriu no 4 sem ler
      { usuario: 'nova2', criadaEm: '2026-04-01', acessos: ['2026-04-01'] }, // abriu a lição no dia 1 e não terminou
      { usuario: 'nova3', criadaEm: '2026-04-05', acessos: ['2026-04-05', '2026-04-06'] }, // leu 3 dias seguidos; conta antiga sem diário
      { usuario: 'hoje1', criadaEm: HOJE2, acessos: [HOJE2] }, // criada hoje: ainda sem idade para nada
    ];
    const estadosNovos = {
      nova1: { lidos: [1, 2], marcadoEm: { 1: '2026-04-01', 2: '2026-04-02' }, diario: { '2026-04-01': { abriu: 1, leitor: 2 }, '2026-04-02': { abriu: 1, leitor: 1 } } },
      nova2: { lidos: [], marcadoEm: {}, diario: { '2026-04-01': { abriu: 1 } } },
      nova3: { lidos: [1, 2, 3], marcadoEm: { 1: '2026-04-05', 2: '2026-04-06', 3: '2026-04-07' } },
      hoje1: { lidos: [1], marcadoEm: { 1: HOJE2 }, diario: { [HOJE2]: { abriu: 1 } } },
    };
    const f = montarPainel({ contas: contasNovas, estados: estadosNovos, hoje: HOJE2 }).detalhe.primeirosDias;
    checar(f.dia1[0].contas === 3 && f.dia1[0].base === 3, 'criaram a conta há 1 dia ou mais: 3 (a de hoje fica de fora)');
    checar(f.dia1[1].contas === 3, 'abriram a lição no dia do cadastro: 3 (sem diário, conta pela leitura marcada)');
    checar(f.dia1[2].contas === 1, 'terminaram uma leitura no app no dia do cadastro: só uma');
    checar(f.dia1[3].contas === 2 && f.dia1[3].pct === 67, 'marcaram o dia como lido no dia do cadastro: 2 de 3 (67%)');
    const dia = (n) => f.dias.find((d) => d.dia === n);
    checar(dia(2).base === 3 && dia(2).abriram === 2 && dia(2).leram === 2, 'dia 2: 3 contas com idade, 2 abriram e 2 leram');
    checar(dia(4).base === 3 && dia(4).abriram === 1 && dia(4).leram === 0, 'dia 4: uma abriu o app sem ler');
    checar(dia(7).base === 2 && dia(7).abriram === 0 && dia(7).leram === 0, 'dia 7: só as contas com 7 dias completos entram');
    checar(f.semana.base === 2 && f.semana.contas === 0, 'leram 3 ou mais dos 7 primeiros dias: nenhuma das duas com idade');
    checar(!/nova1|nova2|nova3|hoje1|@/.test(JSON.stringify(f)), 'o funil dos primeiros dias não leva nome nenhum');
  }
}

// =========================================================================
secao('lista de oração da célula (R4.2, docs/r4-celula.md)');
// =========================================================================
{
  const { conferirTexto, MENSAGEM_DO_FILTRO } = await import('./filtro-texto.mjs');
  const Cu = await import('./cuidado.mjs');
  const passa = ['Peço oração pela minha família', 'João 3.16 e Salmos 119.105', 'Gálatas 5.22-23, às 19h30, por 7 dias', 'dia 20/11/2026',
    '2 Coríntios 5.17', 'Atos 2.42-47', 'Números 3 fala do povo', 'disputa na escola', 'nota 10 na prova'];
  checar(passa.every((t) => conferirTexto(t) === ''), 'o filtro deixa passar referências bíblicas, datas, horas e números curtos');
  const barra = [['me liga (11) 98765-4321', 'telefone'], ['+55 11 98765 4321', 'telefone'], ['11987654321', 'telefone'], ['meu email ana@gmail.com', 'email'],
    ['www.site.com.br', 'link'], ['https://x.y', 'link'], ['olha insta.com/x', 'link'], ['wa.me/5511', 'link'], ['me segue @ana_b', 'arroba'],
    ['Rua das Flores, 120', 'endereco'], ['av. Brasil 45', 'endereco'], ['moro no apto 302', 'endereco'], ['CEP 01310-100', 'endereco'],
    ['que porra', 'palavra'], ['P0RR4 mano', 'palavra'], ['poooorra', 'palavra']];
  const errados = barra.filter(([t, m]) => conferirTexto(t) !== m);
  checar(!errados.length, 'o filtro recusa telefone, e-mail, link, @, endereço e palavra da lista, cada um com o seu motivo' + (errados.length ? ' (' + errados.map((x) => x[0] + ': ' + conferirTexto(x[0])).join('; ') + ')' : ''));
  checar(Object.values(MENSAGEM_DO_FILTRO).every((m) => /antes de enviar$/.test(m) && !/[—–!]/.test(m)), 'as mensagens do filtro dizem o que fazer, sem exclamação nem travessão');

  const pedido = (extra) => ({ autor: 'ana', tipo: 'oracao', destino: 'celula', estado: 'ativo', venceEm: '2026-03-20', denuncias: [], gestos: [], ...extra });
  const olhar = { usuario: 'bia', hoje: '2026-03-10', conduz: false };
  checar(Cu.pedidoVisivelPara(pedido({ estado: 'respondido' }), olhar), 'a oração respondida continua para quem a via (Respondidas)');
  checar(!Cu.pedidoVisivelPara(pedido({ estado: 'respondido', tipo: 'necessidade' }), olhar), 'o pedido de ajuda resolvido some da lista dos outros, como antes');
  checar(!Cu.pedidoVisivelPara(pedido({ estado: 'respondido', destino: 'conduz' }), olhar), 'a respondida só para quem conduz continua fora da lista do membro');
  const gestos = [{ usuario: 'bia', gesto: 'orando', data: '2026-03-01' }, { usuario: 'caio', gesto: 'orando', data: '2026-03-02' }, { usuario: 'caio', gesto: 'ajudo', data: '2026-03-02' }];
  checar(Cu.quantosOrando({ gestos }) === 2 && Cu.estaOrando({ gestos }, 'bia') && !Cu.estaOrando({ gestos }, 'ana'), '"Estou orando" conta uma vez por pessoa');
  checar(Cu.atualizacaoValida('x'.repeat(200)) && !Cu.atualizacaoValida('x'.repeat(201)) && !Cu.atualizacaoValida('  '), 'a atualização tem de 1 a 200 caracteres');

  // nas contas, com o banco relido (a armadilha do INSERT OR REPLACE: respondido_em e as atualizações)
  const pasta = mkdtempSync(join(tmpdir(), 'cc-teste-oracao-'));
  const arq = join(pasta, 'contas.json');
  let co = await new Contas(arq).carregar();
  for (const u of ['lid', 'ana', 'bia', 'vis']) await co.criar({ usuario: u, senha: '12345678', nome: u, email: u + '@x.com', nascimento: '1990-01-01', consentimento: true });
  const ID = (await co.criarCelula('lid', { titulo: 'Oração' }, '2026-03-01')).id;
  const tok = co.gerarLinkCelula('lid', ID, assinar).token;
  for (const u of ['ana', 'bia']) await co.entrarNaCelula(u, tok, assinar, '2026-03-01');
  await co.entrarNaCelula('vis', tok, assinar, '2026-03-01', Date.now(), { visitante: true });
  const falha = async (f) => { try { await f(); return ''; } catch (e) { return e.message + '|' + (e.codigo || 400); } };
  checar(await falha(() => co.criarPedido('ana', { celula: ID, tipo: 'oracao', destino: 'celula', texto: 'me liga 11 98765-4321', dias: 7 }, '2026-03-01')) === MENSAGEM_DO_FILTRO.telefone + '|400',
    'o pedido com telefone é recusado, com a mensagem do filtro');
  const r = await co.criarPedido('ana', { celula: ID, tipo: 'oracao', destino: 'celula', texto: 'Pela prova de sexta', dias: 30 }, '2026-03-01');
  const soConduz = await co.criarPedido('ana', { celula: ID, tipo: 'oracao', destino: 'conduz', texto: 'Algo mais reservado', dias: 7 }, '2026-03-01');
  await co.orarPorPedido('bia', r.id, '2026-03-02');
  await co.orarPorPedido('bia', r.id, '2026-03-03');
  await co.orarPorPedido('lid', r.id, '2026-03-03');
  checar(Cu.quantosOrando(co.pedido(r.id)) === 2, '"Estou orando" de novo não soma: 2 pessoas');
  await co.orarPorPedido('lid', r.id, '2026-03-03', false);
  checar(Cu.quantosOrando(co.pedido(r.id)) === 1, 'tocar de novo desfaz o "Estou orando"');
  checar((await falha(() => co.orarPorPedido('bia', soConduz.id, '2026-03-03'))).endsWith('|404'), 'o membro não ora pelo id num pedido só para quem conduz');
  checar((await falha(() => co.orarPorPedido('vis', r.id, '2026-03-03'))).endsWith('|404'), 'o visitante não ora pelo id');
  checar((await falha(() => co.atualizarPedido('bia', r.id, 'oi', '2026-03-03'))).endsWith('|403'), 'só o autor atualiza o pedido');
  checar((await falha(() => co.atualizarPedido('ana', r.id, 'veja www.x.com', '2026-03-03'))) === MENSAGEM_DO_FILTRO.link + '|400', 'a atualização com link é recusada');
  await co.atualizarPedido('ana', r.id, 'Estudei bastante.', '2026-03-03');
  await co.atualizarPedido('ana', r.id, 'A prova é amanhã.', '2026-03-04');
  await co.marcarRespondido('ana', r.id, '2026-03-06', 'Passei na prova.');
  checar(co.pedido(r.id).estado === 'respondido' && co.pedido(r.id).respondidoEm === '2026-03-06' && co.pedido(r.id).venceEm === '2026-03-31',
    'a oração respondida guarda a data e não encurta o vencimento');
  checar((await falha(() => co.orarPorPedido('bia', r.id, '2026-03-07'))).endsWith('|409'), 'não se ora mais por uma oração já respondida');
  checar((await falha(() => co.tirarPedido('bia', soConduz.id))).endsWith('|404') && (await falha(() => co.tirarPedido('ana', r.id))).endsWith('|403'),
    'quem não conduz não tira pedido (não o vê ou não pode)');
  await co.tirarPedido('lid', soConduz.id);
  checar(co.pedido(soConduz.id).estado === 'removido' && co.pedido(soConduz.id).removidoPor === 'lid', 'quem conduz tira um pedido sem esperar denúncia');
  await co.definirRecado('lid', ID, 'Recado para gravar outra coisa', new Date(), { hoje: '2026-03-07' });
  co = await new Contas(arq).carregar();
  const relido = co.pedido(r.id);
  checar(relido && relido.respondidoEm === '2026-03-06' && relido.atualizacoes.map((u) => u.ordem + ':' + u.texto).join('|') === '1:Estudei bastante.|2:A prova é amanhã.|3:Passei na prova.'
    && relido.gestos.filter((g) => g.gesto === 'orando').length === 1, 'o banco relido guarda a data da resposta, as 3 atualizações em ordem e o "Estou orando"');
  await co.apagarAtualizacao('ana', r.id, 2);
  co = await new Contas(arq).carregar();
  checar(co.pedido(r.id).atualizacoes.map((u) => u.ordem).join() === '1,3', 'apagar uma atualização tira só ela do banco');
  fecharBanco(arquivoDoBanco(pasta));
  rmSync(pasta, { recursive: true, force: true });
}

// =========================================================================
secao('QR do encontro (R4.3, docs/r4-celula.md)');
// =========================================================================
{
  const pasta = mkdtempSync(join(tmpdir(), 'cc-teste-qr-'));
  const arq = join(pasta, 'contas.json');
  let cq = await new Contas(arq).carregar();
  for (const u of ['lider', 'aux', 'ana', 'vera']) await cq.criar({ usuario: u, senha: '12345678', nome: u, email: u + '@x.com', nascimento: '1990-01-01', consentimento: true });
  const ID = (await cq.criarCelula('lider', { titulo: 'Videira' }, '2026-03-01')).id;
  const link = cq.gerarLinkCelula('lider', ID, assinar).token;
  for (const u of ['aux', 'ana']) await cq.entrarNaCelula(u, link, assinar, '2026-03-01');
  await cq.entrarNaCelula('vera', link, assinar, '2026-03-01', Date.now(), { visitante: true });
  await cq.definirAuxiliar('lider', ID, 'aux', true);
  const falha = (f) => { try { f(); return ''; } catch (e) { return e.message + '|' + e.codigo; } };
  checar(falha(() => cq.gerarQrEncontro('ana', ID, assinar)).endsWith('|403') && falha(() => cq.gerarQrEncontro('vera', ID, assinar)).endsWith('|403'),
    'o membro e o visitante não geram o QR do encontro (403)');
  const agora = Date.parse('2026-03-05T22:00:00Z');
  const qr = cq.gerarQrEncontro('lider', ID, assinar, agora);
  const qrAux = cq.gerarQrEncontro('aux', ID, assinar, agora);
  checar(qr.venceEm === '2026-03-06T02:00:00.000Z' && !!qrAux.token, 'quem conduz (líder e auxiliar) gera o QR, que vale 4 horas');
  checar(cq.lerLinkCelula(qr.token, assinar, agora).encontro === true && cq.lerLinkCelula(link, assinar).encontro === false, 'o QR é lido como link da célula, com a marca do encontro');
  checar(cq.lerLinkCelula(qr.token, assinar, agora + 4 * 3600000 - 1) && !cq.lerLinkCelula(qr.token, assinar, agora + 4 * 3600000), 'depois de 4 horas o QR vence');
  // uma conta nova pelo QR e outra pelo link: só a do link conta para Semeadores
  await cq.criar({ usuario: 'novo', senha: '12345678', nome: 'Novo', email: 'novo@x.com', nascimento: '2010-01-01', consentimento: true });
  await cq.criar({ usuario: 'outro', senha: '12345678', nome: 'Outro', email: 'outro@x.com', nascimento: '2010-01-01', consentimento: true });
  await cq.entrarNaCelula('novo', qr.token, assinar, '2026-03-05', agora, { contaNova: true });
  await cq.entrarNaCelula('outro', link, assinar, '2026-03-05', agora, { contaNova: true });
  await cq.ativarConvidado('novo');
  await cq.ativarConvidado('outro');
  checar(cq.proposito(ID).membros.some((m) => m.usuario === 'novo' && m.estado === 'ativo'), 'quem lê o QR entra na célula pelo fluxo de sempre');
  checar(cq.semeadorDe('lider') === 1, 'para Semeadores, conta só quem veio pelo link (1), não quem entrou pelo QR do encontro');
  checar(cq.cartasDoServidor('novo').chaves.includes('convidado'), 'quem entrou pelo QR continua recebendo a carta de Boas-vindas ("convidado")');
  await cq.cancelarConvites('lider');
  checar(!cq.lerLinkCelula(qr.token, assinar, agora), '"cancelar meus convites" também vence o QR');
  await cq.definirRecado('lider', ID, 'Recado para gravar outra coisa', new Date(), { hoje: '2026-03-06' });
  cq = await new Contas(arq).carregar();
  checar(cq.semeadorDe('lider') === 1 && (cq.dados.convitesAceites || []).some((x) => x.para === 'novo' && x.encontro === true),
    'o banco relido guarda a marca do QR (a armadilha do INSERT OR REPLACE)');
  fecharBanco(arquivoDoBanco(pasta));
  rmSync(pasta, { recursive: true, force: true });
}

// =========================================================================
secao('notificações: as frases');
// =========================================================================
// O que chega no celular: variado (para não cansar), curto (o push corta), leve (sem culpa,
// sem ameaça, sem pressão pela sequência) e, quando cita a Bíblia, palavra por palavra da NBV.
{
  const N = await import('./notificacoes.mjs');
  const T = N.TEXTOS;
  const nbv = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'biblias', 'nbv.json'), 'utf8')).livros;
  const FREQUENTES = ['lembreteComOfensiva', 'lembreteSemOfensiva', 'lembreteManha', 'lembreteMeio', 'ofensiva',
    'voltaDiario', 'voltaValor', 'voltaSaudade', 'toque', 'metaDoGrupo'];
  const SERIOS = ['querConversar', 'querBatismo', 'discipuladoConvite', 'discipuladoAceito', 'pedidoConduz', 'possoAjudar',
    'denunciaPerigo', 'celulaMultiplicada'];
  const poucas = Object.entries(T).filter(([k, v]) => v.length < (FREQUENTES.includes(k) ? 12 : 4)).map(([k, v]) => k + ' ' + v.length);
  checar(!poucas.length, 'os avisos frequentes têm 12 frases ou mais, e os raros, 4 ou mais' + (poucas.length ? ' (' + poucas.join(', ') + ')' : ''));
  checar(FREQUENTES.every((k) => T[k]), 'as listas frequentes existem');

  // Os marcadores que cada lista pode usar (o que montarMensagem preenche para aquele tipo).
  const LEITURA = ['nome', 'leitura', 'tema'];
  const PERMITIDOS = {
    lembreteComOfensiva: [...LEITURA, 'nDias'], lembreteSemOfensiva: LEITURA, lembreteMarco: [...LEITURA, 'marco'],
    lembreteDomingo: LEITURA, lembreteManha: LEITURA, lembreteMeio: LEITURA, ofensiva: [...LEITURA, 'nDias'],
    escudo: [...LEITURA, 'nDias'], volta3: LEITURA, volta7: LEITURA, volta14: LEITURA, voltaDiario: LEITURA,
    voltaValor: LEITURA, voltaSaudade: LEITURA, toque: ['nome', 'amigo'], toques: ['nome', 'amigo', 'outros'],
    metaDoGrupo: ['nome', 'titulo', 'faltamTexto'], metaBatida: ['nome', 'titulo'], celulaMultiplicada: ['filha', 'novoLider'],
    desafioGrupo: ['amigo', 'quem', 'titulo'], querConversar: ['nome'], querBatismo: ['nome'], teste: [],
    propositoConvite: ['amigo', 'titulo'], propositoAceito: ['amigo', 'titulo'], denunciaPerigo: [],
  };
  const permitidos = (k) => PERMITIDOS[k] || ['nome', 'amigo'];
  const marcadoresRuins = Object.entries(T).flatMap(([k, v]) => v.flatMap((par) =>
    [...par.join(' ').matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((m) => !permitidos(k).includes(m)).map((m) => k + ': {' + m + '}')));
  checar(!marcadoresRuins.length, 'toda frase usa só marcadores que o tipo dela preenche' + (marcadoresRuins.length ? ' (' + marcadoresRuins.slice(0, 5).join(', ') + ')' : ''));
  const chavesSoltas = Object.entries(T).flatMap(([k, v]) => v.filter((par) => par.some((s) => /[{}]/.test(s.replace(/\{\w+\}/g, '')))).map(() => k));
  checar(!chavesSoltas.length, 'nenhuma chave solta ou marcador malformado' + (chavesSoltas.length ? ' (' + chavesSoltas.join(', ') + ')' : ''));
  // Cada lista com marcador opcional ({nome}, {leitura}, {tema}) tem frases que não dependem dele.
  const dependentes = Object.entries(T).filter(([k]) => !['querConversar', 'querBatismo'].includes(k)).filter(([, v]) => v.every((par) => /\{(nome|leitura|tema)\}/.test(par.join(' '))));
  checar(!dependentes.length, 'toda lista tem frase que sai mesmo sem nome e sem a leitura do dia' + (dependentes.length ? ' (' + dependentes.map(([k]) => k).join(', ') + ')' : ''));

  // Tamanho, com os valores mais compridos que podem chegar.
  const leituras = D.plano.map((d) => [d.antigo, d.novo].filter(Boolean).join(' · '));
  const temas = Object.values(D.reflexoes).flat().map((r) => r.titulo);
  const maior = (xs) => xs.reduce((a, b) => (b.length > a.length ? b : a), '');
  const EXEMPLO = {
    nome: 'Maximiliano', amigo: 'Maximiliano', outros: 12, titulo: 'Novo Testamento com a família', quem: 'a célula Esperança',
    nDias: '365 dias', marco: 365, faltamTexto: 'duas leituras', filha: 'Célula Esperança Norte', novoLider: 'Maximiliano',
    leitura: maior(leituras), tema: maior(temas),
  };
  const encher = (s) => s.replace(/\{(\w+)\}/g, (_, k) => String(EXEMPLO[k]));
  const longos = Object.entries(T).flatMap(([k, v]) => v.filter(([t, c]) => encher(t).length > 40 || encher(c).length > 110)
    .map(([t, c]) => k + ': ' + encher(t).length + '/' + encher(c).length + ' ' + t));
  checar(!longos.length, 'título até 40 e corpo até 110 caracteres, com nome, leitura e tema dos mais compridos' + (longos.length ? ' (' + longos.join('; ') + ')' : ''));

  // O pior caso de cada tipo: nomes de 30 caracteres (o usuário, quando a conta não tem nome),
  // títulos no máximo (30 no propósito e na célula; o desafio em grupo mais longo), a leitura
  // e o tema mais longos (do plano e do Conhecer Jesus). O corpo cabe nos 110 em toda frase.
  {
    const { DESAFIOS_GRUPO } = await import('./desafios-grupo.mjs');
    const C = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'conhecer.json'), 'utf8'));
    const leiturasConhecer = C.dias.map((_, i) => N.leituraDoConhecer(C, { conhecidos: Object.fromEntries(C.dias.slice(0, i).map((x) => [x.numero, '2026-01-01'])) }).leitura);
    const n30 = 'Maximilianoooooooooooooooooooo';
    const tituloDesafio = maior(Object.values(DESAFIOS_GRUPO).map((x) => x.titulo));
    const PIOR = {
      nome: n30, amigo: n30, outros: 99, titulo: 'T'.repeat(30), quem: 'a sua célula', nDias: '365 dias', marco: 365,
      faltamTexto: 'duas leituras', filha: n30, novoLider: n30, leitura: maior([...leituras, ...leiturasConhecer]), tema: maior(temas),
    };
    const pior = (k, c) => c.replace(/\{(\w+)\}/g, (_, m) => String(k === 'desafioGrupo' && m === 'titulo' ? tituloDesafio : PIOR[m]));
    const estouram = Object.entries(T).flatMap(([k, v]) => v.filter(([, c]) => pior(k, c).length > N.CORPO_MAX).map(([, c]) => k + ': ' + pior(k, c).length + ' ' + c));
    checar(n30.length === 30 && !estouram.length, 'no pior caso de cada tipo (nomes de 30, títulos no máximo, leitura e tema longos), o corpo cabe em 110' + (estouram.length ? ' (' + estouram.join('; ') + ')' : ''));
    // Os títulos, pelo preenchimento de verdade (preencherTitulo), com os mesmos marcadores no
    // máximo (30: o que contas antigas ainda têm salvo; o teto novo é 20 e 24): cabem em 40,
    // e o texto fixo da frase fica inteiro (só o valor do marcador é encurtado).
    const dadosDe = (k) => ({ ...PIOR, ...(k === 'desafioGrupo' ? { titulo: tituloDesafio } : {}), outros: '99' });
    const titulosRuins = Object.entries(T).flatMap(([k, v]) => v.map(([t]) => {
      const pronto = N.preencherTitulo(t, dadosDe(k));
      const fixos = t.split(/\{\w+\}/).map((x) => x.trim()).filter((x) => x.length > 1);
      return pronto.length > N.TITULO_MAX || !fixos.every((x) => pronto.includes(x.replace(/^[,!]\s*/, '').replace(/\s*[,!]$/, ''))) ? k + ': ' + pronto + ' (' + pronto.length + ')' : '';
    })).filter(Boolean);
    checar(!titulosRuins.length, 'no pior caso de cada tipo, o título cabe em 40, sem cortar o texto fixo da frase' + (titulosRuins.length ? ' (' + titulosRuins.slice(0, 5).join('; ') + ')' : ''));
    checar(N.preencherTitulo('{amigo} quer caminhar com você na fé', { amigo: n30 }).endsWith('… quer caminhar com você na fé'), 'o nome longo é encurtado com reticências, no fim do nome');
    checar(N.preencherTitulo('Toc, toc, é {amigo}', { amigo: 'Ana' }) === 'Toc, toc, é Ana', 'o título que já cabe fica igual');
    const comNomeInteiro = N.montarMensagem('pedido', { amigo: 'Maximiliano Albuquerque', amigoUsuario: 'max' }, { usuario: 'ana', data: '2026-03-01' });
    checar(!/Albuquerque/.test(comNomeInteiro.titulo + comNomeInteiro.corpo) && comNomeInteiro.titulo.length <= N.TITULO_MAX, 'no aviso, {amigo} é só o primeiro nome');
    // Pelo caminho de verdade: célula de nome longo, quem chamou com nome longo, o desafio mais longo.
    const oitoDias = Array.from({ length: 8 }, (_, i) => somaDias('2026-03-01', i));
    const desafios = oitoDias.map((dt) => N.montarMensagem('desafioGrupo', { amigo: n30, amigoUsuario: 'x', titulo: tituloDesafio, grupo: 'C'.repeat(30) }, { usuario: 'ana', data: dt }));
    checar(desafios.every((m) => m.corpo.length <= N.CORPO_MAX), 'o convite de desafio da célula de nome longo cabe em 110 (' + Math.max(...desafios.map((m) => m.corpo.length)) + ')');
    const curto = oitoDias.map((dt) => N.montarMensagem('desafioGrupo', { amigo: 'Ana', titulo: tituloDesafio, grupo: 'Célula de quinta' }, { usuario: 'ana', data: dt }));
    checar(curto.every((m) => /Célula de quinta/.test(m.corpo)), 'com o nome da célula curto, o convite diz qual célula');
  }

  // Tom: nada de culpa, ameaça, chantagem emocional ou pressão pela sequência.
  const PROIBIDAS = /perd[ae]|perdeu|perdid|vai acabar|acab(a|ou) hoje|decepcion|[úu]ltima chance|trist|abandon|falhou|falha\b|culpa|vergonha|deveria|obriga[çc]|esqueceu|n[ãa]o deixe|n[ãa]o quebr|quebr(a|ar)|meia-noite|ainda d[áa] tempo|urgente|em risco|apag|mant(er|[ée]m|enha)|sentimos sua falta|saudade|sumiu|sumid|chateado|desist|zer(a|ou|ar)\b|jornada|mergulh|desvend/i;
  const todas = Object.entries(T).flatMap(([k, v]) => v.map((par) => [k, par]));
  const comProibida = todas.filter(([, par]) => PROIBIDAS.test(par.join(' ').replace(/"[^"]*"|“[^”]*”/g, ' ')));
  checar(!comProibida.length, 'nenhuma frase cobra, culpa, ameaça ou pressiona pela sequência' + (comProibida.length ? ' (' + comProibida.map(([k, p]) => k + ': ' + p.join(' | ')).slice(0, 4).join('; ') + ')' : ''));
  checar(!todas.some(([, par]) => /[—–;]/.test(par.join(' '))), 'nenhuma frase usa travessão ou ponto e vírgula');
  const emojis = (s) => (s.match(/\p{Extended_Pictographic}/gu) || []).length;
  const muitosEmojis = todas.filter(([, par]) => emojis(par.join(' ')) > 1);
  checar(!muitosEmojis.length, 'no máximo um emoji por aviso' + (muitosEmojis.length ? ' (' + muitosEmojis.map(([k, p]) => k + ': ' + p[0]).join('; ') + ')' : ''));
  const comEmoji = todas.filter(([, par]) => emojis(par.join(' '))).length;
  checar(comEmoji < todas.length * 0.75, 'nem todo aviso tem emoji (' + comEmoji + ' de ' + todas.length + ')');
  checar(SERIOS.every((k) => T[k].every((par) => !emojis(par.join(' ')))), 'os avisos sérios (conversa, discipulado, cuidado, célula) não têm emoji');
  // Concordância neutra: quem recebe pode ser homem ou mulher.
  const generoMarcado = todas.filter(([, par]) => /\b(bem-vind[oa]|sozinh[oa]|cansad[oa]|querid[oa]|deitad[oa]|sumid[oa]|lindo|linda|amigão|amigona|vocês dois|vocês duas|o líder|a líder)\b/i
    .test(par.join(' ').replace(/"[^"]*"|“[^”]*”/g, ' ')));
  checar(!generoMarcado.length, 'nenhuma frase presume o gênero de quem recebe' + (generoMarcado.length ? ' (' + generoMarcado.map(([k, p]) => k + ': ' + p.join(' | ')).join('; ') + ')' : ''));

  // Sem frase repetida entre listas: trocar de lista de um dia para o outro também não repete.
  const titulos = todas.map(([, [t]]) => t);
  const corpos = todas.map(([, [, c]]) => c);
  const repetidos = [...titulos.filter((t, i) => titulos.indexOf(t) !== i), ...corpos.filter((c, i) => corpos.indexOf(c) !== i)];
  checar(!repetidos.length, 'nenhum título nem corpo se repete em toda a tabela' + (repetidos.length ? ' (' + repetidos.join('; ') + ')' : ''));

  // Citações: toda frase entre aspas com referência está, palavra por palavra, na NBV.
  const LIVROS = { Lm: 'Lamentações', Sl: 'Salmos', Mt: 'Mateus', Mc: 'Marcos', Lc: 'Lucas', Ne: 'Neemias', Is: 'Isaías',
    Ec: 'Eclesiastes', '1Ts': '1 Tessalonicenses', Rm: 'Romanos', Jo: 'João', Pv: 'Provérbios' };
  const normalizar = (t) => String(t).normalize('NFC').toLowerCase().replace(/[“”"'‘’«».,;:!?()[\]…—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  const foraDaNbv = [];
  let citacoes = 0;
  for (const [k, par] of todas) {
    const texto = par.join(' ');
    const refs = [...texto.matchAll(/\((1Ts|[A-Z][a-z]) (\d+)\.(\d+)\)/g)];
    const aspas = [...texto.matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] || m[2]).filter((q) => !/\{\w+\}/.test(q));
    if (aspas.length && !refs.length) foraDaNbv.push(k + ': citação sem referência (' + aspas[0] + ')');
    for (const r of refs) {
      const livro = LIVROS[r[1]];
      const verso = livro && ((nbv[livro] || [])[Number(r[2]) - 1] || [])[Number(r[3]) - 1];
      if (!verso) { foraDaNbv.push(k + ': referência que não existe (' + r[0] + ')'); continue; }
      for (const q of aspas) { citacoes++; if (!normalizar(verso).includes(normalizar(q))) foraDaNbv.push(k + ': ' + q + ' ' + r[0]); }
    }
  }
  checar(citacoes >= 20, 'os avisos citam a Bíblia com frequência (' + citacoes + ' citações)');
  checar(!foraDaNbv.length, 'toda citação dos avisos está, palavra por palavra, na NBV, com a referência certa' + (foraDaNbv.length ? ' (' + foraDaNbv.join('; ') + ')' : ''));

  // Sem repetir em dias seguidos: para cada lista, 40 pessoas, 400 dias seguidos.
  const CHEIO = { nome: 'Ana', amigo: 'Bento', outros: 2, titulo: 'Grupo', quem: 'você', nDias: '5 dias', marco: 7, faltamTexto: 'uma leitura',
    filha: 'Célula Nova', novoLider: 'Caio', leitura: 'Gênesis 1-3 · Mateus 1', tema: 'Muito bom' };
  const datas = Array.from({ length: 400 }, (_, i) => somaDias('2026-01-01', i));
  let repetiu = [];
  let cicloIncompleto = [];
  for (const [k, lista] of Object.entries(T)) {
    for (let u = 0; u < 40; u++) {
      const escolhas = datas.map((dt) => N.escolherFrase(k, lista, CHEIO, 'pessoa' + u, dt));
      for (let i = 1; i < escolhas.length; i++) if (lista.length > 1 && escolhas[i] === escolhas[i - 1]) repetiu.push(k + ' pessoa' + u + ' ' + datas[i]);
      if (new Set(escolhas.slice(0, lista.length)).size !== lista.length) cicloIncompleto.push(k + ' pessoa' + u);
    }
  }
  checar(!repetiu.length, 'a mesma pessoa nunca recebe a mesma frase em dois dias seguidos, em lista nenhuma' + (repetiu.length ? ' (' + repetiu.slice(0, 3).join(', ') + ')' : ''));
  checar(!cicloIncompleto.length, 'a lista inteira passa antes de uma frase voltar' + (cicloIncompleto.length ? ' (' + cicloIncompleto.slice(0, 3).join(', ') + ')' : ''));
  // A virada do ano não quebra a regra (a conta é por dia corrido, não por dia do ano).
  const virada = ['2026-12-31', '2027-01-01'].map((dt) => N.escolherFrase('toque', T.toque, CHEIO, 'ana', dt));
  checar(virada[0] !== virada[1], 'na virada do ano também não repete');
  // Pessoas diferentes no mesmo dia recebem frases diferentes (não é todo mundo igual).
  const noMesmoDia = new Set(Array.from({ length: 30 }, (_, u) => N.escolherFrase('lembreteComOfensiva', T.lembreteComOfensiva, CHEIO, 'p' + u, '2026-10-09')));
  checar(noMesmoDia.size >= 6, 'no mesmo dia, pessoas diferentes recebem frases diferentes (' + noMesmoDia.size + ' de 30)');
  checar(N.escolherFrase('ofensiva', T.ofensiva, CHEIO, 'ana', '2026-10-09') === N.escolherFrase('ofensiva', T.ofensiva, CHEIO, 'ana', '2026-10-09'),
    'a escolha é determinística: mesma pessoa, lista e dia dão a mesma frase');

  // Pelo caminho de verdade (montarMensagem), com o lembrete da noite de quem lê há dias.
  const monta = (tipo, dados, data, nome = 'Ana Souza') => N.montarMensagem(tipo, dados, { usuario: 'ana', data, nome });
  const noite = datas.slice(0, 60).map((dt) => monta('lembrete', { ofensiva: 12, slot: 19 * 60, ...CHEIO }, dt));
  checar(noite.every((m, i) => !i || m.titulo !== noite[i - 1].titulo), 'o lembrete da noite não repete o título em dias seguidos');
  checar(noite.every((m) => !/[{}]/.test(m.titulo + m.corpo) && m.titulo.length <= 40 && m.corpo.length <= 110), 'o lembrete sai preenchido e dentro do tamanho');
  const semDados = datas.slice(0, 30).map((dt) => monta('volta', { dias: 5 }, dt, ''));
  checar(semDados.every((m) => !/[{}]/.test(m.titulo + m.corpo) && !/\bOi,?\s*[.!]|, \./.test(m.titulo + m.corpo)), 'sem nome e sem a leitura do dia, a frase escolhida não fica com buraco');
  checar(semDados.every((m, i) => !i || m.titulo !== semDados[i - 1].titulo), 'e também não repete em dias seguidos');
  const umDia = datas.slice(0, 40).map((dt) => monta('escudo', { ofensiva: 1 }, dt));
  checar(umDia.every((m) => !/\b1 dias\b/.test(m.titulo + m.corpo)), 'com 1 dia, o aviso diz "1 dia", não "1 dias"');
  const meta = datas.slice(0, 40).map((dt) => monta('metaDoGrupo', { faltam: 1, titulo: 'Grupo', id: 'g' }, dt));
  checar(meta.every((m) => !/Faltam 1\b|\b1 leituras/.test(m.titulo + m.corpo)) && meta.some((m) => /uma leitura/.test(m.titulo + m.corpo)),
    'a meta do grupo concorda com o número ("uma leitura", nunca "faltam 1")');
  const conversa = monta('querConversar', { nome: 'Bia Lima', deUsuario: 'bia' }, '2026-10-09', 'Ana Souza');
  checar(/Bia/.test(conversa.titulo + conversa.corpo) && !/Ana/.test(conversa.titulo + conversa.corpo),
    'no "quer conversar", o nome é de quem pediu a conversa, não de quem recebe');

  // A leitura do dia que o servidor manda junto: o mesmo dia que o app abre.
  const lido = (lidos, dia) => N.leituraDoDia(D.plano, D.reflexoes, { lidos, dia });
  const passagem = (n) => [D.plano[n - 1].antigo, D.plano[n - 1].novo].filter(Boolean).join(' · ');
  checar(lido([1, 2], 1).leitura === passagem(3), 'a leitura do dia é a primeira não lida (dia 3 para quem leu 1 e 2)');
  checar(lido([1, 2], 40).leitura === passagem(40), 'ou o dia escolhido, se ainda não foi lido');
  checar(lido([], undefined).tema === D.reflexoes[1][0].titulo, 'o tema é o título da reflexão daquele dia');
  checar(!lido(D.plano.map((d) => d.numero), 365).leitura, 'quem leu tudo não recebe leitura inventada');
  // R2.1: quem pulou para o dia da célula recebe a leitura dali, como o app (CC.diaDoPlano)
  {
    const L = (e) => N.leituraDoDia(D.plano, D.reflexoes, e).leitura;
    const ate30 = Array.from({ length: 30 }, (_, i) => i + 1);
    const casos = [{ lidos: ate30, dia: 40, pulouPara: 40 }, { lidos: ate30, dia: 33, pulouPara: 40 }, { lidos: [...ate30, 40], dia: 40, pulouPara: 40 },
      { lidos: ate30, dia: 31 }, { lidos: [1, 2, 4], dia: 4 }, { lidos: ate30, dia: 40, pulouPara: 999 }];
    checar(L(casos[0]) === passagem(40) && L(casos[1]) === passagem(40) && L(casos[2]) === passagem(41),
      'ficar em dia: o aviso fala do dia da célula para quem pulou, e não de um pendente');
    checar(casos.every((e) => L(e) === passagem(CC.diaDoPlano(CC.normalizarEstado(e)))), 'ficar em dia: o servidor e o app dizem o mesmo dia');
  }
  // Quem está no Conhecer Jesus: o dia de lá (o primeiro não feito), sem o tema do plano.
  {
    const C = JSON.parse(readFileSync(join(AQUI, 'conteudo', 'conhecer.json'), 'utf8'));
    checar(N.leituraDoConhecer(C, {}).leitura === 'Gênesis 1.1-31 · Gênesis 2.1-3' && N.leituraDoConhecer(C, {}).tema === '', 'Conhecer Jesus: sem nada feito, a leitura é a do dia 1, sem tema');
    checar(N.leituraDoConhecer(C, { conhecidos: { 1: '2026-01-01', 2: '2026-01-02' } }).leitura === 'Isaías 53.1-12', 'Conhecer Jesus: o primeiro dia não feito (dia 3)');
    checar(!N.leituraDoConhecer(C, { conhecidos: Object.fromEntries(C.dias.map((x) => [x.numero, '2026-01-01'])) }).leitura, 'Conhecer Jesus: quem terminou os 14 dias não recebe leitura');
  }
  const comLeitura = datas.slice(0, 60).map((dt) => monta('lembrete', { ofensiva: 0, slot: 19 * 60, ...lido([1, 2], 1) }, dt));
  checar(comLeitura.some((m) => m.corpo.includes(passagem(3))), 'o lembrete às vezes fala da leitura de hoje pelo nome');
}

// =========================================================================
secao('aviso do administrador: a foto sem metadados');
// =========================================================================
{
  const N = await import('./notificacoes.mjs');
  const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64');
  const seg = (marca, dados) => { const c = Buffer.alloc(4); c[0] = 0xff; c[1] = marca; c.writeUInt16BE(dados.length + 2, 2); return Buffer.concat([c, dados]); };
  // EXIF com o IFD do GPS (latitude S), um ICC (APP2), um de fabricante (APP13) e lixo depois do fim
  const tiff = Buffer.from('4d4d002a000000080001882500040000000100000020000000000000000000000001000100020000000253000000' + '00000000', 'hex');
  const exif = seg(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]));
  const sujo = Buffer.concat([jpeg.subarray(0, 20), exif, seg(0xe2, Buffer.from('ICC_PROFILE\0xx')), seg(0xed, Buffer.from('Photoshop 3.0\0')),
    seg(0xfe, Buffer.from('comentario')), jpeg.subarray(20), Buffer.from('trailer com GPS')]);
  const limpo = N.limparMetadados(sujo, 'image/jpeg');
  const marcas = (b) => { const m = []; for (let i = 2; i < b.length - 3 && b[i] === 0xff && b[i + 1] !== 0xda;) { m.push(b[i + 1]); i += 2 + b.readUInt16BE(i + 2); } return m; };
  checar(limpo && !limpo.includes(tiff) && !limpo.includes('Exif') && !limpo.includes('ICC_PROFILE') && !limpo.includes('Photoshop') && !limpo.includes('trailer'),
    'JPEG: saem o EXIF com o GPS, os outros APPn e o que vem depois do fim da imagem');
  checar(limpo && marcas(limpo)[0] === 0xe0 && marcas(limpo).includes(0xfe) && marcas(limpo).every((m) => m < 0xe1 || m > 0xef), 'JPEG: o APP0 (JFIF) e os demais segmentos ficam');
  checar(N.limparMetadados(jpeg, 'image/jpeg').equals(jpeg), 'JPEG sem metadados sai igual');
  checar(N.limparMetadados(jpeg.subarray(0, 40), 'image/jpeg') === null, 'JPEG cortado: null (o servidor recusa)');
  checar(N.limparMetadados(Buffer.concat([jpeg.subarray(0, 20), Buffer.from([0xff, 0xe1, 0xff, 0xff, 0])]), 'image/jpeg') === null, 'JPEG com segmento maior que o arquivo: null');
  const chunk = (nome, d) => { const c = Buffer.alloc(8); c.write(nome, 0, 'latin1'); c.writeUInt32LE(d.length, 4); return Buffer.concat([c, d, d.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  const riff = (corpo) => { const b = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), corpo]); b.writeUInt32LE(b.length - 8, 4); return b; };
  const webp1 = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');
  const vp8x = chunk('VP8X', Buffer.from('2c0000000000000000000000'.slice(0, 20), 'hex'));
  const webpSujo = riff(Buffer.concat([vp8x, chunk('ICCP', Buffer.from('cor')), webp1.subarray(12), chunk('EXIF', tiff), chunk('XMP ', Buffer.from('<x:xmpmeta>GPS</x:xmpmeta>'))]));
  const webpLimpo = N.limparMetadados(webpSujo, 'image/webp');
  checar(webpLimpo && !webpLimpo.includes(tiff) && !webpLimpo.includes('EXIF') && !webpLimpo.includes('xmpmeta') && webpLimpo.includes('ICCP') && webpLimpo.includes('VP8L'),
    'WebP: saem os chunks EXIF e XMP; ficam o ICC e a imagem');
  checar(webpLimpo && webpLimpo.readUInt32LE(4) === webpLimpo.length - 8, 'WebP: o tamanho do RIFF é refeito');
  checar(webpLimpo && webpLimpo[20] === 0x20, 'WebP: no VP8X, as marcas de EXIF e XMP caem e a do ICC fica');
  checar(N.limparMetadados(webp1, 'image/webp').equals(webp1), 'WebP sem metadados sai igual');
  const torto = Buffer.from(webpSujo); torto.writeUInt32LE(9999, 4);
  checar(N.limparMetadados(torto, 'image/webp') === null, 'WebP com tamanho do RIFF maior que o arquivo: null');
  checar(N.limparMetadados(riff(chunk('EXIF', tiff)), 'image/webp') === null, 'WebP sem imagem nenhuma: null');
}

// =========================================================================
secao('rodada de lembretes sem sobreposição');
// =========================================================================
{
  const N = await import('./notificacoes.mjs');
  let soltar;
  let vezes = 0;
  const rodada = N.umaDeCadaVez(() => { vezes++; return new Promise((r) => { soltar = r; }); });
  const primeira = rodada();
  checar(rodada() === false && vezes === 1, 'com a rodada anterior ainda rodando, a seguinte é pulada');
  soltar();
  await primeira;
  rodada();
  checar(vezes === 2, 'terminada a anterior, a próxima roda');
  soltar();
}

// =========================================================================
secao('cofre das anotações (cofre.mjs e servidor)');
// =========================================================================
{
  const { chavesDasNotas, selarEstado, abrirEstado, migrarEstadosCifrados, ehCifrado, CAMPOS_CIFRADOS } = await import('./cofre.mjs');
  const { DatabaseSync, abrirBanco } = await import('./db.mjs');
  const { spawn } = await import('node:child_process');
  const { createServer } = await import('node:net');
  const { randomBytes } = await import('node:crypto');

  // --- a chave ---
  const lanca = (f) => { try { f(); return false; } catch { return true; } };
  checar(lanca(() => chavesDasNotas({ NODE_ENV: 'production' })), 'produção sem CAMINHO_CHAVE_NOTAS não sobe');
  checar(lanca(() => chavesDasNotas({ CAMINHO_CHAVE_NOTAS: 'curta' })), 'chave que não tem 64 hexadecimais é recusada');
  const K = chavesDasNotas({ CAMINHO_TESTE: '1' });
  checar(K.teste && K.atual.length === 32, 'em teste, sem a variável, vale a chave de teste');
  const hex1 = randomBytes(32).toString('hex');
  const hex2 = randomBytes(32).toString('hex');
  const K1 = chavesDasNotas({ NODE_ENV: 'production', CAMINHO_CHAVE_NOTAS: hex1 });
  checar(!K1.teste && K1.impressao !== K.impressao, 'produção com a chave sobe, com outra chave que a de teste');
  checar(CAMPOS_CIFRADOS.includes('notas.*.texto') && CAMPOS_CIFRADOS.includes('notas.*.tags') && CAMPOS_CIFRADOS.includes('notas.*.titulo'), 'a lista dos campos cobre o modelo novo de notas (com o título)');

  // --- selar e abrir ---
  const claro = {
    lidos: [1], marcadoEm: { 1: '2026-03-01' },
    oia: { 1: { o: 'SEGREDO-OIA', i: '', a: '', oracao: 'SEGREDO-ORACAO' }, 2: { o: '', i: '', a: '', oracao: '' } },
    anotacoes: { 'verso:João 3.16': 'SEGREDO-VERSO', 'nota:x': 'SEGREDO-NOTA', 'nota:vazia': '' },
    historia: { antes: 'SEGREDO-ANTES', encontro: '', hoje: 'SEGREDO-HOJE', em: 5 },
    notas: { n1: { tipo: 'oracao', titulo: 'SEGREDO-TITULO', texto: 'SEGREDO-NOTA-NOVA', tags: ['SEGREDO-TAG'], versos: ['João 3:16'] } },
    marcas: { 'João 3:16': { cor: 2, em: 1 } }, foto: 'data:image/jpeg;base64,AAAA',
  };
  const selado = selarEstado(claro, 'ana', K);
  const texto = JSON.stringify(selado);
  checar(!/SEGREDO/.test(texto), 'selado, nenhum texto privado fica em claro');
  checar(ehCifrado(selado.oia[1].o) && selado.oia[2].o === '' && selado.anotacoes['nota:vazia'] === '' && selado.historia.encontro === '',
    'cada texto vira { v, k, iv, tag, dado } e o vazio continua vazio');
  checar(selado.historia.em === 5 && selado.foto === claro.foto && selado.marcas['João 3:16'].cor === 2 && Object.keys(selado.anotacoes).length === 3,
    'a forma do progresso não muda: chaves, datas, marcas e foto ficam como estavam');
  checar(JSON.stringify(abrirEstado(selado, 'ana', K)) === JSON.stringify(claro), 'o dono abre e lê exatamente o que escreveu (também listas)');
  checar(JSON.stringify(selarEstado(selado, 'ana', K)) === texto, 'selar o que já está selado com a chave atual não muda nada');
  const outraVez = selarEstado(claro, 'ana', K);
  checar(outraVez.oia[1].o.iv !== selado.oia[1].o.iv && outraVez.oia[1].o.dado !== selado.oia[1].o.dado, 'cada gravação usa um IV novo');
  checar(lanca(() => abrirEstado(selado, 'bia', K)), 'o texto copiado para a linha de outra pessoa não abre');
  checar(lanca(() => abrirEstado(selado, 'ana', K1)), 'com outra chave não abre');
  const adulterado = JSON.parse(texto);
  const bytes = Buffer.from(adulterado.anotacoes['nota:x'].dado, 'base64');
  bytes[0] ^= 1;
  adulterado.anotacoes['nota:x'].dado = bytes.toString('base64');
  checar(lanca(() => abrirEstado(adulterado, 'ana', K)), 'dado adulterado é recusado');
  const semTag = JSON.parse(texto);
  semTag.historia.antes.tag = Buffer.alloc(16).toString('base64');
  checar(lanca(() => abrirEstado(semTag, 'ana', K)), 'prova (tag) trocada é recusada');

  // os sinais agregados não precisam decifrar
  const contasP = [{ usuario: 'ana', criadaEm: '2026-01-01' }];
  const p1 = montarPainel({ contas: contasP, estados: { ana: claro }, hoje: '2026-03-02' });
  const p2 = montarPainel({ contas: contasP, estados: { ana: selado }, hoje: '2026-03-02' });
  checar(JSON.stringify(p1) === JSON.stringify(p2), 'o painel agregado (escreveu, marcou, história) dá o mesmo com os textos cifrados');
  const conquistaVerso = (e) => (CC.conquistasComNivel(e, '2026-03-02').find((c) => c.id === 'notas') || {}).valor;
  // a nota antiga ("verso:") migra para o modelo novo: conta junto com a nota nova (n1), cifrada ou não
  checar(conquistaVerso(CC.normalizarEstado(selado)) === 2 && conquistaVerso(CC.normalizarEstado(claro)) === 2, 'a conquista das notas em versículos conta igual sem decifrar');
  const migradoSelado = CC.normalizarEstado(selado);
  checar(ehCifrado(migradoSelado.notas['v:João 3.16'].texto) && ehCifrado(migradoSelado.notas.n1.texto) && ehCifrado(migradoSelado.notas.n1.tags)
    && JSON.stringify(abrirEstado(migradoSelado, 'ana', K).notas['v:João 3.16'].texto) === '"SEGREDO-VERSO"',
  'migrar o estado cifrado (sem abrir) não estraga o envelope: a nota antiga muda de lugar e o dono a abre');

  // --- migração e rotação, direto no banco ---
  const pastaM = mkdtempSync(join(tmpdir(), 'cc-cofre-'));
  const dbM = abrirBanco(join(pastaM, 'caminho.db'));
  dbM.prepare('INSERT INTO estados (usuario, dados, atualizado_em) VALUES (?, ?, ?)').run('ana', JSON.stringify(claro), 'x');
  dbM.prepare('INSERT INTO estados (usuario, dados, atualizado_em) VALUES (?, ?, ?)').run('leo', JSON.stringify({ lidos: [2] }), 'x');
  const m1 = migrarEstadosCifrados(dbM, K1);
  const linha = () => dbM.prepare("SELECT dados FROM estados WHERE usuario = 'ana'").get().dados;
  checar(m1.cifrados === 1 && !/SEGREDO/.test(linha()), 'migração: a conta antiga tem os textos cifrados (e só ela é regravada)');
  checar(migrarEstadosCifrados(dbM, K1).cifrados === 0, 'migração idempotente: a segunda vez não muda nada');
  checar(JSON.stringify(abrirEstado(JSON.parse(linha()), 'ana', K1)) === JSON.stringify(claro), 'depois da migração o dono lê tudo de volta');
  const K2 = chavesDasNotas({ CAMINHO_CHAVE_NOTAS: hex2, CAMINHO_CHAVE_NOTAS_ANTERIOR: hex1 });
  const m2 = migrarEstadosCifrados(dbM, K2);
  checar(m2.cifrados === 1 && JSON.parse(linha()).oia[1].o.k === K2.impressao, 'rotação: com a chave nova e a anterior, tudo é recifrado com a nova');
  checar(JSON.stringify(abrirEstado(JSON.parse(linha()), 'ana', chavesDasNotas({ CAMINHO_CHAVE_NOTAS: hex2 }))) === JSON.stringify(claro),
    'rotação: depois dela a chave antiga pode sair');
  fecharBanco(join(pastaM, 'caminho.db'));
  rmSync(pastaM, { recursive: true, force: true });

  // --- o servidor de verdade ---
  const livre = (p) => new Promise((r) => { const s = createServer().once('error', () => r(false)).listen(p, '127.0.0.1', () => s.close(() => r(true))); });
  let PORTA = 0;
  // PORTAS=8720-8739 troca a faixa (máquina com portas reservadas), como em ferramentas/navegador.mjs.
  const [de, ate] = (/^(\d+)-(\d+)$/.exec(process.env.PORTAS || '') || [0, 8801, 8809]).slice(1).map(Number);
  for (let p = de; p <= ate && !PORTA; p++) if (await livre(p)) PORTA = p;
  const pastaS = mkdtempSync(join(tmpdir(), 'cc-cofre-srv-'));
  const base = 'http://127.0.0.1:' + PORTA;
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  let saida = '';
  const subir = (amb = {}) => {
    const s = spawn(process.execPath, [join(AQUI, 'servidor.mjs'), String(PORTA)], {
      env: { ...process.env, CAMINHO_ESTADO: join(pastaS, 'estado.json'), CAMINHO_TESTE: '1', CAMINHO_ADMIN: 'chefe', CAMINHO_CHAVE_NOTAS: hex1, ...amb },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    s.stdout.on('data', (d) => { saida += d; });
    s.stderr.on('data', (d) => { saida += d; });
    return s;
  };
  const no = async () => { for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/existe-conta'); return true; } catch { await dormir(100); } } return false; };
  const parar = async (s) => { s.kill(); for (let i = 0; i < 50; i++) { try { await fetch(base + '/api/existe-conta'); await dormir(100); } catch { return; } } };
  const pedir = (rota, corpo, cookie, metodo) => fetch(base + rota, {
    method: metodo || (corpo ? 'POST' : 'GET'),
    headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}),
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const criar = async (usuario) => {
    const r = await pedir('/api/criar-conta', { usuario, senha: 'senha-' + usuario, nome: usuario, email: usuario + '@teste.com', nascimento: '2000-01-01', consentimento: true });
    return (r.headers.get('set-cookie') || '').split(';')[0];
  };
  const arquivoDb = join(pastaS, 'caminho.db');
  const bancoBruto = () => ['', '-wal'].map((x) => (existsSync(arquivoDb + x) ? readFileSync(arquivoDb + x).toString('latin1') : '')).join('');
  const naLinha = (u, mexer) => {
    const b = new DatabaseSync(arquivoDb);
    try {
      const l = b.prepare('SELECT dados FROM estados WHERE usuario = ?').get(u);
      if (mexer) b.prepare("INSERT OR REPLACE INTO estados (usuario, dados, atualizado_em) VALUES (?, ?, 'x')").run(u, JSON.stringify(mexer(l ? JSON.parse(l.dados) : null)));
      return l && JSON.parse(l.dados);
    } finally { b.close(); }
  };

  let srv = null;
  try {
    checar(PORTA > 0, 'há uma porta livre entre ' + de + ' e ' + ate + ' para o servidor do teste');
    // sem a chave em produção, o servidor recusa subir
    srv = subir({ NODE_ENV: 'production', CAMINHO_TESTE: '', CAMINHO_CHAVE_NOTAS: '' });
    const codigo = await new Promise((r) => { srv.once('exit', r); setTimeout(() => r('ainda vivo'), 8000); });
    checar(codigo === 1 && /CAMINHO_CHAVE_NOTAS/.test(saida), 'servidor em produção sem a chave para na subida e diz o que falta');
    if (codigo === 'ainda vivo') await parar(srv);

    srv = subir();
    checar(await no(), 'o servidor sobe com a chave');
    const ana = await criar('ana.cofre');
    const bia = await criar('bia.cofre');
    const chefe = await criar('chefe');
    const meu = { ...CC.normalizarEstado({}), atualizadoEm: Date.now(), lidos: [1], marcadoEm: { 1: hojeNoFuso(FUSO_PADRAO) },
      oia: { 1: { o: 'SEGREDO-OIA-ANA', i: '', a: '', oracao: 'SEGREDO-ORACAO-ANA' } },
      anotacoes: { 'verso:João 3.16': 'SEGREDO-VERSO-ANA', 'nota:x': 'SEGREDO-NOTA-ANA' },
      historia: { antes: 'SEGREDO-HISTORIA-ANA', encontro: '', hoje: '', em: Date.now() } };
    checar((await pedir('/api/estado', meu, ana, 'PUT')).status === 200, 'o dono grava as anotações');
    checar(!/SEGREDO/.test(bancoBruto()), 'o arquivo do banco (com o WAL) não tem o texto em claro');
    const lido = await (await pedir('/api/estado', null, ana)).json();
    checar(lido.oia[1].oracao === 'SEGREDO-ORACAO-ANA' && lido.notas['v:João 3.16'].texto === 'SEGREDO-VERSO-ANA' && lido.notas['e:nota:x'].texto === 'SEGREDO-NOTA-ANA' && lido.notas['e:nota:x'].contexto === 'nota:x'
      && !lido.anotacoes['verso:João 3.16'] && lido.historia.antes === 'SEGREDO-HISTORIA-ANA',
      'o dono lê de volta, em claro, pelo /api/estado');
    // as cartas pelo servidor: gravam e voltam; uma carta de convite inventada não entra; um aparelho antigo, sem cartas, não as apaga
    {
      const comCartas = { ...lido, atualizadoEm: Date.now() + 500, cartas: { eventos: { 'bau:dia:7': { em: 5, carta: 'mana', raridade: 'prata' },
        'convite:tier:1': { em: 6, carta: 'semente-lancada', raridade: 'linho' } } } };
      checar((await pedir('/api/estado', comCartas, ana, 'PUT')).status === 200, 'o dono grava o estado com cartas');
      await pedir('/api/estado', { ...CC.normalizarEstado({}), atualizadoEm: Date.now() + 600, cartas: undefined }, ana, 'PUT');
      const volta = (await (await pedir('/api/estado', null, ana)).json()).cartas || {};
      checar(volta.eventos && volta.eventos['bau:dia:7'] && volta.eventos['bau:dia:7'].carta === 'mana' && !volta.eventos['convite:tier:1'],
        'no servidor, a carta do baú grava e volta, a de convite que ele não confirma não entra, e o aparelho sem cartas não as apaga');
      // a marca de vista chega de outro aparelho, passa pela conferência do servidor e volta
      await pedir('/api/estado', { ...CC.normalizarEstado({}), atualizadoEm: Date.now() + 700, cartas: { eventos: { 'bau:dia:7': { em: 5, carta: 'mana', raridade: 'prata', visto: 77 } } } }, ana, 'PUT');
      const vista = (await (await pedir('/api/estado', null, ana)).json()).cartas.eventos['bau:dia:7'];
      checar(vista.visto === 77 && vista.carta === 'mana', 'no servidor, a marca de vista da carta do baú grava e volta, sem trocar a carta');
    }
    const outro = await (await pedir('/api/estado', null, bia)).text();
    checar(!/SEGREDO/.test(outro), 'outra pessoa não obtém o texto');
    const painel = await pedir('/api/painel', null, chefe);
    checar(painel.status === 200 && !/SEGREDO/.test(await painel.text()), 'o admin vê o painel, sem texto nenhum');
    // a fusão entre aparelhos continua: outro aparelho manda só uma anotação nova
    const outroAparelho = { ...CC.normalizarEstado({}), atualizadoEm: Date.now() + 1000, anotacoes: { 'nota:y': 'SEGREDO-NOVA' } };
    await pedir('/api/estado', outroAparelho, ana, 'PUT');
    const fundido = await (await pedir('/api/estado', null, ana)).json();
    checar(fundido.notas['e:nota:x'].texto === 'SEGREDO-NOTA-ANA' && fundido.notas['e:nota:y'].texto === 'SEGREDO-NOVA' && fundido.oia[1].o === 'SEGREDO-OIA-ANA',
      'a fusão entre aparelhos junta o cifrado guardado com o que chega');
    const ivAntes = naLinha('ana.cofre').notas['e:nota:x'].texto.iv;
    await pedir('/api/estado', { ...outroAparelho, atualizadoEm: Date.now() + 2000, anotacoes: { 'nota:x': 'SEGREDO-EDITADA' } }, ana, 'PUT');
    checar(naLinha('ana.cofre').notas['e:nota:x'].texto.iv !== ivAntes && naLinha('ana.cofre').notas['e:nota:x'].contexto === 'nota:x', 'o texto editado é gravado com IV novo');

    // "Zerar progresso" pelo servidor: a trilha recomeça, foto e anotações ficam
    const FOTO = 'data:image/jpeg;base64,QUJD';
    await pedir('/api/estado', { ...fundido, atualizadoEm: Date.now() + 3000, foto: FOTO, acertosTotal: 40 }, ana, 'PUT');
    const cheio = await (await pedir('/api/estado', null, ana)).json();
    const agoraZ = Date.now() + 4000;
    const zeradoSrv = { ...cheio, atualizadoEm: agoraZ, zeradoEm: agoraZ };
    for (const campo of CC.PROGRESSO_DA_TRILHA) zeradoSrv[campo] = { ...CC.normalizarEstado({}), xpLegado: 0 }[campo];
    // R1.4: o servidor só aceita reacender com a data na janela de atraso, e o de um mês que ele já
    // tem não muda
    {
      const hojeR = CC.hojeIso();
      const mesR = hojeR.slice(0, 7);
      await pedir('/api/estado', { ...cheio, atualizadoEm: Date.now() + 3100, reacesoEm: { [mesR]: hojeR, '2020-01': '2020-01-05' } }, ana, 'PUT');
      const r1 = (await (await pedir('/api/estado', null, ana)).json()).reacesoEm || {};
      checar(r1[mesR] === hojeR && !r1['2020-01'], 'no servidor, reacender entra com a data de hoje e um mês antigo forjado fica de fora (' + JSON.stringify(r1) + ')');
      // UX4.7: a cópia do reacender (chama_reacesa, v26) acompanha o que o servidor aceitou, para o
      // painel da igreja simular a chama como o Início
      {
        const b = new DatabaseSync(arquivoDb);
        try {
          const linhas = b.prepare("SELECT usuario, data FROM chama_reacesa WHERE usuario LIKE 'ana%'").all().map((l) => l.data).join();
          checar(linhas === hojeR, 'UX4.7: chama_reacesa guarda o reacender aceito (' + linhas + '), sem o mês forjado');
        } finally { b.close(); }
      }
      const outroDia = CC.somaDias(hojeR, hojeR.slice(8) === '01' ? 1 : -1);
      await pedir('/api/estado', { ...cheio, atualizadoEm: Date.now() + 3200, reacesoEm: { [mesR]: outroDia.slice(0, 7) === mesR ? outroDia : hojeR } }, ana, 'PUT');
      const r2 = (await (await pedir('/api/estado', null, ana)).json()).reacesoEm || {};
      checar(r2[mesR] === hojeR && Object.keys(r2).length === 1, 'no servidor, o reacender do mês não muda nem duplica');
    }
    // R2.4: o progresso marcado com o dono de outra conta não entra (a página de quem saiu, que
    // manda o que faltava com o cookie de quem entrou depois)
    {
      const antesO = JSON.stringify(((await (await pedir('/api/estado', null, ana)).json()).lidos || []));
      const r = await pedir('/api/estado', { ...cheio, atualizadoEm: Date.now() + 3250, dono: 'outra-pessoa', lidos: [1, 2, 3, 300], marcadoEm: { 300: CC.hojeIso() } }, ana, 'PUT');
      const depoisO = JSON.stringify(((await (await pedir('/api/estado', null, ana)).json()).lidos || []));
      checar(r.status === 409 && antesO === depoisO, 'no servidor, o progresso de outra conta (dono diferente) é recusado e nada se mistura (' + r.status + ')');
    }
    // R2.2b: o dia 0 no servidor: uma data forjada fora da janela vira hoje, e a que já está gravada
    // não muda
    {
      // o "hoje" do servidor é o do fuso da conta (padrão: São Paulo), não o do processo do
      // teste: entre 21h e meia-noite de Brasília, o dia em UTC já é o seguinte
      const hojeZ = hojeNoFuso(FUSO_PADRAO);
      await pedir('/api/estado', { ...cheio, atualizadoEm: Date.now() + 3300, diaZero: '2020-01-05' }, ana, 'PUT');
      const z1 = (await (await pedir('/api/estado', null, ana)).json()).diaZero;
      checar(z1 === hojeZ, 'no servidor, um dia 0 fora da janela de atraso entra como hoje (' + z1 + ')');
      await pedir('/api/estado', { ...cheio, atualizadoEm: Date.now() + 3400, diaZero: CC.somaDias(hojeZ, -2) }, ana, 'PUT');
      const z2 = (await (await pedir('/api/estado', null, ana)).json()).diaZero;
      checar(z2 === hojeZ, 'no servidor, o dia 0 gravado não muda (' + z2 + ')');
    }
    // R1.1: o aparelho que zera guarda as datas lidas em diasComPalavra; uma data que o servidor
    // nunca viu, fora da janela de atraso, não entra (ninguém inventa anos de leitura assim)
    const datasCheio = [...CC.datasFeitas(cheio)];
    zeradoSrv.diasComPalavra = [...datasCheio, '2020-01-01'];
    checar(cheio.lidos.length === 1 && cheio.acertosTotal === 40 && (await pedir('/api/estado', zeradoSrv, ana, 'PUT')).status === 200, 'o dono zera a trilha');
    const depoisZ = await (await pedir('/api/estado', null, ana)).json();
    checar(!depoisZ.lidos.length && !Object.keys(depoisZ.marcadoEm).length && depoisZ.acertosTotal === 0 && depoisZ.xpLegado === 0,
      'no servidor, zerar recomeça leituras, ofensiva e contadores');
    checar(datasCheio.length === 1 && JSON.stringify(depoisZ.diasComPalavra) === JSON.stringify(datasCheio) && CC.diasComAPalavra(depoisZ) === 1,
      'no servidor, zerar mantém os dias com a Palavra que ele conhecia, e recusa a data inventada (' + JSON.stringify(depoisZ.diasComPalavra) + ')');
    checar(depoisZ.foto === FOTO && depoisZ.notas['e:nota:y'].texto === 'SEGREDO-NOVA' && depoisZ.oia[1].o === 'SEGREDO-OIA-ANA' && depoisZ.historia.antes === 'SEGREDO-HISTORIA-ANA',
      'no servidor, zerar mantém a foto, as anotações, as reflexões e a Minha história');
    checar(!/SEGREDO/.test(bancoBruto()), 'e o que ficou continua cifrado no banco');

    // migração: uma conta de antes do cofre, com texto em claro no banco
    naLinha('bia.cofre', () => ({ ...meu, oia: { 1: { o: 'SEGREDO-ANTIGO-BIA', i: '', a: '', oracao: '' } } }));
    checar(/SEGREDO-ANTIGO-BIA/.test(JSON.stringify(naLinha('bia.cofre'))), 'a conta antiga está em claro antes de reiniciar');
    await parar(srv);
    saida = '';
    srv = subir();
    checar(await no(), 'o servidor sobe de novo');
    checar(!/SEGREDO-ANTIGO-BIA/.test(JSON.stringify(naLinha('bia.cofre'))) && /anotações cifradas no banco: 1/.test(saida), 'na subida a conta antiga é cifrada');
    checar(!/SEGREDO-ANTIGO-BIA/.test(bancoBruto()), 'e o texto em claro não sobra no arquivo do banco nem no WAL');
    checar((await (await pedir('/api/estado', null, bia)).json()).oia[1].o === 'SEGREDO-ANTIGO-BIA', 'e a dona continua lendo o que escreveu');

    // dado adulterado: nada é servido nem gravado por cima
    naLinha('ana.cofre', (e) => { const b = Buffer.from(e.oia[1].o.dado, 'base64'); b[0] ^= 1; e.oia[1].o.dado = b.toString('base64'); return e; });
    const r1 = await pedir('/api/estado', null, ana);
    checar(r1.status === 500 && !/SEGREDO/.test(await r1.text()), 'com o dado adulterado o servidor recusa servir');
    const antesPut = JSON.stringify(naLinha('ana.cofre'));
    const r2 = await pedir('/api/estado', meu, ana, 'PUT');
    checar(r2.status === 500 && JSON.stringify(naLinha('ana.cofre')) === antesPut, 'e não grava nada por cima do que não abriu');

    // Juntos: quem compartilhou um versículo pode apagá-lo; ninguém mais, e só versículo
    {
      const cris = await criar('cris.cofre');
      checar((await pedir('/api/amizade', { acao: 'pedir', usuario: 'cris.cofre' }, ana)).status === 200
        && (await pedir('/api/amizade', { acao: 'aceitar', usuario: 'ana.cofre' }, cris)).status === 200, 'Juntos: ana e cris viram amigas');
      await pedir('/api/novidades/preferencia', { ligado: true }, ana);
      await pedir('/api/novidades/preferencia', { ligado: true }, cris);
      const comp = await pedir('/api/novidades', { tipo: 'versiculo', dados: { ref: 'João 3.16' } }, ana);
      checar(comp.status === 200 && (await comp.json()).publicado, 'Juntos: ana compartilha um versículo');
      const muralDe = async (c) => (await (await pedir('/api/novidades', null, c)).json()).eventos || [];
      const verso = (await muralDe(cris)).find((e) => e.tipo === 'versiculo' && e.autor.usuario === 'ana.cofre');
      const convite = (await muralDe(cris)).find((e) => e.tipo === 'novoProposito' && e.autor.usuario === 'cris.cofre');
      checar(!!verso && !!convite, 'Juntos: a amiga vê o versículo compartilhado (e o convite aceito dela)');
      await pedir('/api/novidades/reagir', { id: verso.id }, cris);
      const alheio = await pedir('/api/novidades/apagar', { id: verso.id }, cris);
      checar(alheio.status === 403 && (await muralDe(cris)).some((e) => e.id === verso.id), 'Juntos: outra pessoa recebe 403 e o versículo fica');
      const marco = await pedir('/api/novidades/apagar', { id: convite.id }, cris);
      checar(marco.status === 400 && (await muralDe(cris)).some((e) => e.id === convite.id), 'Juntos: outro tipo de novidade não se apaga por essa rota, nem pelo autor');
      const semConta = await pedir('/api/novidades/apagar', { id: verso.id });
      checar(semConta.status >= 400 && semConta.status < 500, 'Juntos: sem conta, a rota recusa (' + semConta.status + ')');
      const notaAntes = (await (await pedir('/api/estado', null, ana)).json()).anotacoes;
      const certo = await pedir('/api/novidades/apagar', { id: verso.id }, ana);
      checar(certo.status === 200, 'Juntos: a autora apaga o próprio versículo');
      checar(!(await muralDe(cris)).some((e) => e.id === verso.id) && !(await muralDe(ana)).some((e) => e.id === verso.id),
        'Juntos: o versículo some do mural da amiga e do dela');
      checar(JSON.stringify((await (await pedir('/api/estado', null, ana)).json()).anotacoes) === JSON.stringify(notaAntes),
        'Juntos: apagar não mexe nas notas do versículo na conta');
      const b = new DatabaseSync(arquivoDb);
      const sobra = b.prepare('SELECT COUNT(*) AS n FROM novidades_reacoes WHERE evento = ?').get(verso.id).n
        + b.prepare('SELECT COUNT(*) AS n FROM novidades_eventos WHERE id = ?').get(verso.id).n;
      b.close();
      checar(sobra === 0, 'Juntos: o evento e as reações dele saem do banco');
      checar((await pedir('/api/novidades/apagar', { id: verso.id }, ana)).status === 404, 'Juntos: apagar de novo responde 404');
      // o teto de 3 por dia conta os apagados: apagar e repostar não enche o mural
      for (const ref of ['João 3.17', 'Salmos 23.1']) await pedir('/api/novidades', { tipo: 'versiculo', dados: { ref } }, ana);
      checar((await pedir('/api/novidades', { tipo: 'versiculo', dados: { ref: 'Romanos 8.28' } }, ana)).status === 429,
        'Juntos: o versículo apagado continua contando no teto do dia');
    }

    // apagar a conta leva o progresso cifrado junto
    const apagou = await pedir('/api/apagar-conta', { senha: 'senha-bia.cofre' }, bia);
    checar(apagou.status === 200 && !naLinha('bia.cofre'), 'apagar a conta continua apagando o progresso');
  } finally {
    if (srv) await parar(srv);
    rmSync(pastaS, { recursive: true, force: true });
  }
}

console.log('\n  ' + contagem + ' checagens' + (falhas ? ' · ' + falhas + ' FALHA(S)\n' : ' · todas passaram\n'));
process.exit(falhas ? 1 : 0);
