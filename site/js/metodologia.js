// Página "Metodologia e validação" (redesenho v3): o antigo Laboratório, fora das abas do painel e aberto pelo link do
// rodapé. É o mesmo módulo (tabs/laboratorio.js), sem filtros: período, segmento e departamento não se aplicam aqui.
import { el, sobreOsDados } from './componentes.js';
import { carregar, linhas } from './dados.js';
import { fmt } from './formatar.js';
import { TITULO, campanhasDe, linhaCampanhas, metodoBloco } from './vazamento_textos.js';
import { iniciar, atualizar } from './tabs/laboratorio.js';

const estado = { periodo: '26s', filtros: { segmentos: new Set(), departamentos: new Set() } };

try {
  sobreOsDados(await carregar('manifest.json'), { link: { href: 'index.html', texto: 'Voltar ao painel' } });
} catch (erro) {
  sobreOsDados(null, { erro });
}
await iniciar(document.getElementById('painel-laboratorio'), estado);
atualizar(estado);
// Os gráficos medem o espaço depois do primeiro desenho (o mesmo aviso que o painel dá ao trocar de aba).
window.dispatchEvent(new CustomEvent('aba-visivel', { detail: 'painel-laboratorio' }));

// v5: o bloco "Quem compra A e não leva B". O método é o mesmo texto do ⓘ do painel; a tabela traz o teste com dados antigos
// das 3 capacidades, direto de vazamento_campanhas.json (segmento "todos"). Nenhuma conta aqui.
async function desenharMetodoVazamento() {
  const alvo = document.getElementById('metodo-vazamento');
  const [manifest, cesta, campanhas] = await Promise.all([carregar('manifest.json'), linhas('vazamento_cesta.json'), linhas('vazamento_campanhas.json')]);
  const lista = campanhasDe(campanhas).map((n) => linhaCampanhas(campanhas, n));
  const pp = (v) => fmt.decimal(v, 1);
  const colunas = [
    ['Campanhas', (c) => fmt.contagem(c.campanhas)],
    ['Clientes únicos', (c) => fmt.contagem(c.clientes_unicos)],
    ['Valor potencial', (c) => `até ${fmt.usdGrande(c.valor_potencial_total)}`],
    ['Clientes da lista que passaram a comprar B', (c) => fmt.taxa(c.hist_adocao_sinalizados)],
    ['Demais, sem ajuste', (c) => fmt.taxa(c.hist_adocao_demais_bruta)],
    ['Clientes parecidos (atividade parecida)', (c) => fmt.taxa(c.hist_adocao_demais_ajustada)],
    ['Diferença (pontos percentuais)', (c) => pp(c.hist_diferenca_pp)],
    ['Intervalo de 95%', (c) => `${pp(c.hist_ic95_inf)} a ${pp(c.hist_ic95_sup)}`],
  ];
  alvo.replaceChildren(
    el('h2', { class: 'painel__titulo', id: 'metodo-vazamento-titulo' }, TITULO),
    el('p', { class: 'painel__subtitulo' }, 'Regras, teste com dados antigos e limites do bloco de Cestas & Marcas'),
    el('div', { class: 'metodo-vaz__texto' }, metodoBloco(manifest.parametros_vazamento, cesta, lista.find((c) => c.campanhas === 5) ?? lista[0]).map((t) => el('p', {}, t))),
    // A tabela tem 8 colunas: no celular ela rola por dentro, e a página nunca rola para o lado.
    el('div', { class: 'metodo-vaz__rolagem', tabindex: '0', role: 'region', 'aria-label': 'Teste com dados antigos por número de campanhas' }, el('table', { class: 'tabela metodo-vaz__tabela' },
      el('caption', { class: 'sr-only' }, 'Teste com dados antigos por número de campanhas, todos os clientes'),
      el('thead', {}, el('tr', {}, colunas.map(([t], i) => el('th', { scope: 'col', class: i ? 'num' : null }, t)))),
      el('tbody', {}, lista.map((c) => el('tr', {}, colunas.map(([, f], i) => el(i ? 'td' : 'th', { scope: i ? null : 'row', class: i ? 'num' : null }, f(c)))))))));
}
try {
  await desenharMetodoVazamento();
} catch (erro) {
  document.getElementById('metodo-vazamento').replaceChildren(el('p', { class: 'aviso-amostra' }, `Não foi possível carregar o bloco de vazamento: ${erro.message}`));
}
