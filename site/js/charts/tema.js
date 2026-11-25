export const cssVar = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
const px = (nome) => parseFloat(cssVar(nome));

export const SEG_CORES = {
  'Fiéis': cssVar('--seg-fieis'),
  'Regulares': cssVar('--seg-regulares'),
  'Esporádicos': cssVar('--seg-esporadicos'),
  'Em pausa': cssVar('--seg-em-pausa'),
};
export const SEGMENTOS = Object.keys(SEG_CORES);

// Cores de função fora dos segmentos (v4.2: tema claro, todas lidas de tokens.css).
export const COR = {
  serie: cssVar('--data-primaria'),
  secundaria: cssVar('--data-secundaria'),
  outros: cssVar('--seg-outros'),
  anoAnterior: cssVar('--data-anterior'),
  textoPrimario: cssVar('--text-primary'),
  textoSecundario: cssVar('--text-secondary'),
  textoMudo: cssVar('--text-muted'),
  textoSobreCor: cssVar('--text-on-color'),
  superficie: cssVar('--surface-panel'),
  // Faixa de destaque estrutural (não é dado): a mesma cor do hover.
  sombreado: cssVar('--surface-raised'),
  grade: cssVar('--grid'),
  eixo: cssVar('--axis'),
  sequencial: ['--seq-1', '--seq-2', '--seq-3', '--seq-4', '--seq-5', '--seq-6'].map(cssVar),
  // Índice contra uma média (afinidade): primária abaixo de 100, neutro no 100, rosa escurecido acima.
  divergente: ['--div-neg-3', '--div-neg-2', '--div-neg-1', '--div-mid', '--div-pos-1', '--div-pos-2', '--div-pos-3'].map(cssVar),
  status: { baixo: cssVar('--status-good'), medio: cssVar('--status-warning'), alto: cssVar('--status-critical') },
  // Quadrantes do "Onde agir no mix": áreas de fundo, sempre com o nome no canto.
  quadrante: { investir: cssVar('--quad-investir'), manter: cssVar('--quad-manter'),
               defender: cssVar('--quad-defender'), rever: cssVar('--quad-rever') },
};

// Tamanhos de texto dos gráficos (v4.2: nada abaixo de 13 px). Quem precisar de um tamanho explícito usa estes.
export const FONTE = {
  familia: cssVar('--font-ui'),
  eixo: px('--chart-fs-axis'),
  rotulo: px('--chart-fs-label'),
  legenda: px('--chart-fs-legend'),
  tooltip: px('--chart-fs-tooltip'),
  peso: Number(cssVar('--fw-body')),
  pesoForte: Number(cssVar('--fw-strong')),
};

// v5 (B3): medir e quebrar rótulos antes de passar ao ECharts. O overflow 'break' do ECharts não parte "MEAT/MEAT" e
// deixava o texto passar da largura reservada, cortado à esquerda do gráfico. Aqui a quebra é só entre palavras e depois de
// "/", e o ECharts recebe as linhas prontas (com "\n"), então mede a largura de verdade.
let medidor = null;
/** Largura em px de um texto na fonte dos rótulos dos gráficos. */
export function larguraTexto(texto, peso = FONTE.peso, tamanho = FONTE.rotulo) {
  medidor ??= document.createElement('canvas').getContext('2d');
  medidor.font = `${peso} ${tamanho}px ${FONTE.familia}`;
  return Math.max(...String(texto).split('\n').map((l) => medidor.measureText(l).width));
}

/** Quebra o texto em linhas de até `largura` px, só entre palavras e depois de "/"; uma palavra maior fica inteira. */
export function quebrarRotulo(texto, largura, peso = FONTE.peso, tamanho = FONTE.rotulo) {
  const pedacos = String(texto).match(/[^\s/]+\/?|\s+/g) ?? [];
  const linhas = [];
  let atual = '';
  for (const p of pedacos) {
    const tentativa = atual + p;
    if (atual.trim() && /\S/.test(p) && larguraTexto(tentativa.trimEnd(), peso, tamanho) > largura) {
      linhas.push(atual.trimEnd());
      atual = p;
    } else {
      atual = tentativa;
    }
  }
  if (atual.trim()) linhas.push(atual.trimEnd());
  return linhas.join('\n');
}

function luminancia(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
}
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** A cor que a marca tem na tela com opacidade (sobre o painel branco). v4.3: as partes de barra fora da seleção são
 *  pintadas com esta cor e opacidade 1, para o rótulo por cima não herdar a opacidade da barra. */
export function misturar(hex, opacidade) {
  const canal = (h, i) => parseInt(h.replace('#', '').slice(i, i + 2), 16);
  const fundo = COR.superficie;
  return `#${[0, 2, 4].map((i) => Math.round(canal(hex, i) * opacidade + canal(fundo, i) * (1 - opacidade)).toString(16).padStart(2, '0')).join('')}`;
}
/**
 * Cor do texto escrito sobre uma marca colorida: a de maior contraste entre o texto principal e o branco. v4.3: com a marca
 * apagada (fora da seleção), a conta usa a cor que ela tem de fato na tela, para o rótulo nunca cair abaixo de 4,5:1.
 */
export const textoSobre = (cor, opacidade = 1) => {
  const real = opacidade < 1 ? misturar(cor, opacidade) : cor;
  return contraste(real, COR.textoSobreCor) >= contraste(real, COR.textoPrimario) ? COR.textoSobreCor : COR.textoPrimario;
};
/** Listras de "Sem segmento" (v4.3): o 5º grupo da barra se distingue dos 4 segmentos pela textura, não só pela cor. */
export const LISTRAS = { symbol: 'rect', symbolSize: 1, dashArrayX: [1, 0], dashArrayY: [3, 3], rotation: Math.PI / 4, color: 'rgba(255,255,255,0.55)' };

export const NOME_TEMA = 'varejo-claro';

const eixo = () => ({
  axisLine: { lineStyle: { color: COR.eixo } },
  axisTick: { show: false },
  axisLabel: { color: COR.textoMudo, fontSize: FONTE.eixo, fontWeight: FONTE.peso },
  nameTextStyle: { color: COR.textoMudo, fontSize: FONTE.eixo, fontWeight: FONTE.peso },
  splitLine: { lineStyle: { color: COR.grade, type: 'solid' } },
});

/** O tema único de todos os gráficos: cores e tamanhos vêm dos tokens. */
export function registrarTema() {
  echarts.registerTheme(NOME_TEMA, {
    color: [COR.serie, COR.secundaria, SEG_CORES['Esporádicos'], SEG_CORES['Em pausa'], COR.outros],
    backgroundColor: 'transparent',
    textStyle: { color: COR.textoSecundario, fontFamily: FONTE.familia, fontSize: FONTE.rotulo, fontWeight: FONTE.peso },
    title: { textStyle: { color: COR.textoPrimario, fontSize: 17, fontWeight: FONTE.pesoForte } },
    // v4.3: um padrão só de legenda, a bolinha, igual ao ponto das etiquetas de HTML.
    legend: { textStyle: { color: COR.textoSecundario, fontSize: FONTE.legenda, fontWeight: FONTE.peso }, icon: 'circle', itemWidth: 10, itemHeight: 10 },
    tooltip: {
      backgroundColor: COR.superficie,
      borderColor: cssVar('--border'),
      textStyle: { color: COR.textoPrimario, fontSize: FONTE.tooltip, fontWeight: FONTE.peso },
    },
    categoryAxis: eixo(),
    valueAxis: eixo(),
    timeAxis: eixo(),
    logAxis: eixo(),
    radar: { axisName: { color: COR.textoSecundario, fontSize: FONTE.rotulo } },
    line: { lineStyle: { width: 2 }, symbol: 'none' },
    bar: { barMaxWidth: 28, itemStyle: { borderRadius: [0, 4, 4, 0] } },
  });
}

// Modo alto contraste: textura (aria.decal) em todos os gráficos, desligada por padrão.
let altoContraste = false;
const graficos = new Set();

/** Opções comuns a todo gráfico: título para o leitor de tela (escondido na tela) e aria ligado. */
export function base(titulo, descricao) {
  return {
    title: { text: titulo, show: false },
    aria: { enabled: true, decal: { show: altoContraste }, ...(descricao ? { label: { description: descricao } } : {}) },
    animationDuration: 300,
  };
}

export function criarGrafico(el) {
  const grafico = echarts.init(el, NOME_TEMA, { renderer: 'canvas' });
  graficos.add(grafico);
  return grafico;
}

export function definirAltoContraste(ativo) {
  altoContraste = ativo;
  graficos.forEach((g) => g.setOption({ aria: { enabled: true, decal: { show: ativo } } }));
}

// Redimensionamento com debounce de 150 ms; ao trocar de aba, o gráfico que ficou visível recalcula o tamanho.
let temporizador;
// Gráfico descartado (dispose) sai da lista: o DOM dele não existe mais.
const redimensionar = () => graficos.forEach((g) => {
  if (g.isDisposed()) graficos.delete(g);
  else if (g.getDom().offsetParent) g.resize();
});
const agendar = () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(redimensionar, 150);
};
window.addEventListener('resize', agendar);
window.addEventListener('aba-visivel', () => requestAnimationFrame(redimensionar));
// v4.2: a barra lateral de filtros muda a largura da área dos gráficos sem mudar a janela (abrir, fechar, fonte
// carregando): quem observa é a área de conteúdo, não só a janela.
if (typeof ResizeObserver !== 'undefined') {
  const area = document.querySelector('.conteudo');
  if (area) new ResizeObserver(agendar).observe(area);
}

if (typeof echarts !== 'undefined') registrarTema();
else console.warn('ECharts não carregou: tema não registrado.');
