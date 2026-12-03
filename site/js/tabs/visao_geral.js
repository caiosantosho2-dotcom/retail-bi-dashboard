// Aba Visão Geral (spec 5.1, painel v4): 6 KPIs, faturamento ao longo do tempo, faturamento por segmento e faturamento
// por departamento (com o marcador do ano anterior). Métricas que somam vêm dos cubos (somadas aqui); as que não somam,
// prontas de kpis_filtrados.json.
// Depois do tempo, os dois blocos de decisão (spec v4.1): quem o CRM aciona e onde agir no mix.
import { SEGMENTOS, SEM_SEGMENTO, chaveSubconjunto, departamentosPeriodo, gruposPeriodo, somarPeriodo } from '../agregados.js';
import { opcaoQuadrante, ordemDoGrafico } from '../charts/quadrante.js';
import { COR, FONTE, LISTRAS, SEG_CORES, base, criarGrafico, misturar, textoSobre } from '../charts/tema.js';
import { TITULO_TEMPO, carregarTempo, desenharTempo } from '../charts/tempo.js';
import { cabecalhoCard, controleSegmentado, definirEtiquetas, definirInfo, el, erroDeCarga, etiquetaSegmento, info, painelGrafico, preencherTabela } from '../componentes.js';
import { linhas } from '../dados.js';
import { AVISO_COM_EM_PAUSA, CAPACIDADE_PADRAO, ETIQUETA_COM_EM_PAUSA, NOME_QUADRANTE, NOTA_FIXA_CRM, NOTA_SEM_CRESCIMENTO, NOTA_SO_EM_PAUSA, OBJETIVOS, OBJETIVO_PADRAO, capacidadesDe, destaquesDe,
         fraseHistorica, linhaCrm, notaCalibracao, notaRecorte, soEmPausa, subtituloCrm, temEmPausa } from '../decisao_textos.js';
import { fmt } from '../formatar.js';
import { OPACIDADE_FORA, clicar, ligarGrafico } from '../selecao.js';

// dica: o que vai no ⓘ do KPI (v4.2). A regra da variação vale para todos e entra depois da dica.
const KPIS = [
  { metrica: 'faturamento', rotulo: 'Faturamento', formato: fmt.usdGrande, titulo: (v) => fmt.usd(v), soma: true,
    dica: 'Soma do faturamento de todas as lojas no período. Passe o mouse no valor para ver o número exato.' },
  { metrica: 'cestas', rotulo: 'Cestas', formato: fmt.contagem, dica: 'Cestas distintas do período (com um departamento no filtro, as cestas que têm o departamento).' },
  { metrica: 'ticket_medio', rotulo: 'Ticket médio', formato: fmt.usd, dica: 'Faturamento ÷ cestas distintas.' },
  { metrica: 'itens_por_cesta', rotulo: 'Itens por cesta', formato: (v) => fmt.decimal(v, 1), dica: 'Soma das quantidades ÷ cestas distintas.' },
  // Mais desconto não é bom nem ruim por si: a seta fica, a cor de status não.
  { metrica: 'desconto_pct', rotulo: '% de desconto', formato: (v) => fmt.pct(v), neutro: true, soma: true,
    dica: 'Soma dos descontos ÷ valor bruto (nunca a média das porcentagens). Mais desconto não é bom nem ruim por si: a seta fica, sem cor de status.' },
  { metrica: 'clientes_ativos', rotulo: 'Clientes ativos', formato: fmt.contagem,
    dica: 'Comprou nas últimas 8 semanas do período. 4, 13 e 26 semanas terminam na mesma semana, por isso o número se repete.' },
];
const REGRA_VARIACAO = 'Variação: o período contra o mesmo período um ano antes, só nas lojas comparáveis (abertas nos dois; o número delas está acima dos indicadores). Com 2 ou mais departamentos no filtro, só faturamento e desconto somam; os outros mostram "—".';

const NOMES_PERIODO = { '4s': 'últimas 4 semanas', '13s': '13 semanas', '26s': '26 semanas', base: 'base inteira' };
const SEM_FILTRO = { segmentos: new Set(), departamentos: new Set() };
const TOP_DEPTOS = 10;
const PERIODOS_QUADRANTE = ['4s', '13s', '26s'];   // a base inteira não tem arquivo (G2c): sem ano anterior, sem crescimento

let dados;
let blocos;
// Os seletores do bloco do CRM são locais: não são filtro global, e o "Limpar tudo" não mexe neles.
const crm = { capacidade: CAPACIDADE_PADRAO, objetivo: OBJETIVO_PADRAO };

export async function iniciar(container) {
  // v4.3 (item 13): as lojas comparáveis aparecem uma vez, acima dos KPIs (o número é o mesmo para todo filtro do período).
  const lojasKpi = el('p', { class: 'kpis__lojas' });
  const kpis = el('div', { class: 'kpis', role: 'list', 'aria-label': 'Indicadores do período' });
  const semanal = painelGrafico({ titulo: TITULO_TEMPO, subtitulo: '', classe: 'vg-semanal' });
  const segmentos = painelGrafico({ titulo: 'Faturamento por segmento', subtitulo: '', classe: 'vg-segmentos' });
  segmentos.painel.append(el('ul', { class: 'vg-segmentos__lista', 'aria-label': 'Faturamento de cada segmento' }));
  // v4.3 (item 20): o botão "Tabela" fica só aqui e no quadrante.
  const deptos = painelGrafico({ titulo: 'Faturamento por departamento', subtitulo: '', classe: 'vg-deptos', alternavel: true });
  container.classList.add('vg');
  const acionar = montarCrm();
  const quadrante = montarQuadrante();
  container.replaceChildren(lojasKpi, kpis, semanal.painel, segmentos.painel, acionar.painel, quadrante.painel, deptos.painel);

  blocos = { lojasKpi, kpis, semanal, segmentos, deptos, acionar, quadrante,
             graficos: { semanal: criarGrafico(semanal.grafico), segmentos: criarGrafico(segmentos.grafico),
                         deptos: criarGrafico(deptos.grafico), mix: criarGrafico(acionar.mix),
                         quadrante: criarGrafico(quadrante.grafico) } };
  for (const nome of ['semanal', 'segmentos', 'deptos', 'quadrante']) {
    blocos[nome].aoAlternar((tabela) => { if (!tabela) blocos.graficos[nome].resize(); });
  }
  // O ponto do quadrante filtra o departamento, como as barras de departamento; os rótulos e os cortes são silenciosos.
  blocos.graficos.quadrante.on('click', (p) => {
    if (p.componentType === 'series') clicar('departamentos', p.name, p.event?.event);
  });
  ligarGrafico(blocos.graficos.quadrante, 'departamentos');
  // Modelo único de seleção (selecao.js): a barra de departamento filtra o departamento, a fatia do segmento filtra o
  // segmento. "Outros" e "Sem segmento" não filtram.
  blocos.graficos.deptos.on('click', (p) => {
    if (p.seriesName !== 'Ano anterior' && p.name !== 'Outros') clicar('departamentos', p.name, p.event?.event);
  });
  ligarGrafico(blocos.graficos.deptos, 'departamentos');
  blocos.graficos.segmentos.on('click', (p) => {
    if (p.seriesName !== SEM_SEGMENTO) clicar('segmentos', p.seriesName, p.event?.event);
  });
  ligarGrafico(blocos.graficos.segmentos, 'segmentos');

  try {
    const [kf, cp, deps, tempo, acionamento, ...quadrantes] = await Promise.all([
      linhas('kpis_filtrados.json'), linhas('cubo_periodo.json'), linhas('departamentos.json'), carregarTempo(), linhas('acionamento_crm.json'),
      ...PERIODOS_QUADRANTE.map((p) => linhas(`departamentos_quadrante_${p}.json`))]);
    // Departamentos com menos de 0,1% do faturamento das 26 semanas (spec, seção 6): a variação deles leva ⚠.
    dados = { kpisFiltrados: kf, cuboPeriodo: cp, tempo, acionamento,
              quadrantes: Object.fromEntries(PERIODOS_QUADRANTE.map((p, i) => [p, quadrantes[i]])),
              pequenos: new Set(deps.filter((d) => d.amostra_pequena).map((d) => d.departamento)) };
  } catch (erro) {
    erroDeCarga(container, erro);
  }
}

export function atualizar(estado) {
  if (!dados) return;
  const filtros = estado.filtros ?? SEM_FILTRO;
  Object.values(blocos.graficos).forEach((g) => g.resize());
  desenharKpis(estado.periodo, filtros);
  desenharTempo(blocos.semanal, blocos.graficos.semanal, { linhas: dados.tempo[estado.periodo], periodo: estado.periodo, filtros, lojas: lojasComparaveis(estado.periodo) });
  desenharSegmentos(estado.periodo, filtros);
  desenharCrm(estado.manifest);
  desenharQuadrante(estado.periodo, filtros);
  desenharDeptos(estado.periodo, filtros);
}

// --------------------------------------------------------------------------- bloco 1: quem o CRM deve acionar

// v4.3: sem subtítulo (a nota fixa foi para o ⓘ); "última semana da base" é etiqueta; capacidade, objetivo, calibração,
// regras e a comparação de todas as capacidades ficam no ⓘ. Capacidade e objetivo são controles segmentados.
function montarCrm() {
  const cab = cabecalhoCard({ id: 'vg-crm-titulo', titulo: 'Quem o CRM deve acionar' });
  const partes = {
    info: cab.info,
    etiquetas: cab.etiquetas,
    capacidades: el('div', { class: 'vg-crm__opcoes' }),
    objetivos: el('div', { class: 'vg-crm__opcoes' }),
    numeros: el('dl', { class: 'vg-crm__numeros' }),
    mix: el('div', { class: 'vg-crm__mix' }),
    legenda: el('ul', { class: 'vg-crm__legenda', 'aria-label': 'Clientes acionados por segmento' }),
    historico: el('p', { class: 'vg-crm__frase', 'aria-live': 'polite' }),
  };
  const painel = el('section', { class: 'painel vg-crm', 'aria-labelledby': 'vg-crm-titulo' },
    el('header', {}, cab.cabecalho),
    el('div', { class: 'vg-crm__controles' }, partes.capacidades, partes.objetivos),
    el('div', { class: 'vg-crm__corpo' },
      el('div', {},
        el('h3', { class: 'vg-crm__secao' }, 'Esta semana'),
        partes.numeros, partes.mix, partes.legenda,
        el('p', { class: 'vg-crm__nota' }, el('a', { class: 'rodape__link', href: 'metodologia.html' }, 'Como o modelo foi avaliado'))),
      el('div', {},
        el('h3', { class: 'vg-crm__secao' }, 'No teste histórico'),
        partes.historico)));
  return { painel, ...partes };
}

function numeroCrm(rotulo, valor, exato, dica) {
  return el('div', {},
    el('dt', {}, rotulo, dica ? info(rotulo, dica) : null),
    el('dd', { title: exato }, valor));
}

/** Desenha só com o que está no arquivo: troca junto com os dois seletores (números, mix, notas e comparação). */
function desenharCrm(manifest) {
  const a = blocos.acionar;
  const modelo = linhaCrm(dados.acionamento, crm.capacidade, crm.objetivo, 'modelo');
  const redesenhar = (mudanca) => () => { Object.assign(crm, mudanca); desenharCrm(manifest); };

  a.capacidades.replaceChildren(controleSegmentado('vg-crm__controle', 'Capacidade',
    capacidadesDe(dados.acionamento).map((n) => ({ rotulo: fmt.contagem(n), ligado: n === crm.capacidade, aoClicar: redesenhar({ capacidade: n }) }))));
  a.objetivos.replaceChildren(controleSegmentado('vg-crm__controle', 'Objetivo',
    Object.entries(OBJETIVOS).map(([chave, o]) => ({ rotulo: o.rotulo, ligado: chave === crm.objetivo, aoClicar: redesenhar({ objetivo: chave }) }))));

  a.numeros.replaceChildren(
    numeroCrm('Clientes acionados', fmt.contagem(modelo.capacidade), fmt.contagem(modelo.capacidade)),
    numeroCrm('Pausas esperadas', fmt.decimal(modelo.pausas_esperadas, 1), fmt.decimal(modelo.pausas_esperadas, 2)),
    numeroCrm('Faturamento de 26 semanas em jogo', fmt.usdGrande(modelo.faturamento_26s_em_jogo), fmt.usd(modelo.faturamento_26s_em_jogo),
      'Soma do faturamento de 26 semanas dos clientes da lista. Não é o dinheiro em risco.'));

  const mix = SEGMENTOS.map((s) => ({ segmento: s, clientes: modelo.mix_segmentos[s] }));
  const presentes = mix.filter((m) => m.clientes > 0);
  const tituloMix = `Clientes acionados por segmento, capacidade ${modelo.capacidade}`;
  blocos.graficos.mix.setOption({
    ...base(tituloMix, `${tituloMix}: ${mix.map((m) => `${m.segmento} ${m.clientes}`).join('; ')}.`),
    grid: { left: 0, right: 0, top: 2, bottom: 2 },
    tooltip: { trigger: 'item', formatter: (p) => `${p.seriesName}: ${fmt.contagem(p.value)} de ${fmt.contagem(modelo.capacidade)} clientes` },
    xAxis: { type: 'value', max: modelo.capacidade, show: false },
    yAxis: { type: 'category', data: ['Clientes'], show: false },
    // O segmento não se aplica a este bloco: a barra só informa, sem gesto de seleção.
    series: presentes.map((m, i) => ({
      name: m.segmento, type: 'bar', stack: 'mix', barWidth: 20, cursor: 'default', data: [m.clientes],
      itemStyle: { color: SEG_CORES[m.segmento], borderColor: COR.superficie, borderWidth: 1,
                   borderRadius: [i === 0 ? 4 : 0, i === presentes.length - 1 ? 4 : 0, i === presentes.length - 1 ? 4 : 0, i === 0 ? 4 : 0] },
    })),
  }, { notMerge: true });
  // v4.3 (item 14): a lista mostra só os segmentos com clientes; com um só, a frase diz que são todos dele.
  a.legenda.replaceChildren(...(presentes.length === 1
    ? [el('li', { class: 'vg-crm__legenda-item vg-crm__legenda-item--todos' },
      etiquetaSegmento(`Todos os ${fmt.contagem(modelo.capacidade)} são ${presentes[0].segmento}`, SEG_CORES[presentes[0].segmento]))]
    : presentes.map((m) => el('li', { class: 'vg-crm__legenda-item' },
      etiquetaSegmento(m.segmento, SEG_CORES[m.segmento]), el('span', { class: 'vg-crm__contagem' }, fmt.contagem(m.clientes))))));

  const foto = manifest?.janelas?.['26s']?.semana_fim;
  const ultima = manifest?.janelas?.base?.semana_fim;
  definirEtiquetas(a.etiquetas, [[foto && foto === ultima ? 'última semana da base' : foto ? `semana ${foto} da base` : 'foto fixa']]);

  // "No teste histórico": só a capacidade escolhida, com X (modelo) e Y (regra simples) em destaque.
  const frase = (n) => fraseHistorica(crm.objetivo, linhaCrm(dados.acionamento, n, crm.objetivo, 'modelo'), linhaCrm(dados.acionamento, n, crm.objetivo, 'regra_simples'));
  const f = frase(crm.capacidade);
  a.historico.dataset.capacidade = crm.capacidade;
  a.historico.dataset.vencedor = f.vencedor;
  // v4.3 (item 7): sem "O modelo ganha."; com a regra simples na frente (ou empate), a conclusão aparece em destaque.
  a.historico.replaceChildren(...f.pedacos.map((p) => (typeof p === 'string' ? p : el('strong', { class: 'vg-crm__destaque' }, p.forte))),
    ...(f.conclusao ? [' ', el('strong', {}, f.conclusao)] : []));

  const vencedores = capacidadesDe(dados.acionamento).map((n) => `${fmt.contagem(n)}, ${{ modelo: 'modelo', regra: 'regra simples', empate: 'empate' }[frase(n).vencedor]}`).join('; ');
  definirInfo(a.info, [
    NOTA_FIXA_CRM,
    `${subtituloCrm(crm.capacidade, crm.objetivo)}.`,
    `Foto fixa${foto ? ` da semana ${foto}, a última da base` : ''}: não muda com o período nem com o segmento. O departamento não se aplica.`,
    notaCalibracao(modelo),
    `No teste histórico: modelo contra a regra simples ("mais tempo sem comprar"), na média das fotos do teste. ${f.detalhe}`,
    `Quem ganha em cada capacidade (${OBJETIVOS[crm.objetivo].rotulo.toLowerCase()}): ${vencedores}.`,
    'Capacidade e objetivo são escolhas deste bloco: não são filtros globais, e o "Limpar tudo" não mexe neles.',
  ]);
}

// --------------------------------------------------------------------------- bloco 2: onde agir no mix

function montarQuadrante() {
  const p = painelGrafico({ titulo: 'Onde agir no mix de departamentos', subtitulo: '', classe: 'vg-quadrante', alternavel: true });
  const lista = el('ol', { class: 'vg-quadrante__lista', 'aria-label': 'Departamentos para defender primeiro' });
  const nota = el('p', { class: 'vg-quadrante__nota', role: 'status' });
  const titulo = el('h3', { class: 'vg-crm__secao' }, 'Defender primeiro');
  const lado = el('div', { class: 'vg-quadrante__lado' }, titulo, lista);
  p.painel.append(lado, nota);
  return { ...p, lado, lista, nota, botao: p.painel.querySelector('.botao-tabela') };
}

/** Sem gráfico (base inteira ou recorte vazio) só a nota fica; ao voltar, o gráfico ou a tabela reaparecem como estavam. */
function mostrarGraficoQuadrante(mostrar) {
  const q = blocos.quadrante;
  const tabela = q.botao.getAttribute('aria-pressed') === 'true';
  q.grafico.hidden = !mostrar || tabela;
  q.tabela.hidden = !mostrar || !tabela;
  q.botao.hidden = !mostrar;
  q.lado.hidden = !mostrar;
  q.painel.dataset.vazio = String(!mostrar);
  if (mostrar) blocos.graficos.quadrante.resize();
}

function desenharQuadrante(periodo, filtros) {
  const q = blocos.quadrante;
  const subconjunto = chaveSubconjunto(filtros.segmentos);
  const recorte = dados.quadrantes[periodo]?.filter((l) => l.subconjunto === subconjunto) ?? [];
  const segmentos = filtros.segmentos.size ? [...filtros.segmentos].join(', ') : 'todos os segmentos';
  const semPeriodo = periodo === 'base';

  // v4.2: o subtítulo diz o que o gráfico cruza; período e segmentos já estão na barra lateral; cortes, regras e o clique vão para o ⓘ.
  q.subtitulo.textContent = 'Participação vs. crescimento contra o total do período e segmento';
  const regras = ['Departamentos com amostra pequena ficam de fora.',
    'Investir: participação baixa, crescimento alto. Manter: participação alta, crescimento alto. Defender: participação alta, crescimento abaixo do total. Rever: participação baixa, crescimento baixo.',
    '"Defender primeiro": os 3 departamentos de Defender que mais perdem em US$ contra o crescimento do total do período e segmento. O número no ponto é a posição na lista.',
    'Clique num ponto para filtrar o departamento; clique de novo para voltar; Ctrl + clique soma. Os outros pontos têm o nome no tooltip.'];

  if (semPeriodo || !recorte.length || soEmPausa(subconjunto)) {
    definirEtiquetas(q.etiquetas, []);
    definirInfo(q.info, [`Período e segmento: ${NOMES_PERIODO[periodo]}, ${segmentos}.`, ...regras]);
    q.nota.textContent = semPeriodo ? NOTA_SEM_CRESCIMENTO : soEmPausa(subconjunto) ? NOTA_SO_EM_PAUSA : notaRecorte(recorte);
    mostrarGraficoQuadrante(false);
    return;
  }

  mostrarGraficoQuadrante(true);
  const { corte_participacao: corteP, corte_crescimento: corteC } = recorte[0];
  definirEtiquetas(q.etiquetas, [['lojas comparáveis'], temEmPausa(subconjunto) ? [ETIQUETA_COM_EM_PAUSA, 'aviso'] : null]);
  definirInfo(q.info, [
    `Cortes: participação ${fmt.taxa(corteP)} (mediana) e crescimento ${fmt.variacao(corteC)} (total do período e segmento). Crescimento comparável: só as lojas abertas nos dois anos. O eixo da participação é logarítmico.`,
    temEmPausa(subconjunto) ? AVISO_COM_EM_PAUSA : null,
    ...regras]);
  const titulo = `Onde agir no mix de departamentos, ${NOMES_PERIODO[periodo]}`;
  blocos.graficos.quadrante.setOption(opcaoQuadrante(recorte, filtros.departamentos, titulo, blocos.graficos.quadrante.getWidth()), { notMerge: true });

  const destaques = destaquesDe(recorte);
  // v4.3 (item 17): na lista, o dinheiro curto; o valor exato fica no title e na tabela.
  q.lista.replaceChildren(...destaques.map((l) => el('li', { class: 'vg-quadrante__item', dataset: { departamento: l.departamento } },
    el('span', {}, l.departamento), el('span', { class: 'vg-quadrante__gap', title: fmt.gap(l.valor_gap) }, fmt.gapCurto(l.valor_gap)))));
  q.lado.querySelector('.vg-crm__secao').hidden = !destaques.length;
  // O departamento filtrado pode estar fora do recorte (amostra pequena): sem a nota, todos os pontos ficariam apagados sem motivo aparente.
  const ausentes = [...filtros.departamentos].filter((d) => !recorte.some((l) => l.departamento === d));
  // O aviso de "Em pausa" virou etiqueta; a nota fica com o que explica a lista curta ou um ponto ausente.
  q.nota.textContent = [notaRecorte(recorte), ausentes.length ? `Fora do gráfico por amostra pequena: ${ausentes.join(', ')}.` : ''].filter(Boolean).join(' ');

  preencherTabela(q.tabela, [
    { titulo: 'Departamento', valor: (l) => l.departamento },
    { titulo: 'Participação', valor: (l) => fmt.pct(l.participacao), numero: true },
    { titulo: 'Crescimento', valor: (l) => fmt.pct(l.crescimento), numero: true },
    { titulo: 'Quadrante', valor: (l) => NOME_QUADRANTE[l.quadrante] },
    { titulo: 'Contra o total do período e segmento', valor: (l) => fmt.gap(l.valor_gap), numero: true },
    { titulo: 'Destaque', valor: (l) => l.destaque ?? '', numero: true },
  ], ordemDoGrafico(recorte), titulo);
}

// --------------------------------------------------------------------------- KPIs

/** Os 6 KPIs do período e do filtro, no formato do card: valor, comparável, ano anterior, variação, lojas, amostra. */
function kpisDoFiltro(periodo, filtros) {
  const deps = [...filtros.departamentos];
  const departamento = deps.length === 0 ? 'todos' : deps.length === 1 ? deps[0] : null;
  const subconjunto = chaveSubconjunto(filtros.segmentos);
  const k = departamento && dados.kpisFiltrados.find((l) => l.periodo === periodo && l.subconjunto === subconjunto && l.departamento === departamento);
  const s = somarPeriodo(dados.cuboPeriodo, periodo, filtros);
  const razao = (a, b) => (a === null || b === null || b === 0 ? null : a / b);
  const variacao = (a, b) => (a === null || b === null || b === 0 ? null : a / b - 1);
  const lojas = dados.kpisFiltrados.find((l) => l.periodo === periodo && l.subconjunto === 'todos' && l.departamento === 'todos').lojas_comparaveis;
  const saida = {
    faturamento: { valor: s.faturamento, valor_comparavel: s.faturamento_comparavel, valor_ano_anterior: s.faturamento_ano_anterior,
                   variacao_pct: variacao(s.faturamento_comparavel, s.faturamento_ano_anterior), lojas_comparaveis: lojas },
    desconto_pct: { valor: razao(s.desconto, s.valor_bruto), valor_comparavel: razao(s.desconto_comparavel, s.valor_bruto_comparavel),
                    valor_ano_anterior: razao(s.desconto_ano_anterior, s.valor_bruto_ano_anterior), lojas_comparaveis: lojas },
  };
  saida.desconto_pct.variacao_pct = variacao(saida.desconto_pct.valor_comparavel, saida.desconto_pct.valor_ano_anterior);
  for (const m of ['cestas', 'ticket_medio', 'itens_por_cesta', 'clientes_ativos']) {
    if (!departamento) { saida[m] = { indisponivel: true }; continue; }
    saida[m] = k
      ? { valor: k[m], valor_comparavel: k[`${m}_comparavel`], valor_ano_anterior: k[`${m}_ano_anterior`], variacao_pct: k[`${m}_variacao_pct`],
          lojas_comparaveis: m === 'clientes_ativos' ? null : k.lojas_comparaveis, amostra_pequena: k.amostra_pequena }
      : { valor: null, valor_comparavel: null, valor_ano_anterior: null, variacao_pct: null, lojas_comparaveis: null, semDados: true };
  }
  return saida;
}

function desenharKpis(periodo, filtros) {
  const valores = kpisDoFiltro(periodo, filtros);
  const lojas = lojasComparaveis(periodo);
  blocos.lojasKpi.textContent = lojas === null || lojas === undefined
    ? 'Base inteira: sem ano anterior para comparar'
    : `Variação contra o ano anterior em ${fmt.contagem(lojas)} lojas comparáveis`;
  const cards = KPIS.map((cfg) => {
    const k = valores[cfg.metrica];
    if (k.semDados) {
      return el('article', { class: 'kpi', role: 'listitem' },
        el('div', { class: 'kpi__cabecalho' }, el('h3', { class: 'kpi__rotulo' }, cfg.rotulo), info(cfg.rotulo, [cfg.dica, REGRA_VARIACAO])),
        el('p', { class: 'kpi__valor' }, '—'),
        el('p', { class: 'kpi__nota' }, 'sem compras neste período e segmento'));
    }
    if (k.indisponivel) {
      return el('article', { class: 'kpi', role: 'listitem' },
        el('div', { class: 'kpi__cabecalho' }, el('h3', { class: 'kpi__rotulo' }, cfg.rotulo), info(cfg.rotulo, [cfg.dica, REGRA_VARIACAO])),
        el('p', { class: 'kpi__valor' }, '—'),
        el('p', { class: 'kpi__nota' }, 'selecione um departamento para ver este indicador'));
    }
    let variacao;
    if (k.variacao_pct === null || k.variacao_pct === undefined) {
      variacao = el('p', { class: 'kpi__nota' }, periodo === 'base' ? 'sem ano anterior na base' : 'sem comparação');
    } else {
      const tom = cfg.neutro ? 'neutro' : k.variacao_pct >= 0 ? 'bom' : 'critico';
      // v4.3 (item 13): o número de lojas está acima da linha; aqui fica só a exceção dos clientes ativos.
      variacao = el('p', { class: 'kpi__variacao' },
        el('span', { class: `variacao variacao--${tom}` }, fmt.variacao(k.variacao_pct)),
        ' vs. ano anterior',
        k.lojas_comparaveis === null ? el('span', { class: 'kpi__nota' }, 'sem filtro de loja') : null);
    }
    return el('article', { class: 'kpi', role: 'listitem' },
      el('div', { class: 'kpi__cabecalho' }, el('h3', { class: 'kpi__rotulo' }, cfg.rotulo), info(cfg.rotulo, [cfg.dica, REGRA_VARIACAO])),
      el('p', { class: 'kpi__valor', title: cfg.titulo && k.valor !== null ? cfg.titulo(k.valor) : null }, cfg.formato(k.valor)),
      variacao,
      k.amostra_pequena ? el('p', { class: 'aviso-amostra' }, '⚠ amostra pequena') : null);
  });
  blocos.kpis.replaceChildren(...cards);
}

// --------------------------------------------------------------------------- comuns

const lojasComparaveis = (periodo) => dados.kpisFiltrados.find((l) => l.periodo === periodo && l.subconjunto === 'todos' && l.departamento === 'todos').lojas_comparaveis;
const variacaoDe = (atual, anterior) => (atual === null || !anterior ? null : atual / anterior - 1);
/** Variação com o aviso de amostra pequena nos departamentos com menos de 0,1% do faturamento. */
const variacaoDep = (d) => (dados.pequenos.has(d.departamento) ? `⚠ ${fmt.variacao(d.variacao)}` : fmt.variacao(d.variacao));
const avisoDep = (d) => (dados.pequenos.has(d.departamento) ? '<br>⚠ amostra pequena: menos de 0,1% do faturamento' : '');

// --------------------------------------------------------------------------- faturamento por segmento

function desenharSegmentos(periodo, filtros) {
  // O gráfico que filtra não se filtra: mostra todos os grupos e destaca os segmentos selecionados.
  const grupos = gruposPeriodo(dados.cuboPeriodo, periodo, filtros).filter((g) => g.faturamento > 0);
  const total = grupos.reduce((a, g) => a + g.faturamento, 0);
  grupos.forEach((g) => { g.pct = total ? g.faturamento / total : 0; });
  const selecionados = filtros.segmentos;
  const fora = (g) => selecionados.size > 0 && !selecionados.has(g);
  const cor = (g) => (g === SEM_SEGMENTO ? COR.outros : SEG_CORES[g]);
  const comRotulo = (g) => g.pct >= 0.08;
  blocos.segmentos.subtitulo.textContent = 'Quanto do faturamento vem de cada segmento';
  definirEtiquetas(blocos.segmentos.etiquetas, []);
  definirInfo(blocos.segmentos.info, [
    'O segmento é fixo: atributo do cliente, calculado nas 26 semanas, e vale para todo o histórico dele. Todas as lojas.',
    '"Sem segmento" (listrado): clientes sem compra nas 26 semanas.',
    'A % de cada segmento está na barra; quando a parte é estreita demais para o número, ele vai para a lista.',
    'Clique numa parte da barra para filtrar o segmento; clique de novo para desfazer; Ctrl + clique soma. "Sem segmento" não filtra.',
  ]);
  const titulo = `Faturamento por segmento, ${NOMES_PERIODO[periodo]}`;
  blocos.graficos.segmentos.setOption({
    ...base(titulo, `${titulo}: ` + grupos.map((g) => `${g.grupo} ${fmt.pct(g.pct)} (${fmt.usdGrande(g.faturamento)})`).join('; ') + '.'),
    grid: { left: 0, right: 0, top: 4, height: 22 },
    tooltip: { trigger: 'item', formatter: (p) => {
      const g = grupos[p.seriesIndex];
      const acao = g.grupo === SEM_SEGMENTO ? '<br>Clientes sem compra nas 26 semanas: não têm segmento'
        : selecionados.has(g.grupo) ? '<br>Clique de novo para desfazer' : '<br>Clique para filtrar; Ctrl + clique soma';
      return `${g.grupo}: ${fmt.usd(g.faturamento)}<br>${fmt.taxa(g.pct)} do faturamento${acao}`;
    } },
    xAxis: { type: 'value', max: 1, show: false },
    yAxis: { type: 'category', data: ['Faturamento'], show: false },
    series: grupos.map((g, i) => ({
      name: g.grupo, type: 'bar', stack: 'total', barWidth: 22, cursor: g.grupo === SEM_SEGMENTO ? 'default' : 'pointer',
      data: [g.pct],
      // v4.3 (item 4): fora da seleção, a parte é pintada já clara (cor misturada ao branco) com opacidade 1: assim o rótulo
      // por cima não herda a opacidade e a cor dele é escolhida sobre a cor que se vê.
      itemStyle: { color: fora(g.grupo) ? misturar(cor(g.grupo), OPACIDADE_FORA) : cor(g.grupo), opacity: 1, borderColor: COR.superficie, borderWidth: 1,
                   decal: g.grupo === SEM_SEGMENTO ? LISTRAS : undefined,
                   borderRadius: i === 0 ? [4, 0, 0, 4] : i === grupos.length - 1 ? [0, 4, 4, 0] : 0 },
      // v4.3 (item 4): a cor do rótulo é escolhida sobre a cor que a parte tem na tela (apagada ou não), sempre a 4,5:1.
      label: { show: comRotulo(g), position: 'inside', color: textoSobre(cor(g.grupo), fora(g.grupo) ? OPACIDADE_FORA : 1),
               fontSize: FONTE.rotulo, fontWeight: FONTE.pesoForte, formatter: () => fmt.taxa(g.pct) },
    })),
  }, { notMerge: true });
  // Rótulo direto de cada segmento (nome e valor), na ordem da barra: a cor nunca fica sozinha. v4.3 (item 14): a % não
  // se repete; ela aparece na lista só quando a parte da barra é estreita demais para o rótulo.
  blocos.segmentos.painel.querySelector('.vg-segmentos__lista').replaceChildren(...grupos.map((g) => el('li', {
    class: 'vg-segmentos__item', 'data-fora': String(fora(g.grupo)) },
  etiquetaSegmento(g.grupo, cor(g.grupo)),
  el('span', { class: 'vg-segmentos__pct' }, comRotulo(g) ? '' : fmt.taxa(g.pct)),
  el('span', { class: 'vg-segmentos__valor', title: fmt.usd(g.faturamento) }, fmt.usdGrande(g.faturamento)))));
  preencherTabela(blocos.segmentos.tabela, [
    { titulo: 'Segmento', valor: (g) => g.grupo },
    { titulo: 'Faturamento', valor: (g) => fmt.usd(g.faturamento), numero: true },
    { titulo: '% do total', valor: (g) => fmt.pct(g.pct), numero: true },
  ], grupos, titulo);
}

// --------------------------------------------------------------------------- departamentos (com o ano anterior)

function desenharDeptos(periodo, filtros) {
  // O gráfico que filtra não se filtra: mostra todos os departamentos e destaca os selecionados (cross-filter).
  // Com ano anterior, as barras são das lojas comparáveis do período, para o traço do ano anterior ser das mesmas lojas.
  const selecionados = filtros.departamentos;
  const comAnterior = periodo !== 'base';
  const lista = departamentosPeriodo(dados.cuboPeriodo, periodo, filtros)
    .map((d) => ({ departamento: d.departamento, valor: (comAnterior ? d.faturamento_comparavel : d.faturamento) ?? 0,
                   anterior: comAnterior ? d.faturamento_ano_anterior ?? 0 : null }))
    .filter((d) => d.valor > 0)
    .sort((a, b) => b.valor - a.valor || a.departamento.localeCompare(b.departamento));
  const total = lista.reduce((a, d) => a + d.valor, 0);
  const linhasDeps = lista.filter((d, i) => i < TOP_DEPTOS || selecionados.has(d.departamento));
  const resto = lista.filter((d) => !linhasDeps.includes(d));
  if (resto.length) {
    linhasDeps.push({ departamento: 'Outros', valor: resto.reduce((a, d) => a + d.valor, 0),
                      anterior: comAnterior ? resto.reduce((a, d) => a + d.anterior, 0) : null });
  }
  linhasDeps.forEach((d) => { d.pct = d.valor / total; d.variacao = comAnterior ? variacaoDe(d.valor, d.anterior) : null; });
  const fora = (d) => selecionados.size > 0 && !selecionados.has(d.departamento);
  blocos.deptos.subtitulo.textContent = comAnterior ? `Os ${TOP_DEPTOS} maiores; traço: um ano antes` : `Os ${TOP_DEPTOS} maiores, sem ano anterior`;
  definirEtiquetas(blocos.deptos.etiquetas, [comAnterior ? [`${fmt.contagem(lojasComparaveis(periodo))} lojas comparáveis`] : null]);
  definirInfo(blocos.deptos.info, [
    comAnterior
      ? `Nas ${fmt.contagem(lojasComparaveis(periodo))} lojas comparáveis; o traço escuro é o mesmo período um ano antes, nas mesmas lojas.`
      : 'Todas as lojas: a base inteira não tem ano anterior.',
    `Os ${TOP_DEPTOS} maiores departamentos e os filtrados; o resto soma em "Outros".`,
    '⚠ na variação: departamento com menos de 0,1% do faturamento (amostra pequena).',
    'Clique numa barra para filtrar o departamento; clique de novo para desfazer; Ctrl + clique soma. "Outros" não filtra.',
  ]);
  const titulo = `Faturamento por departamento, ${NOMES_PERIODO[periodo]}`;
  const nomes = linhasDeps.map((d) => d.departamento);
  blocos.graficos.deptos.setOption({
    ...base(titulo, `${titulo}. Barras horizontais em ordem decrescente: `
      + linhasDeps.map((d) => `${d.departamento} ${fmt.usdGrande(d.valor)}${comAnterior ? `, ${fmt.variacao(d.variacao)} contra ${fmt.usdGrande(d.anterior)} um ano antes` : ''}`).join('; ') + '.'),
    grid: { left: 8, right: 128, top: comAnterior ? 22 : 4, bottom: 4, containLabel: true },
    legend: comAnterior ? { top: 0, right: 0, data: ['Faturamento', 'Ano anterior'], selectedMode: false } : undefined,
    tooltip: { trigger: 'item', formatter: (p) => {
      const d = linhasDeps[p.dataIndex];
      const acao = d.departamento === 'Outros' ? '' : selecionados.has(d.departamento)
        ? '<br>Clique de novo para desfazer' : '<br>Clique para filtrar; Ctrl + clique soma';
      const anterior = comAnterior ? `<br>Um ano antes: ${fmt.usd(d.anterior)}<br>Variação: ${fmt.variacao(d.variacao)}` : '';
      return `${d.departamento}<br>${fmt.usd(d.valor)}, ${fmt.taxa(d.pct)} do período${anterior}${avisoDep(d)}${acao}`;
    } },
    xAxis: { type: 'value', axisLabel: { show: false }, splitLine: { show: false } },
    yAxis: { type: 'category', inverse: true, data: nomes, axisLabel: { color: COR.textoPrimario, fontSize: FONTE.rotulo }, axisLine: { show: false } },
    series: [
      { name: 'Faturamento', type: 'bar', barMaxWidth: 16, barCategoryGap: '30%', cursor: 'pointer',
        data: linhasDeps.map((d) => ({ value: d.valor,
          itemStyle: { color: d.departamento === 'Outros' ? COR.outros : COR.serie, borderRadius: [0, 4, 4, 0], opacity: fora(d) ? OPACIDADE_FORA : 1 } })),
        itemStyle: { color: COR.serie } },
      ...(comAnterior ? [{
        // O traço do ano anterior: uma marca fina sobre a barra, na mesma escala (sem segundo eixo).
        name: 'Ano anterior', type: 'scatter', symbol: 'rect', symbolSize: [3, 20], cursor: 'pointer', z: 3,
        data: linhasDeps.map((d) => ({ value: [d.anterior, d.departamento], itemStyle: { opacity: fora(d) ? OPACIDADE_FORA : 1 } })),
        itemStyle: { color: COR.textoPrimario },
      }] : []),
      // Rótulo depois da barra e do traço (o que for mais longe), para o traço nunca cobrir o número.
      { name: 'rótulo', type: 'scatter', symbolSize: 0, silent: true, tooltip: { show: false },
        // v4.3 (item 4): rótulo em texto principal (fora da seleção, --text-secondary), nunca com a opacidade da barra.
        data: linhasDeps.map((d) => ({ value: [Math.max(d.valor, d.anterior ?? 0), d.departamento], label: { color: fora(d) ? COR.textoSecundario : COR.textoPrimario } })),
        label: { show: true, position: 'right', distance: 6, color: COR.textoPrimario, fontSize: FONTE.rotulo, opacity: 1,
                 formatter: (p) => { const d = linhasDeps[p.dataIndex]; return `${fmt.usdGrande(d.valor)} (${comAnterior ? variacaoDep(d) : fmt.taxa(d.pct)})`; } } },
    ],
  }, { notMerge: true });
  preencherTabela(blocos.deptos.tabela, [
    { titulo: 'Departamento', valor: (d) => d.departamento },
    { titulo: comAnterior ? 'Faturamento (comparáveis)' : 'Faturamento', valor: (d) => fmt.usd(d.valor), numero: true },
    { titulo: '% do período', valor: (d) => fmt.pct(d.pct), numero: true },
    ...(comAnterior ? [{ titulo: 'Um ano antes', valor: (d) => fmt.usd(d.anterior), numero: true },
                       { titulo: 'Variação', valor: (d) => fmt.variacao(d.variacao), numero: true }] : []),
    { titulo: 'No filtro', valor: (d) => (selecionados.has(d.departamento) ? 'sim' : '') },
  ], linhasDeps, titulo);
}
