// A retrospectiva de dezembro (R3.4, docs/fases/r3-temporadas.md) num Chrome sem interface, a
// 390x844, nos temas claro e escuro. O servidor conta como se hoje fosse 15 de dezembro de 2026
// (CAMINHO_DESLOCAR_CALENDARIO, só com CAMINHO_TESTE=1).
// - a célula Videira (o líder e 3 membros) recebe o ano da célula só com números somados (65 dias
//   do plano, 6 temporadas), sem nome de ninguém;
// - a Ana abre "Seu ano na Palavra": os números dela (40 dias do plano, Gênesis, Êxodo e Mateus terminados,
//   4 temporadas, os minutos estimados, o primeiro dia, 10% do plano, o livro mais lido), contados no
//   aparelho, e não os dos outros; a imagem para story sai do aparelho;
// - a mesma tela traz "O ano da célula", com os números somados e a imagem para story;
// - a célula de 2 pessoas não mostra números, só o aviso;
// - o Juntos tem a entrada do ano da célula; a Trilha, em dezembro, a entrada "Seu ano na Palavra".
// Uso: node ferramentas/teste-retrospectiva.mjs   (PORTA=<n>; CHROME=<caminho>; CAPTURAS=<pasta>)
import { spawn } from 'node:child_process';
import { portaLivre, fecharArvore } from './navegador.mjs';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.env.PORTA) || await portaLivre();
const DEPURACAO = await portaLivre();
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CAPTURAS = process.env.CAPTURAS || '';
// PARTES=R3.1 roda só essas partes (todas, sem a variável)
const PARTES = (process.env.PARTES || '').split(',').filter(Boolean);
const quer = (parte) => !PARTES.length || PARTES.includes(parte);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

let falhas = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ok    ' : '  FALHA ') + msg);
  if (!cond) falhas++;
};

const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const atras = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return iso(d); };
const ate = (n) => Array.from({ length: n }, (_, i) => i + 1);

// quantos dias faltam (ou sobram) de hoje até 15/12/2026, no fuso desta máquina (o mesmo das contas)
const DESLOCAR = Math.round((Date.parse('2026-12-15T12:00:00Z') - Date.parse(atras(0) + 'T12:00:00Z')) / 864e5);
const pasta = mkdtempSync(join(tmpdir(), 'cc-retrospectiva-'));
const servidor = spawn(process.execPath, [join(AQUI, 'servidor.mjs'), String(PORTA)], {
  // o calendário e a retrospectiva contam como se hoje fosse 15 de dezembro de 2026 (só com CAMINHO_TESTE=1):
  // o servidor desloca o "hoje" e as datas de leitura pelos mesmos dias
  env: { ...process.env, CAMINHO_ESTADO: join(pasta, 'estado.json'), CAMINHO_TESTE: '1', CAMINHO_DESLOCAR_CALENDARIO: String(DESLOCAR) }, stdio: 'ignore',
});
const base = 'http://127.0.0.1:' + PORTA;
for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/existe-conta'); break; } catch { await dormir(150); } }

const perfil = mkdtempSync(join(tmpdir(), 'cc-retrospectiva-nav-'));
const nav = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=' + DEPURACAO,
  '--user-data-dir=' + perfil, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });

async function alvo() {
  for (let i = 0; i < 80; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:' + DEPURACAO + '/json/list')).json();
      const p = l.find((x) => x.type === 'page');
      if (p) return p.webSocketDebuggerUrl;
    } catch { /* subindo */ }
    await dormir(250);
  }
  throw new Error('sem navegador');
}

const pedir = (rota, corpo, cookie, metodo) => fetch(base + rota, {
  method: metodo || (corpo ? 'POST' : 'GET'),
  headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}),
  body: corpo ? JSON.stringify(corpo) : undefined,
});
// Uma conta (com o fuso do navegador do teste: o "hoje" do servidor é o do fuso da conta) e, se
// vier, o progresso: os dias lidos, todos na data dada.
async function conta(usuario, nome, { celula = '', lidos = [], data = atras(1), datas = null, extra = {} } = {}) {
  const r = await pedir('/api/criar-conta', { usuario, nome, senha: 'senha-' + usuario, email: usuario + '@teste.com', nascimento: '2008-04-05', consentimento: true,
    fuso: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(celula ? { celula } : {}) });
  if (!r.ok) throw new Error('não criou a conta: ' + r.status + ' ' + await r.text());
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  if (lidos.length) {
    const estado = { atualizadoEm: Date.now(), dia: Math.max(...lidos) + 1, lidos, marcadoEm: Object.fromEntries(lidos.map((n, i) => [n, datas ? datas[i] : data])), apelido: nome, ...extra };
    const p = await pedir('/api/estado', estado, cookie, 'PUT');
    if (!p.ok) throw new Error('não gravou o estado: ' + p.status);
  }
  return cookie;
}
const estadoDe = async (cookie) => (await pedir('/api/estado', null, cookie)).json();
try {
  const ws = new WebSocket(await alvo());
  let seq = 0;
  const pend = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || {}); pend.delete(m.id); }
  });
  await new Promise((r) => ws.addEventListener('open', r));
  const cmd = (m, p = {}) => new Promise((res) => { const id = ++seq; pend.set(id, res); ws.send(JSON.stringify({ id, method: m, params: p })); });
  const av = async (e) => (await cmd('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
  const esperar = async (expr, ms = 10000) => { for (let t = 0; t < ms; t += 120) { if (await av(expr)) return true; await dormir(120); } return false; };
  const q = (sel) => 'document.querySelector(' + JSON.stringify(sel) + ')';
  const texto = (sel) => av('(' + q(sel) + ' || {}).textContent || ""');
  const fecharFolhas = () => av('document.querySelectorAll(".cortina, .tela-cheia").forEach((c) => c.remove()); 1');
  const capturar = async (nome, alto = false) => {
    if (!CAPTURAS) return;
    await dormir(700);
    if (alto) { await av('(CC.rolarPara ? CC.rolarPara(0) : scrollTo(0, 0)), 1'); await dormir(400); }
    const { data } = await cmd('Page.captureScreenshot', { format: 'png' });
    const pastaDaParte = join(CAPTURAS, nome.split('-')[0].toUpperCase());
    mkdirSync(pastaDaParte, { recursive: true });
    writeFileSync(join(pastaDaParte, nome + '.png'), Buffer.from(data, 'base64'));
  };
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });

  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cmd('Network.enable');
  await cmd('Page.enable');

  const temaDe = async (nome) => {
    console.log('\n  tema ' + nome);
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: nome === 'escuro' ? 'dark' : 'light' }] });
  };
  const abrir = async () => {
    await cmd('Page.navigate', { url: 'about:blank' });
    await dormir(300);
    await cmd('Page.navigate', { url: base + '/#/' });
  };
  const entrar = async (cookie) => {
    const [nome, valor] = cookie.split('=');
    // um aparelho sem nada guardado: o progresso vem só do servidor
    await cmd('Page.navigate', { url: base + '/entrar.html' });
    await dormir(300);
    await av('localStorage.clear(); sessionStorage.clear(); 1');
    await cmd('Network.clearBrowserCookies');
    await cmd('Network.setCookie', { name: nome, value: valor, url: base });
    await cmd('Network.setCookie', { name: 'cc_logado', value: '1', url: base });
    await abrir();
  };
  // A partida abre folhas (o convite das notificações); o que se testa aqui é o Início por baixo.
  const noInicio = async () => {
    const pronto = await esperar(q('.folha-topo') + ' && CC.quem', 20000);
    await dormir(2500);
    await fecharFolhas();
    await dormir(300);
    await fecharFolhas();
    return pronto;
  };
  // Lê o dia N no papel e espera o Dia lido dele.
  const lerNoPapel = async (n) => {
    await av('location.hash = "#/"; 1');
    await esperar('!document.querySelector(".licao:not(.saindo)")', 4000);
    await av('CC.lerHoje(' + n + '); 1');
    await esperar(q('.leitor [data-papel-discreto]'), 10000);
    await av(q('.leitor [data-papel-discreto]') + '.click(); 1');
    await esperar(q('[data-papel-sim]'));
    await av(q('[data-papel-sim]') + '.click(); 1');
    return esperar('[...document.querySelectorAll(".licao:not(.saindo) .dia-lido h1")].some((h) => h.textContent === "Dia ' + n + ' lido") && ' + q('[data-voltar-trilha]'), 10000);
  };
  const voltarAoInicio = async () => {
    await av('location.hash = "#/"; 1');
    await esperar('!document.querySelector(".licao:not(.saindo)")', 6000);
    await fecharFolhas();
  };
  const cartao = '.folha-topo [data-temporada]';
  // o tom pedido pelo dono, em tudo o que a temporada põe na tela
  const semExagero = (t) => !/[—–!]|jornada|mergulh|poderos|incrível|transforma/i.test(t);

  // a imagem para story, gerada no aparelho, salva como PNG (1080x1920) na pasta das capturas
  const salvarStory = async (expr, nome) => {
    const b64 = await av('(async () => { await CC.story.prepararFontes(); const c = CC.story.tela(); CC.retrospectiva.desenharAno(c.getContext("2d"), ' + expr + '); return c.toDataURL("image/png").split(",")[1]; })()');
    if (!CAPTURAS || !b64) return !!b64;
    mkdirSync(join(CAPTURAS, 'STORY'), { recursive: true });
    writeFileSync(join(CAPTURAS, 'STORY', nome + '.png'), Buffer.from(b64, 'base64'));
    return true;
  };
  // A imagem respeita a área segura do Instagram: nas faixas de 250px de cima e de baixo, só o fundo.
  const faixasLimpas = (expr) => av('(async () => { await CC.story.prepararFontes(); const c = CC.story.tela(); const x = c.getContext("2d"); CC.retrospectiva.desenharAno(x, ' + expr + ');'
    + ' const limpa = (y0) => { const d = x.getImageData(0, y0, 1080, 250).data; for (let i = 0; i < d.length; i += 4) if (d[i] !== 27 || d[i + 1] !== 28 || d[i + 2] !== 26) return false; return true; };'
    + ' return c.width === 1080 && c.height === 1920 && limpa(0) && limpa(1670); })()');

  for (const tema of ['claro', 'escuro']) {
    await temaDe(tema);
    console.log('\n  R3.4 · Retrospectiva de dezembro (15 de dezembro de 2026)\n');
    const t = tema[0];
    // as datas são de dias atrás: o servidor as leva para antes de 15 de dezembro
    const liderC = await conta('lu' + t, 'Lucas', { lidos: ate(20), data: atras(1) });
    const criada = await (await pedir('/api/celula', { acao: 'criar', titulo: 'Célula Videira' }, liderC)).json();
    const { link } = await (await pedir('/api/celula', { acao: 'link', id: criada.proposito.id }, liderC)).json();
    const token = new URL(link).searchParams.get('celula');
    const anaC = await conta('an' + t, 'Ana', { celula: token, lidos: ate(40), data: atras(5) });
    await conta('bru' + t, 'Bruno', { celula: token, lidos: ate(5), data: atras(6) });
    await conta('car' + t, 'Carla', { celula: token });
    const daAna = ((await (await pedir('/api/propositos', null, anaC)).json()).propositos || []).find((p) => p.id === criada.proposito.id);
    const ano = daAna && daAna.anoDaCelula;
    ok(ano && ano.ano === 2026 && ano.pessoas === 4 && ano.diasLidos === 65 && ano.temporadas === 6 && ano.encontros === 0,
      'o servidor manda à Ana o ano da célula, somado: 20 + 40 + 5 + 0 = 65 dias do plano, 2 + 4 = 6 temporadas (' + JSON.stringify(ano) + ')');
    ok(ano && !/"usuario"|@|Ana|Bruno|Carla|Lucas/.test(JSON.stringify(ano)), 'o ano da célula não leva nome nem @ de ninguém');
    // a célula de 2 pessoas
    const dudaC = await conta('du' + t, 'Duda', { lidos: ate(10), data: atras(2) });
    const nova = await (await pedir('/api/celula', { acao: 'criar', titulo: 'Célula Nova' }, dudaC)).json();
    const link2 = (await (await pedir('/api/celula', { acao: 'link', id: nova.proposito.id }, dudaC)).json()).link;
    const eliC = await conta('el' + t, 'Eli', { celula: new URL(link2).searchParams.get('celula'), lidos: ate(8), data: atras(2) });
    const doEli = ((await (await pedir('/api/propositos', null, eliC)).json()).propositos || []).find((p) => p.id === nova.proposito.id);
    ok(doEli && doEli.anoDaCelula && doEli.anoDaCelula.poucos && doEli.anoDaCelula.diasLidos === undefined, 'com 2 pessoas, a célula não recebe números (' + JSON.stringify(doEli && doEli.anoDaCelula) + ')');

    // ---------- a Ana: o ano dela e o da célula ----------
    await entrar(anaC);
    ok(await noInicio(), 'a Ana abre o app');
    await av('location.hash = "#/novidades"; 1');
    ok(await esperar(q('[data-entrada-ano-celula]'), 12000), 'o Juntos tem a entrada "O ano da célula"');
    ok(/O ano da célula em 2026/.test(await texto('[data-entrada-ano-celula]')), 'a entrada diz o ano');
    await av('document.querySelector("[data-calendario]").scrollIntoView({ block: "start" }); scrollBy(0, -90); 1');
    await capturar('r3.4-juntos-entrada-' + tema);
    await av(q('[data-entrada-ano-celula]') + '.click(); 1');
    ok(await esperar(q('[data-retro] .retro-cartao.ativo'), 12000), 'a entrada abre a retrospectiva, em cartões de tela cheia');
    const meu = (await texto('[data-meu-ano]')).replace(/ /g, ' ');
    const ids = await av('[...document.querySelectorAll("[data-retro] .retro-cartao")].map((s) => s.dataset.cartao).join()');
    ok(ids === 'abertura,dias,plano,capitulos,generos,livros-do-ano,livros,temporadas,lugares,pessoas,autor,cartas,celula,encerramento,resumo',
      'os cartões da Ana são só os que têm o que mostrar: sem mês, dia da semana e sequência com 1 data, sem versículos (' + ids + ')');
    ok(/40dias do plano lidos/.test(meu) && /1dia com a Palavra/.test(meu) && /3livros terminados/.test(meu) && /4temporadas concluídas/.test(meu) && /GênesisÊxodoMateus/.test(meu) && semExagero(meu),
      'o ano da Ana: só os números dela (40 dias do plano, 1 dia com a Palavra, 4 temporadas; Gênesis, Êxodo e Mateus, na ordem da Bíblia) (' + meu.slice(0, 200) + ')');
    ok(/\d+minutos de leitura, estimados/.test(meu) && /O primeiro foi \d+º? de dezembro\./.test(meu) && /Você percorreu 10% do plano\./.test(meu)
      && /Os \d com mais capítulos lidos\./.test(meu) && /Gênesis/.test(meu) && /Cerca de \d+ horas de leitura, pela estimativa de cada dia\./.test(meu) && !/sequência|dia da semana|versículo|anotaç/.test(meu),
    'o ano da Ana traz os minutos, o primeiro dia, o trecho do plano e os livros do ano (4), e nada que ela não tem');
    ok(/Contado no seu aparelho\. Só você vê\./.test(await texto('[data-cartao="abertura"]')), 'o primeiro cartão diz que só a pessoa vê o ano dela');
    const cel = (await texto('[data-ano-celula]')).replace(/ /g, ' ');
    ok(/O ano da célula/.test(cel) && /Célula Videira/.test(cel) && /65dias do plano lidos, somando todos/.test(cel) && /6temporadas concluídas/.test(cel) && /4 pessoas contam hoje/.test(cel)
      && !/Bruno|Carla|Lucas/.test(cel) && !/encontro/.test(cel) && !/metas do calendário/.test(cel) && semExagero(cel),
    'o ano da célula: os números somados, sem nomes, sem zeros (' + cel + ')');
    // a navegação: toque à direita avança, à esquerda volta, setas do teclado, barra de progresso, foco
    const posicao = () => av('Number(document.querySelector("[data-retro]").dataset.pos)');
    const tocar = async (x, y = 430) => {
      for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await dormir(250);
    };
    ok(await av('document.querySelectorAll("[data-progresso] i").length') === 15 && await av('document.querySelectorAll("[data-progresso] i.feito").length') === 1, 'a barra de progresso tem um traço por cartão, com o primeiro aceso');
    await capturar('v2-ana-01-abertura-' + tema);
    await tocar(320);
    ok(await posicao() === 1 && await av('document.activeElement && document.activeElement.dataset.cartao') === 'dias' && await av('document.querySelectorAll("[data-progresso] i.feito").length') === 2,
      'um toque à direita avança; o foco vai para o cartão novo (o leitor de tela lê o número e a frase)');
    await capturar('v2-ana-02-dias-' + tema);
    await tocar(40);
    ok(await posicao() === 0, 'um toque à esquerda volta');
    await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await dormir(200);
    ok(await posicao() === 1, 'a seta para a direita do teclado avança');
    ok(await av('[...document.querySelectorAll("[data-retro] .retro-cartao")].every((s) => s.getAttribute("role") === "group" && document.getElementById(s.getAttribute("aria-labelledby")))')
      && await av('!!document.querySelector("[data-fechar][aria-label=Fechar]") && !!document.querySelector("[data-proximo][aria-label]") && !!document.querySelector("[data-retro-aviso][aria-live]")'),
    'para o leitor de tela: cada cartão tem nome, os botões têm rótulo e a troca de cartão é anunciada');
    // contraste do número e das frases sobre o fundo de cada cartão (4,5 ou mais)
    const medirContraste = () => av(`(() => {
      const rgb = (c) => (c.match(/[\\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      const raiz = document.querySelector('[data-retro]');
      raiz.style.transition = 'none';
      const saida = [];
      for (const s of raiz.querySelectorAll('.retro-cartao')) {
        raiz.dataset.fundo = [...s.classList].find((c) => c.startsWith('fundo-')).slice(6);
        const fundo = getComputedStyle(raiz).backgroundColor;
        for (const el of s.querySelectorAll('.retro-valor span, .retro-frase, .retro-rotulo, .retro-numeros span, .retro-pergunta, .retro-legenda li, .retro-pessoas li, .retro-capas li, .retro-ajustes label, .retro-arroba')) saida.push([s.dataset.cartao, razao(getComputedStyle(el).color, fundo)]);
      }
      raiz.style.transition = '';
      return saida.filter(([, r]) => r < 4.5).map(([c, r]) => c + ' ' + r.toFixed(2)).join('; ') || 'ok';
    })()`);
    // os estilos (fase 5): a escolha fica no aparelho, e o contraste vale em cada um
    const escolher = async (estilo) => { await av('document.querySelector("[data-retro-estilo=' + estilo + ']").click(); 1'); await dormir(150); };
    for (const estilo of ['papel', 'noite', 'salvia']) {
      await escolher(estilo);
      const contrastes = await medirContraste();
      ok(contrastes === 'ok' && await av('document.querySelector("[data-retro]").dataset.estilo') === estilo
        && await av('document.querySelector("[data-retro-estilo=' + estilo + ']").getAttribute("aria-pressed")') === 'true',
      'estilo ' + estilo + ': escolhido, marcado, e todo texto de todo cartão com contraste de 4,5 ou mais (' + contrastes + ')');
    }
    await escolher('noite');
    await av('CC.redesenhar(); 1');
    await esperar(q('[data-retro] .retro-cartao.ativo'), 6000);
    ok(await av('document.querySelector("[data-retro]").dataset.estilo') === 'noite' && await av('localStorage.getItem("cc.retro.estilo")') === 'noite', 'o estilo escolhido fica guardado no aparelho e volta no redesenho');
    await escolher('salvia');
    // o @: ligado de saída para quem tem conta, no alto; desligado some e fica assim
    ok(await av('!document.querySelector("[data-retro-mostra-arroba]").hidden') && /^@an/.test(await texto('[data-retro-mostra-arroba]')) && await av(q('[data-retro-arroba]') + '.checked'),
      'o @ da Ana aparece no alto, com a opção "Mostrar meu @" ligada');
    await av(q('[data-retro-arroba]') + '.click(); 1');
    await dormir(150);
    ok(await av('document.querySelector("[data-retro-mostra-arroba]").hidden') && await av('localStorage.getItem("cc.retro.arroba")') === '0', 'desligado, o @ some e a escolha fica no aparelho');
    await av(q('[data-retro-arroba]') + '.click(); 1');
    await av('document.querySelector("[data-retro]").dataset.fundo = "salvia"; 1');
    for (let i = 2; i < 15; i++) {
      await av(q('[data-proximo]') + '.click(); 1');
      await capturar('v2-ana-' + String(i + 1).padStart(2, '0') + '-' + await av('document.querySelector(".retro-cartao.ativo").dataset.cartao') + '-' + tema);
    }
    ok(await posicao() === 14 && await av(q('[data-proximo]') + '.disabled'), 'o último cartão é o resumo, e dali não se avança');
    ok(await av('!!document.querySelector(".retro-cartao.ativo [data-story-meu]") && !!document.querySelector(".retro-cartao.ativo [data-retro-de-novo]")'), 'o resumo tem o botão da imagem para o story e o "Ver de novo"');
    ok(await av('document.documentElement.scrollWidth <= 390'), 'nada passa da largura da tela');
    // as imagens para story: geradas no aparelho
    const exprMeu = 'CC.retrospectiva.dadosMeus(CC.retrospectiva.meuAno(2026))';
    const exprCelula = 'CC.retrospectiva.dadosDaCelula({ titulo: "Célula Videira", anoDaCelula: ' + JSON.stringify(ano) + ' }, 2026)';
    ok(await salvarStory(exprMeu, 'v2-story-meu-ano-ana-' + tema), 'a imagem "Meu ano na Palavra" sai do aparelho');
    ok(await salvarStory(exprCelula, 'v2-story-ano-da-celula-' + tema), 'a imagem "O ano da célula" também');
    const numerosAna = await av('JSON.stringify(' + exprMeu + '.linhas.map(([v, r]) => v + " " + r))');
    ok(numerosAna === JSON.stringify(['1 dia com a Palavra', '130 capítulos', '3 livros terminados', '4 temporadas concluídas', '40 dias do plano lidos']) && await av('!' + exprMeu + '.mapa'),
      'a imagem da Ana: 5 números, os dias com a Palavra na frente, e sem o mapa do ano (1 dia só) (' + numerosAna + ')');
    ok(await faixasLimpas(exprMeu) && await faixasLimpas(exprCelula), 'as duas imagens têm 1080x1920 e deixam livres as faixas de 250px de cima e de baixo');
    await av('window.__aviso = ""; const a = CC.avisar; CC.avisar = (t) => { window.__aviso = t; a(t); }; 1');
    await av(q('.retro-cartao.ativo [data-story-meu]') + '.click(); 1');
    ok(await esperar('/Imagem baixada|Toque de novo/.test(window.__aviso)', 10000), 'o botão "Imagem para o story" gera a imagem (' + await av('window.__aviso') + ')');
    await av(q('[data-retro-de-novo]') + '.click(); 1');
    ok(await posicao() === 0, '"Ver de novo" volta ao primeiro cartão');
    // movimento reduzido: nada anima
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema === 'escuro' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    await av(q('[data-proximo]') + '.click(); 1');
    ok(await av('[...document.querySelectorAll(".retro-cartao.ativo .entra")].every((e) => getComputedStyle(e).animationName === "none")'), 'com movimento reduzido, os cartões entram sem animação');
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema === 'escuro' ? 'dark' : 'light' }] });
    ok(await av('getComputedStyle(document.querySelector(".retro-cartao.ativo .entra")).animationName') === 'retro-entra', 'sem a preferência, entram com a animação suave');
    // um ano cheio (o estado montado aqui no aparelho): todos os cartões e os seus desenhos
    await av(`(() => {
      const ate = '2026-12-15';
      const datas = [];
      let d = '2026-01-05';
      for (let i = 0; datas.length < 150 && d <= ate; i++) { if (new Date(d + 'T12:00:00Z').getUTCDay() === 3 || (i % 11 !== 6 && !(i > 60 && i % 3 === 1))) datas.push(d); d = CC.somaDias(d, 1); }
      const lidos = datas.map((_, i) => i + 1);
      const ms = (x) => new Date(x + 'T12:00:00').getTime();
      const rico = { ...CC.estado(), lidos, marcadoEm: Object.fromEntries(lidos.map((n, i) => [n, datas[i]])), origens: { 3: 'papel', 9: 'papel', 40: 'papel' },
        licoesEm: {}, conhecidos: {}, diaZero: '', diasComPalavra: [], reacesoEm: {},
        cartas: { eventos: { 'bau:7': { em: ms('2026-01-12'), carta: 'a', raridade: 'linho' }, 'bau:14': { em: ms('2026-01-19'), carta: 'b', raridade: 'bronze' }, 'bau:21': { em: ms('2026-01-26'), carta: 'a', raridade: 'prata' }, 'bau:28': { em: ms('2026-02-02'), carta: 'c', raridade: 'ouro' } } },
        marcas: { 'Salmos 23:1': { cor: 1, em: ms('2026-02-10') }, 'João 3:16': { cor: 2, em: ms('2026-04-01') } },
        notas: { n1: { criadaEm: ms('2026-03-01'), versos: [] } } };
      const orig = CC.estado;
      CC.__estado = orig;
      CC.estado = (o) => (o ? orig(o) : rico);
      CC.__hojeRetro = CC.hojeIso;
      CC.hojeIso = () => ate;
      CC.redesenhar();
      return 1;
    })()`);
    ok(await esperar('document.querySelectorAll("[data-retro] .retro-cartao").length > 15', 8000), 'o ano cheio abre');
    const idsRico = await av('[...document.querySelectorAll("[data-retro] .retro-cartao")].map((s) => s.dataset.cartao).join()');
    ok(idsRico === 'abertura,dias,mes,semana,sequencia,plano,capitulos,generos,livros-do-ano,livros,temporadas,lugares,pessoas,autor,cartas,versiculos,celula,encerramento,resumo', 'no ano cheio, um cartão para cada assunto (' + idsRico + ')');
    ok(await av('document.querySelectorAll(".retro-mapa i.cheio").length') === 150 && await av('document.querySelectorAll(".retro-barras").length') === 2
      && await av('document.querySelectorAll(".retro-plano i").length') === 36 && await av('!!document.querySelector(".retro-livro") && !!document.querySelector(".retro-chama svg") && document.querySelectorAll(".retro-selos .arte-trofeu").length > 0 && document.querySelectorAll(".retro-leque i").length === 3'),
    'os desenhos: o mapa do ano (150 dias), as barras dos meses e da semana, o plano em 36 temporadas, o livro aberto, a chama, os selos e as cartas');
    const rico = (await texto('[data-meu-ano]')).replace(/ /g, ' ');
    ok(/Pela tradição: /.test(rico) && /Livros de autoria incerta ficam fora desta conta\./.test(rico) && /Qual foi o livro que mais falou com você em 2026\?/.test(rico)
      && await av('document.querySelectorAll(".retro-capas li").length') === 5 && await av('document.querySelectorAll(".retro-pessoas li").length') === 5
      && await av('document.querySelectorAll(".retro-pizza svg path").length >= 2 && document.querySelectorAll(".retro-capas .capa").length === 5 && document.querySelectorAll(".retro-pilha-barra i").length >= 2'),
    'fase 4 no ano cheio: os gêneros em barra, a pizza dos lugares, 5 personagens, 5 capas, o autor pela tradição e a pergunta do fim');
    ok(semExagero(rico) && !/faltou|perdeu|deixou de|faltam|ranking|mais que|menos que/i.test(rico) && /A versão mais alta foi Ouro\./.test(rico) && /Salmos 23\.1Foi o primeiro que você marcou no ano\./.test(rico) && /E 1 anotação escrita\./.test(rico)
      && /3 deles foram lidos na sua própria Bíblia\./.test(rico) && /Contada como a chama conta, com os escudos\./.test(rico),
    'os textos do ano cheio: calmos, sem o que faltou e sem comparação');
    ok(await av('document.documentElement.scrollWidth <= 390 && [...document.querySelectorAll(".retro-cartao")].every((s) => { s.hidden = false; const ok = s.scrollHeight <= s.clientHeight + 1; s.hidden = !s.classList.contains("ativo"); return ok; })'),
      'nenhum cartão passa da tela de 390x844');
    await av(q('[data-retro-de-novo]') + '.click(); document.getElementById("aviso-flutuante")?.remove(); 1');
    ok(/dias de leitura numa quarta-feira/.test(rico), 'o dia da semana com mais leitura: a quarta-feira');
    for (let i = 0; i < 19; i++) {
      await capturar('v2-cheio-' + String(i + 1).padStart(2, '0') + '-' + await av('document.querySelector(".retro-cartao.ativo").dataset.cartao') + '-' + tema);
      await av(q('[data-proximo]') + '.click(); 1');
    }
    ok(await salvarStory('CC.retrospectiva.dadosMeus(CC.retrospectiva.meuAno(2026))', 'v2-story-meu-ano-cheio-' + tema) && await faixasLimpas('CC.retrospectiva.dadosMeus(CC.retrospectiva.meuAno(2026))')
      && await av('(() => { const d = CC.retrospectiva.dadosMeus(CC.retrospectiva.meuAno(2026)); return !!d.mapa && d.linhas.length === 5 && d.linhas[0][1] === "dias com a Palavra" && d.linhas[2][1] === "dias seguidos, a maior sequência do ano"; })()'),
    'a imagem do ano cheio: o mapa do ano e 5 números (dias com a Palavra, capítulos, sequência...), dentro da área segura');
    for (const estilo of ['papel', 'noite']) {
      await av('localStorage.setItem("cc.retro.estilo", "' + estilo + '"); CC.redesenhar(); 1');
      await esperar('document.querySelector("[data-retro]") && document.querySelector("[data-retro]").dataset.estilo === "' + estilo + '"', 6000);
      await av(q('[data-retro-de-novo]') + '.click(); document.getElementById("aviso-flutuante")?.remove(); 1');
      for (let i = 0; i < 19; i++) {
        await capturar('v2-' + estilo + '-' + String(i + 1).padStart(2, '0') + '-' + await av('document.querySelector(".retro-cartao.ativo").dataset.cartao') + '-' + tema);
        await av(q('[data-proximo]') + '.click(); 1');
      }
      ok(await av('getComputedStyle(document.querySelector("[data-retro]"), "::before").backgroundImage.startsWith("url(\\"data:image/svg+xml")')
        && await av('[...document.querySelectorAll(".retro-cartao.ativo .retro-enfeite g")].some((g) => getComputedStyle(g).display !== "none")')
        && await av('document.documentElement.scrollWidth <= 390 && [...document.querySelectorAll(".retro-cartao")].every((s) => { s.hidden = false; const ok = s.scrollHeight <= s.clientHeight + 1; s.hidden = !s.classList.contains("ativo"); return ok; })'),
      'estilo ' + estilo + ': a textura e o enfeite feitos no aparelho, e nenhum cartão passa da tela');
    }
    // fase 6: o carrossel, uma imagem por cartão, no estilo escolhido, em story e em post
    for (const estilo of ['salvia', 'papel', 'noite']) {
      await av('localStorage.setItem("cc.retro.estilo", "' + estilo + '"); CC.redesenhar(); 1');
      await esperar('document.querySelector("[data-retro]") && document.querySelector("[data-retro]").dataset.estilo === "' + estilo + '"', 6000);
      for (const formato of ['story', 'post']) {
        const r = await av(`(async () => {
          const el = document.querySelector('[data-retro]');
          const m = CC.retrospectiva.meuAno(2026);
          const cels = (CC.minhasCelulas ? CC.minhasCelulas() : []).filter((c) => c.anoDaCelula && c.anoDaCelula.ano === 2026);
          const lista = CC.retrospectiva.cartoes(m, cels, 2026, ', até hoje');
          const imgs = await CC.retrospectiva.exportar.imagens({ el, lista, m, formato: '${formato}' });
          window.__imgs = imgs;
          // a faixa de 250px de cima e de baixo do story: só o fundo (na Sálvia, que não tem textura)
          const limpa = (t) => { const x = t.getContext('2d'); const f = x.getImageData(5, 5, 1, 1).data; for (const y0 of [0, 1670]) { const d = x.getImageData(0, y0, 1080, 250).data; for (let i = 0; i < d.length; i += 4) if (d[i] !== f[0] || d[i + 1] !== f[1] || d[i + 2] !== f[2]) return false; } return true; };
          return { n: imgs.length, ids: imgs.map((x) => x.id).join(), dims: [...new Set(imgs.map((x) => x.tela.width + 'x' + x.tela.height))].join(), menor: Math.min(...imgs.map((x) => x.escala)),
            limpas: '${formato}' === 'story' && '${estilo}' === 'salvia' ? imgs.every((x) => limpa(x.tela)) : true };
        })()`);
        ok(r && r.n === 19 && r.ids === idsRico.split(',').join() && r.dims === (formato === 'story' ? '1080x1920' : '1080x1350') && r.menor > 0.55 && r.limpas,
          'carrossel ' + estilo + ' ' + formato + ': 19 imagens na ordem dos cartões, ' + r.dims + ', nada encolhido demais (' + (r && r.menor.toFixed(2)) + ')' + (estilo === 'salvia' && formato === 'story' ? ', e as faixas de 250px livres' : ''));
        if (CAPTURAS && (tema === 'claro' || (estilo === 'salvia' && formato === 'story'))) {
          mkdirSync(join(CAPTURAS, 'CARROSSEL'), { recursive: true });
          for (let i = 0; i < 19; i++) {
            const b64 = await av('window.__imgs[' + i + '].tela.toDataURL("image/png").split(",")[1]');
            writeFileSync(join(CAPTURAS, 'CARROSSEL', estilo + '-' + formato + '-' + tema + '-' + String(i + 1).padStart(2, '0') + '-' + await av('window.__imgs[' + i + '].id') + '.png'), Buffer.from(b64, 'base64'));
          }
        }
      }
    }
    // "Compartilhar tudo": a folha do sistema com todos os arquivos, onde ela aceita
    await av('window.__nav = { s: navigator.share, c: navigator.canShare }; navigator.canShare = () => true; navigator.share = async (d) => { window.__arquivos = d.files.map((f) => f.name); }; 1');
    await av('[...document.querySelectorAll("[data-retro-formato=story]")].forEach((b) => b.click()); document.querySelector("[data-retro-tudo]").click(); 1');
    ok(await esperar('window.__arquivos && window.__arquivos.length === 19', 30000) && await av('window.__arquivos[0]') === 'geracao-eleita-2026-01-abertura.png',
      '"Compartilhar tudo" manda as 19 imagens de uma vez para a folha do sistema (' + await av('(window.__arquivos || []).slice(0, 2).join(", ")') + ')');
    // sem a folha com arquivos: baixa uma por uma, e no formato post
    await av('navigator.canShare = undefined; window.__baixados = []; HTMLAnchorElement.prototype.__click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__baixados.push(this.download); else this.__click(); }; 1');
    await av('document.querySelector("[data-retro-formato=post]").click(); document.querySelector("[data-retro-tudo]").click(); 1');
    ok(await esperar('window.__baixados.length === 19', 40000) && await av('window.__baixados.every((n) => n.endsWith("-post.png"))') && await av('localStorage.getItem("cc.retro.formato")') === 'post',
      'sem a folha do sistema, as 19 imagens (post 4:5) são baixadas uma a uma, e o formato fica guardado');
    await av('HTMLAnchorElement.prototype.click = HTMLAnchorElement.prototype.__click; navigator.share = window.__nav.s; navigator.canShare = window.__nav.c; localStorage.setItem("cc.retro.formato", "story"); document.getElementById("aviso-flutuante")?.remove(); 1');
    await av('localStorage.setItem("cc.retro.estilo", "salvia"); 1');
    // sem conta (sem @), a opção nem aparece e nada vai no alto
    await av('CC.__quem = CC.quem; CC.quem = null; CC.redesenhar(); 1');
    await esperar(q('[data-retro] .retro-cartao.ativo'), 6000);
    ok(await av('!document.querySelector("[data-retro-arroba]") && document.querySelector("[data-retro-mostra-arroba]").hidden'), 'sem @, nem a opção nem o @ aparecem');
    await av('CC.quem = CC.__quem; 1');
    await av('CC.estado = CC.__estado; CC.hojeIso = CC.__hojeRetro; 1');
    // fechar: o X sai da tela (volta para onde a pessoa estava)
    await av(q('[data-fechar]') + '.click(); 1');
    ok(await esperar('!location.hash.includes("retrospectiva") && !document.querySelector("[data-retro]")', 6000), 'o X fecha a retrospectiva (' + await av('location.hash') + ')');
    // o voltar do aparelho também fecha
    await av('location.hash = "#/perfil/retrospectiva"; 1');
    await esperar(q('[data-retro]'), 8000);
    await av('history.back(); 1');
    ok(await esperar('!document.querySelector("[data-retro]")', 6000), 'o voltar do aparelho (gesto de voltar) fecha a retrospectiva');
    // sem rede, depois da primeira abertura: a peça vem do service worker
    await esperar('navigator.serviceWorker && navigator.serviceWorker.controller', 8000);
    await cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await cmd('Page.navigate', { url: base + '/#/perfil/retrospectiva' });
    await dormir(400);
    await cmd('Page.reload', { ignoreCache: false });
    ok(await esperar(q('[data-retro] .retro-cartao.ativo'), 15000), 'sem rede, a retrospectiva abre de novo (depois da primeira abertura)');
    await cmd('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

    // ---------- dezembro na Trilha ----------
    await av('location.hash = "#/"; 1');
    await esperar(q('.folha-topo [data-temporada]'), 10000);
    await av('CC.__hoje = CC.hojeIso; CC.hojeIso = () => "2026-12-15"; CC.redesenhar(); 1');
    ok(await esperar(q('.folha-topo [data-entrada-retrospectiva="2026"]'), 8000), 'em dezembro, a Trilha tem a entrada "Seu ano na Palavra 2026", logo abaixo da temporada');
    ok(/Seu ano na Palavra 2026/.test(await texto('[data-entrada-retrospectiva]')) && /Só você vê\./.test(await texto('[data-entrada-retrospectiva]')), 'a entrada diz que só a pessoa vê');
    await capturar('r3.4-trilha-entrada-' + tema, true);
    // fora da época (15 de novembro): o relógio de verdade pode estar em dezembro, então o teste fixa a data
    await av('CC.hojeIso = () => "2026-11-15"; CC.redesenhar(); 1');
    ok(await esperar('!' + q('[data-entrada-retrospectiva]'), 8000), 'fora de dezembro, a entrada some');
    await av('CC.hojeIso = CC.__hoje; CC.redesenhar(); 1');

    // ---------- a célula de 2 pessoas ----------
    await entrar(eliC);
    ok(await noInicio(), 'o Eli abre o app');
    await av('location.hash = "#/perfil/retrospectiva"; 1');
    ok(await esperar(q('[data-ano-celula]'), 12000), 'a retrospectiva do Eli abre');
    const pouco = await texto('[data-ano-celula]');
    ok(/aparece quando ela tem 3 pessoas ou mais/.test(pouco) && !/\d+dias/.test(pouco), 'com 2 pessoas, só o aviso, sem números (' + pouco + ')');
    await capturar('r3.4-retrospectiva-poucos-' + tema, true);
  }
} catch (e) {
  falhas++;
  console.log('  FALHA ' + (e && e.stack || e));
} finally {
  fecharArvore(nav, perfil);
  servidor.kill();
  await dormir(300);
  try { rmSync(perfil, { recursive: true, force: true }); } catch { /* fica */ }
  try { rmSync(pasta, { recursive: true, force: true }); } catch { /* fica */ }
}
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo');
process.exit(falhas ? 1 : 0);
