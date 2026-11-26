// Bloco "Quem compra A e não leva B" (spec v5, B2, B4 e B5) contra os JSONs de verdade, sem navegador:
//   node --test tests/vazamento_textos.test.mjs
// Nenhum número esperado sai de conta nova: ou vem do arquivo, ou é o gabarito do relatório da gold (lakehouse, v5_gold.md).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fmt } from '../site/js/formatar.js';
import {
  CAMPANHAS_PADRAO, COLUNAS, campanhasDe, celulas, comparacaoTeste, escolhida, incluiZero, infoBloco, linhaCampanhas, numerosDoBloco, paresDaTabela,
} from '../site/js/vazamento_textos.js';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../site/data/${nome}`, import.meta.url), 'utf8'));
const cesta = ler('vazamento_cesta.json').linhas;
const campanhas = ler('vazamento_campanhas.json').linhas;
const manifest = ler('manifest.json');
const nb = (s) => s.replace(/ (mil|mi)\b/g, '\u00a0$1');
const chave = (p) => `${p.subcategoria_a}|${p.departamento_a}|${p.subcategoria_b}|${p.departamento_b}`;

test('contrato 5.2 e os parâmetros do bloco no manifest', () => {
  assert.equal(manifest.versao_contrato, '5.2');
  assert.deepEqual(manifest.parametros_vazamento.campanhas, [3, 5, 10]);
  assert.equal(manifest.parametros_vazamento.semana_fim, 101);
});

test('o controle tem 3, 5 e 10, com 5 como padrão', () => {
  assert.deepEqual(campanhasDe(campanhas), [3, 5, 10]);
  assert.ok(campanhasDe(campanhas).includes(CAMPANHAS_PADRAO));
  assert.equal(CAMPANHAS_PADRAO, 5);
});

test('a tabela: 10 linhas de "todos", pela ordem das campanhas, 1 a 10', () => {
  const linhas = paresDaTabela(cesta);
  assert.equal(linhas.length, 10);
  assert.ok(linhas.every((l) => l.segmento === 'todos'));
  assert.deepEqual(linhas.map((l) => l.ordem_campanha), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // Gabarito da gold (v5_gold.md): a campanha 8 é o rank 23, a 9 o 24 e a 10 o 28.
  assert.deepEqual(linhas.map((l) => l.rank), [1, 2, 3, 4, 5, 8, 10, 23, 24, 28]);
  assert.equal(new Set(linhas.map((l) => l.subcategoria_b)).size, 10, 'no máximo 1 par por B (G56)');
});

test('as N linhas destacadas são exatamente os pares da linha de campanhas, em 3, 5 e 10', () => {
  for (const n of [3, 5, 10]) {
    const destacadas = paresDaTabela(cesta).filter((l) => escolhida(l, n));
    const c = linhaCampanhas(campanhas, n);
    assert.equal(destacadas.length, n);
    assert.deepEqual(destacadas.map(chave), c.pares.map(chave));
    // Somar o que soma: o valor das N linhas fecha com o total do arquivo (±0,01).
    const soma = destacadas.reduce((s, l) => s + l.valor_potencial, 0);
    assert.ok(Math.abs(soma - c.valor_potencial_total) <= 0.01, `${n}: ${soma} vs. ${c.valor_potencial_total}`);
    // Clientes únicos sem dupla contagem: no máximo a soma dos clientes sem B.
    assert.ok(c.clientes_unicos <= destacadas.reduce((s, l) => s + l.clientes_sem_b, 0));
  }
});

test('os 2 números com 5 campanhas, segmento "todos" = JSON (e o gabarito da gold); sem "Pares escolhidos"', () => {
  const c = linhaCampanhas(campanhas, 5);
  assert.deepEqual([c.pares.length, c.clientes_unicos, c.valor_potencial_total], [5, 911, 26567.03]);
  const numeros = numerosDoBloco(c);
  assert.deepEqual(numeros.map((x) => x.rotulo), ['Clientes únicos', 'Valor potencial']);
  assert.deepEqual(numeros.map((x) => x.valor), ['911', nb('Até US$ 26,6 mil')]);
  assert.equal(numerosDoBloco(linhaCampanhas(campanhas, 3))[1].valor, nb('Até US$ 16,5 mil'));
  assert.equal(numerosDoBloco(linhaCampanhas(campanhas, 10))[0].valor, '1.476');
});

test('a primeira linha da tabela, com as colunas da spec', () => {
  assert.deepEqual(COLUNAS, ['Se compra', 'Não leva', 'Clientes sem B', 'Levam B', 'Valor potencial']);
  const [l] = paresDaTabela(cesta);
  assert.deepEqual(celulas(l), ['VEGETABLES - SHELF STABLE', 'DELI MEATS', '290', '69% dos compradores de A vs. 46% de todos', nb('até US$ 5,8 mil')]);
  for (const linha of paresDaTabela(cesta)) {
    const c = celulas(linha);
    assert.equal(c[2], fmt.contagem(linha.clientes_sem_b));
    assert.ok(c[3].startsWith(fmt.taxa(linha.adocao_b_dado_a)) && c[3].includes(`vs. ${fmt.taxa(linha.adocao_b_geral)} de todos`), c[3]);
    assert.equal(c[4], `até ${fmt.usdGrande(linha.valor_potencial)}`);
  }
});

test('B5.7: percentual abaixo de 10% com 1 casa, a partir de 10% sem casa; sem centavos', () => {
  assert.equal(fmt.taxa(0.073), '7,3%');
  assert.equal(fmt.taxa(0.058), '5,8%');
  assert.equal(fmt.taxa(0.2312), '23%');
  assert.equal(fmt.taxa(0.1371), '14%');
  assert.equal(fmt.taxa(0.0996), '10%');
  assert.equal(fmt.taxa(0.0994), '9,9%');
  assert.equal(fmt.taxa(null), '—');
  const textos = [...paresDaTabela(cesta).flatMap(celulas), ...[3, 5, 10].flatMap((n) => numerosDoBloco(linhaCampanhas(campanhas, n)).map((x) => x.valor))];
  assert.ok(textos.every((t) => !/US\$\s?[\d.]+,\d\d\b/.test(t)), 'centavo no bloco');
});

test('teste histórico: comparação compacta, sem frase; sem etiqueta quando o intervalo não inclui zero (gabarito: 23% vs. 14% com 5)', () => {
  const c = linhaCampanhas(campanhas, 5);
  assert.deepEqual([c.hist_adocao_sinalizados, c.hist_adocao_demais_ajustada, c.hist_ic95_inf, c.hist_ic95_sup], [0.2312, 0.1371, 6.1, 12.93]);
  assert.deepEqual(comparacaoTeste(c), {
    rotulo: 'Passaram a comprar B depois',
    linhas: [
      { rotulo: 'Clientes da lista', valor: '23%', fracao: 0.2312, destaque: true },
      { rotulo: 'Clientes parecidos', valor: '14%', fracao: 0.1371, destaque: false },
    ],
    etiqueta: null,
  });
  for (const n of [3, 5, 10]) {
    const k = comparacaoTeste(linhaCampanhas(campanhas, n));
    assert.equal(k.etiqueta, null, `${n} campanhas`);
    assert.deepEqual(k.linhas.map((l) => l.valor), [fmt.taxa(linhaCampanhas(campanhas, n).hist_adocao_sinalizados), fmt.taxa(linhaCampanhas(campanhas, n).hist_adocao_demais_ajustada)]);
  }
});

test('teste histórico com o zero dentro do intervalo: etiqueta curta; sem teste: nada', () => {
  const c = { ...linhaCampanhas(campanhas, 5), hist_adocao_sinalizados: 0.073, hist_adocao_demais_ajustada: 0.058, hist_ic95_inf: -0.4, hist_ic95_sup: 3.2 };
  assert.equal(incluiZero(c), true);
  const k = comparacaoTeste(c);
  assert.equal(k.etiqueta, 'diferença não confirmada');
  assert.deepEqual(k.linhas.map((l) => l.valor), ['7,3%', '5,8%']);
  assert.equal(comparacaoTeste(linhaCampanhas(campanhas.filter((l) => l.segmento === 'Fiéis').map((l) => ({ ...l, segmento: 'todos' })), 5)), null);
});

test('ⓘ: um par nos Fiéis (contado do JSON), regras do manifest, intervalo e a lista do CRM', () => {
  assert.equal(cesta.filter((l) => l.segmento === 'Fiéis').length, 1);
  const texto = infoBloco(manifest.parametros_vazamento, cesta, linhaCampanhas(campanhas, 5)).join(' ');
  for (const trecho of ['só um par chega a ser 1,5 vez mais comum entre quem compra A', 'nenhum par chega a 100 compradores de A',
    'pelo menos 3 cestas com A', 'Clientes parecidos = clientes sem A e sem B, com atividade parecida', 'Clientes da lista = compram A e não levam B',
    '"diferença não confirmada" aparece quando o intervalo de 95% da diferença inclui o zero', 'de 6,1 a 12,9 pontos', 'É um teto',
    'O CRM recebe a lista de clientes; o painel mostra o resumo.', 'as 5 primeiras linhas, com fundo e barra à esquerda, são as campanhas escolhidas', 'semana 85', 'semanas 86 a 101', 'mais de 20% da venda']) {
    assert.ok(texto.includes(trecho), trecho);
  }
});

test('B5.3 e B5.5: sem símbolos decorativos nem jargão no texto da tela (o ⓘ pode ter os termos)', () => {
  const c = linhaCampanhas(campanhas, 5);
  const k = comparacaoTeste({ ...c, hist_ic95_inf: -1 });   // com a etiqueta, para ela entrar na conferência
  const tela = [...COLUNAS, ...paresDaTabela(cesta).flatMap(celulas), ...numerosDoBloco(c).flatMap((x) => [x.rotulo, x.valor]),
    k.rotulo, k.etiqueta, ...k.linhas.flatMap((l) => [l.rotulo, l.valor]),
    'Quem compra A e não leva B', 'Clientes que compram A com frequência e nunca levam B', 'últimas 26 semanas da base', 'todos os clientes', 'Campanhas'].join(' ');
  for (const proibido of ['·', '⇄', '⚠', '◐', '→', '×', 'lift', 'Lift', 'rank', 'teto', 'foto', 'semana 85', 'elegível', 'O modelo ganha', 'dados antigos', 'sinalizad', 'No teste']) {
    assert.ok(!tela.includes(proibido), proibido);
  }
});
