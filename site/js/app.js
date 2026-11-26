import { definirAltoContraste } from './charts/tema.js';
import { carregar, linhas } from './dados.js';
import { iniciarFiltros } from './filtros.js';
import { sobreOsDados } from './componentes.js';

// Estado global: as abas reagem a ele, nunca umas às outras. Os filtros (estado.filtros) são criados por filtros.js.
export const estado = { periodo: '26s', manifest: null, abaVisivel: null, filtros: { segmentos: new Set(), departamentos: new Set() } };

// Cada aba é um módulo com iniciar(container, estado) e, se depender do período, atualizar(estado).
const MODULOS = {
  'painel-visao-geral': () => import('./tabs/visao_geral.js'),
  'painel-categoria': () => import('./tabs/categoria.js'),
  'painel-produtos': () => import('./tabs/produtos.js'),
};
// O período vale em todas as abas (redesenho v3, 0.2); o que não muda com ele leva uma nota no próprio bloco.
// Abas em que os filtros de segmento ou de departamento não se aplicam (spec 5.0 e 5.3): ficam desabilitados, com nota.
const SEM_SEGMENTO = new Set();
const SEM_DEPARTAMENTO = new Set();
// O que não muda com o período ou não se aplica à aba (redesenho v3, 0.2): uma nota curta na linha de filtros.
// v4.2: a nota de Cestas & Marcas foi para o ⓘ do card da rede (tabs/produtos.js); a linha fica para notas futuras.
const NOTAS = {};
const iniciados = new Map();

const abas = [...document.querySelectorAll('[role="tab"]')];
const abasAtivas = abas.filter((a) => a.getAttribute('aria-disabled') !== 'true');
const notaFiltro = document.getElementById('nota-filtro');

async function mostrarModulo(idPainel) {
  if (!iniciados.has(idPainel)) {
    const container = document.getElementById(idPainel);
    // Publicação nova entre abrir a página e abrir a aba: a versão antiga sumiu, então a página recarrega inteira na nova
    // (recarregarVersaoNova vem do scripts/versionar_site.py e só existe no site publicado).
    const carregarModulo = MODULOS[idPainel]().catch((erro) => {
      if (window.recarregarVersaoNova?.()) return new Promise(() => {});
      throw erro;
    });
    iniciados.set(idPainel, carregarModulo.then(async (m) => {
      await m.iniciar(container, estado);
      return m;
    }));
  }
  const modulo = await iniciados.get(idPainel);
  modulo.atualizar?.(estado);
}

export function selecionarAba(idPainel, { focar = false } = {}) {
  const aba = abasAtivas.find((a) => a.getAttribute('aria-controls') === idPainel);
  for (const a of abasAtivas) {
    const ativa = a === aba;
    a.setAttribute('aria-selected', String(ativa));
    a.tabIndex = ativa ? 0 : -1;
    document.getElementById(a.getAttribute('aria-controls')).hidden = !ativa;
  }
  if (focar) aba.focus();
  estado.abaVisivel = idPainel;
  document.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-disabled', String(SEM_SEGMENTO.has(idPainel))));
  document.getElementById('botao-departamentos').setAttribute('aria-disabled', String(SEM_DEPARTAMENTO.has(idPainel)));
  notaFiltro.textContent = NOTAS[idPainel] ?? '';
  notaFiltro.hidden = !NOTAS[idPainel];
  mostrarModulo(idPainel).then(() => window.dispatchEvent(new CustomEvent('aba-visivel', { detail: idPainel })));
}

// Correção de 26/11/2026: um clique numa aba antes do fim da inicialização (manifest e filtros ainda carregando) só anota
// a aba pedida, e a inicialização abre essa aba no lugar da Visão Geral. Antes, a aba abria e logo depois a Visão Geral
// passava por cima dela, com a aba já desenhada, só que escondida.
let pronto = false;
let abaPedida = null;
for (const aba of abasAtivas) {
  aba.addEventListener('click', () => {
    if (pronto) selecionarAba(aba.getAttribute('aria-controls'));
    else abaPedida = aba.getAttribute('aria-controls');
  });
}

document.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
  const i = abasAtivas.indexOf(document.activeElement);
  if (i < 0) return;
  const destino = {
    ArrowRight: abasAtivas[(i + 1) % abasAtivas.length],
    ArrowLeft: abasAtivas[(i - 1 + abasAtivas.length) % abasAtivas.length],
    Home: abasAtivas[0],
    End: abasAtivas[abasAtivas.length - 1],
  }[e.key];
  if (!destino) return;
  e.preventDefault();
  if (!pronto) { abaPedida = destino.getAttribute('aria-controls'); destino.focus(); return; }
  selecionarAba(destino.getAttribute('aria-controls'), { focar: true });
});

// Filtro mudou (botão, chip, lista, etiqueta ou clique num gráfico): só a aba visível redesenha agora; as outras
// redesenham quando forem mostradas (mostrarModulo chama atualizar).
window.addEventListener('filtros-mudaram', () => {
  for (const [idPainel, promessa] of iniciados) {
    if (!document.getElementById(idPainel).hidden) promessa.then((m) => m.atualizar?.(estado));
  }
});

const contraste = document.getElementById('alto-contraste');
contraste.addEventListener('click', () => {
  const ativo = contraste.getAttribute('aria-pressed') !== 'true';
  contraste.setAttribute('aria-pressed', String(ativo));
  definirAltoContraste(ativo);
});

// v4.2: no celular (< 768 px) a barra lateral de filtros vira um painel, aberto pelo botão "Filtros" da barra de cima.
// No desktop o botão e o fundo escuro ficam escondidos pelo CSS e a barra está sempre à vista.
const app = document.getElementById('app');
const abrirFiltros = document.getElementById('abrir-filtros');
const fecharFiltros = document.getElementById('fechar-filtros');
const fundoFiltros = document.getElementById('filtros-fundo');
function mostrarFiltros(abrir) {
  app.dataset.filtrosAbertos = String(abrir);
  abrirFiltros.setAttribute('aria-expanded', String(abrir));
  fundoFiltros.hidden = !abrir;
  (abrir ? fecharFiltros : abrirFiltros).focus();
}
abrirFiltros.addEventListener('click', () => mostrarFiltros(true));
fecharFiltros.addEventListener('click', () => mostrarFiltros(false));
fundoFiltros.addEventListener('click', () => mostrarFiltros(false));
// Esc fecha o painel, esteja o foco onde estiver. Na captura, antes do modelo de seleção (selecao.js): o preventDefault
// avisa que o Esc já foi usado e a seleção não é limpa junto. Com a lista de departamentos aberta, o Esc fecha só a lista.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || app.dataset.filtrosAbertos !== 'true') return;
  if (e.target.closest?.('#popover-departamentos')) return;
  e.preventDefault();
  mostrarFiltros(false);
}, true);

async function carregarManifest() {
  try {
    estado.manifest = await carregar('manifest.json');
    sobreOsDados(estado.manifest, { link: { href: 'metodologia.html', texto: 'Metodologia e validação' } });
    // A lista de abertura do manifest (o que bytes_abertura mede). Quem usa o arquivo depois recebe a mesma promessa;
    // se um falhar aqui, a aba que precisar dele tenta de novo e mostra o erro no próprio bloco.
    for (const { nome, carga } of estado.manifest.arquivos) {
      if (carga === 'abertura') carregar(nome).catch((erro) => console.error(erro));
    }
  } catch (erro) {
    sobreOsDados(null, { erro });
  }
}

await carregarManifest();
try {
  iniciarFiltros(estado, await linhas('departamentos.json'));
} catch (erro) {
  console.error(erro);
}
pronto = true;
selecionarAba(abaPedida ?? 'painel-visao-geral');
