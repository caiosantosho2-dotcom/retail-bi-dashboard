// Textos e linhas do bloco "Quem compra A e não leva B" (spec v5, B2 e B5; gold G51 a G56). Sem DOM, para o teste rodar
// no Node (tests/vazamento_textos.test.mjs). Todo número vem da linha do JSON ou do manifest; a única comparação é se o
// intervalo de 95% inclui o zero, e ela não vira número.
import { fmt } from './formatar.js';

/** O bloco é sempre de todos os clientes (G54, opção c): as linhas dos 4 segmentos ficam na gold e no JSON, fora da tela. */
export const SEGMENTO_BLOCO = 'todos';
export const CAMPANHAS_PADRAO = 5;
/** Linhas da tabela: as 10 primeiras pela ordem das campanhas (decisão do Caio na aprovação do plano da Parte B). */
export const LINHAS_TABELA = 10;

export const TITULO = 'Quem compra A e não leva B';
export const SUBTITULO = 'Clientes que compram A com frequência e nunca levam B';
export const ETIQUETAS = ['últimas 26 semanas da base', 'todos os clientes'];
export const COLUNAS = ['Se compra', 'Não leva', 'Clientes sem B', 'Levam B', 'Valor potencial'];

const doBloco = (linhas) => linhas.filter((l) => l.segmento === SEGMENTO_BLOCO);

/** As opções do controle "Campanhas" que existem no arquivo, em ordem. */
export const campanhasDe = (linhasCampanhas) => [...new Set(doBloco(linhasCampanhas).map((l) => l.campanhas))].sort((a, b) => a - b);

/** A linha de vazamento_campanhas.json de N campanhas, segmento "todos". */
export const linhaCampanhas = (linhasCampanhas, n) => doBloco(linhasCampanhas).find((l) => l.campanhas === n);

/**
 * As linhas da tabela: os pares com ordem de campanha (G56: no máximo 1 par por B), da 1 à 10. As N primeiras são as
 * campanhas escolhidas. A ordem do valor potencial (rank) fica no JSON e no ⓘ; a tela segue a das campanhas.
 */
export const paresDaTabela = (linhasCesta) => doBloco(linhasCesta)
  .filter((l) => l.ordem_campanha !== null)
  .sort((a, b) => a.ordem_campanha - b.ordem_campanha)
  .slice(0, LINHAS_TABELA);

/** A linha está entre as N campanhas escolhidas? */
export const escolhida = (linha, n) => linha.ordem_campanha !== null && linha.ordem_campanha <= n;

/**
 * Os 2 números do topo, já formatados, lidos da linha de campanhas. O número de pares escolhidos saiu (correção de
 * 26/11/2026): é o próprio número de campanhas, já mostrado no controle.
 */
export function numerosDoBloco(campanha) {
  return [
    { rotulo: 'Clientes únicos', valor: fmt.contagem(campanha.clientes_unicos) },
    { rotulo: 'Valor potencial', valor: `Até ${fmt.usdGrande(campanha.valor_potencial_total)}` },
  ];
}

/** As 5 células de uma linha da tabela (a ordem de COLUNAS). */
export function celulas(linha) {
  return [
    linha.subcategoria_a,
    linha.subcategoria_b,
    fmt.contagem(linha.clientes_sem_b),
    `${fmt.taxa(linha.adocao_b_dado_a)} dos compradores de A vs. ${fmt.taxa(linha.adocao_b_geral)} de todos`,
    `até ${fmt.usdGrande(linha.valor_potencial)}`,
  ];
}

/** O intervalo de 95% da diferença (em pontos percentuais) inclui o zero? Nulo sem teste. */
export function incluiZero(campanha) {
  const { hist_ic95_inf: inf, hist_ic95_sup: sup } = campanha;
  if (inf === null || sup === null) return null;
  return inf <= 0 && sup >= 0;
}

export const ROTULO_TESTE = 'Passaram a comprar B depois';
export const ETIQUETA_NAO_CONFIRMADA = 'diferença não confirmada';

/**
 * O teste histórico como comparação compacta (correção de 26/11/2026, no lugar da frase): o rótulo, duas linhas
 * ("Clientes da lista" X%, "Clientes parecidos" Y%) e a etiqueta "diferença não confirmada" só quando o intervalo de 95%
 * inclui o zero. Y é a adoção ajustada pela atividade (hist_adocao_demais_ajustada). `fracao` é o valor do JSON, para a
 * barra curta. O método fica no ⓘ. Sem teste (colunas nulas), devolve null.
 */
export function comparacaoTeste(campanha) {
  const { hist_adocao_sinalizados: x, hist_adocao_demais_ajustada: y } = campanha;
  const zero = incluiZero(campanha);
  if (x === null || y === null || zero === null) return null;
  return {
    rotulo: ROTULO_TESTE,
    linhas: [
      { rotulo: 'Clientes da lista', valor: fmt.taxa(x), fracao: x, destaque: true },
      { rotulo: 'Clientes parecidos', valor: fmt.taxa(y), fracao: y, destaque: false },
    ],
    etiqueta: zero ? ETIQUETA_NAO_CONFIRMADA : null,
  };
}

const pp = (v) => fmt.decimal(v, 1);
const contarSegmento = (linhasCesta, segmento) => linhasCesta.filter((l) => l.segmento === segmento).length;
const paresTexto = (n) => (n === 0 ? 'nenhum par chega' : n === 1 ? 'só um par chega' : `só ${fmt.contagem(n)} pares chegam`);

/**
 * O ⓘ do bloco: o método inteiro. Regras e janelas saem de manifest.parametros_vazamento; o número de pares dos segmentos
 * sai da contagem de linhas do JSON (decisão 3 do Caio); o teste, da linha de campanhas escolhida.
 */
export function infoBloco(parametros, linhasCesta, campanha) {
  return [...metodoBloco(parametros, linhasCesta, campanha),
    `A tabela traz os 10 primeiros pares na ordem das campanhas; as ${fmt.contagem(campanha.campanhas)} primeiras linhas, com fundo e barra à esquerda, são as campanhas escolhidas.`,
    'Clique numa linha para ver os pares de A na rede; clique de novo para voltar. O departamento destaca os pares em que A ou B são dele. Campanhas é escolha deste bloco, não filtro.'];
}

/** O método (o ⓘ sem a frase de interação), também usado na página de Metodologia. */
export function metodoBloco(parametros, linhasCesta, campanha) {
  const p = parametros;
  const semanas = p.semana_fim - p.semana_ini + 1;
  const vez = fmt.decimal(p.min_lift_clientes, 1);
  const t = p.teste;
  const fieis = contarSegmento(linhasCesta, 'Fiéis');
  const poucos = contarSegmento(linhasCesta, 'Esporádicos') + contarSegmento(linhasCesta, 'Em pausa');
  const sazonal = fmt.part(p.sazonalidade.limite);
  return [
    `Sempre todos os clientes, nas ${semanas} semanas até a semana ${p.semana_fim} (a última da base): o bloco não muda com o período nem com o segmento. `
      + `Nos Fiéis, quase todos já compram de tudo, e ${paresTexto(fieis)} a ser ${vez} vez mais comum entre quem compra A; `
      + `em Esporádicos e Em pausa, ${poucos === 0 ? 'nenhum par chega' : 'quase nenhum par chega'} a ${fmt.contagem(p.min_clientes_a)} compradores de A.`,
    `Compra A = pelo menos ${p.min_cestas_a} cestas com A na janela; leva B = pelo menos uma cesta com B. Os pares são os da rede de cestas (${fmt.contagem(p.minimo_cestas_par)} cestas ou mais), lidos nos dois sentidos.`,
    `O par entra com pelo menos ${fmt.contagem(p.min_clientes_a)} compradores de A e quando B é pelo menos ${vez} vez mais comum entre eles do que entre todos os clientes com compra na janela (lift no nível do cliente).`,
    'Pares de condição (ração, fralda, cigarro, bebida alcoólica) só entram quando A é do mesmo grupo: quem compra cereal e não leva fralda provavelmente não tem bebê. '
      + `Tabaco, fórmula infantil e itens de saúde nunca são oferecidos como B, nem itens sazonais (mais de ${sazonal} da venda de um ano em ${p.sazonalidade.top_semanas} semanas, como peru).`,
    `Campanhas: os pares em ordem de valor potencial, com no máximo ${p.max_pares_por_b} par por B. Clientes únicos contam cada cliente uma vez, mesmo que ele apareça em mais de um par.`,
    'Valor potencial = clientes sem B vezes o gasto típico em B (a mediana entre os compradores de A que levam B). É um teto, não uma promessa: '
      + 'não é causal, a base não tem custo nem margem (é faturamento, não lucro) e supõe que todo cliente sem B passa a comprar.',
    testeInfo(t, p, campanha),
    'O CRM recebe a lista de clientes; o painel mostra o resumo.',
  ];
}

function testeInfo(t, p, campanha) {
  const metodo = `"${ROTULO_TESTE}": teste feito na semana ${t.foto}, só com dados das semanas ${t.semana_ini} a ${t.foto} e as mesmas regras. `
    + `Clientes da lista = compram A e não levam B (os que a campanha receberia). Clientes parecidos = clientes sem A e sem B, com atividade parecida: `
    + `a adoção deles é pesada pelos quartis do número de cestas dos clientes da lista, porque quem compra A compra mais de tudo. `
    + `Passar a comprar = comprar B nas semanas ${t.adocao_ini} a ${t.adocao_fim}. `
    + `"${ETIQUETA_NAO_CONFIRMADA}" aparece quando o intervalo de 95% da diferença inclui o zero.`;
  if (incluiZero(campanha) === null) return metodo;
  const { hist_adocao_sinalizados: x, hist_adocao_demais_ajustada: y, hist_adocao_demais_bruta: bruta,
          hist_diferenca_pp: d, hist_ic95_inf: inf, hist_ic95_sup: sup, campanhas } = campanha;
  return `${metodo} Com ${fmt.contagem(campanhas)} campanhas: ${fmt.taxa(x)} contra ${fmt.taxa(y)} (${fmt.taxa(bruta)} sem o ajuste pela atividade); `
    + `diferença de ${pp(d)} pontos percentuais, com intervalo de 95% de ${pp(inf)} a ${pp(sup)} pontos (bootstrap por cliente, ${fmt.contagem(p.bootstrap_repeticoes)} repetições).`;
}
