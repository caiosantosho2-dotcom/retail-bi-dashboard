Tudo verde nos testes, com 3 pontos de atenção:
1. uma rodada isolada do teste de tela falhou sem causa achada;
2. o site tem duas regras de percentual;
3. a cópia da spec no lakehouse precisa ser atualizada.

Os três estão em Pendências.

# Validação — v5, Parte B: painel do bloco "Quem compra A e não leva B" — 25/11/2026
Base: 4bf0b7ab6031 · Contrato: 5.2 · Lakehouse: 4f444cc (limpo)

- **Dados:** importação OK (54 arquivos com o manifest) · testes do importador 15/15 · abertura 589.137 bytes (limite 1,5 MB) · Cestas & Marcas até 740.227 bytes por período.
- **Tela:** console 0 erros na rodada final · aceite da B2 e da B5 13/13 · 1440×900 OK · 390×844 OK · gestos 11/11 alvos nos 2 tamanhos.
- **Repositório:** OK · servidor local encerrado (porta 8000 livre) · lakehouse com `git status` vazio.
- **Pendências:** ver o fim.

Spec: [`docs/spec_v5_vazamento_cesta.md`](../spec_v5_vazamento_cesta.md), Parte B (B1 a B5). Resumo: [`docs/mudancas/resumo_v5.md`](../mudancas/resumo_v5.md).

## Testes (rodada final, depois da última mudança de código)

| Teste | 1440×900 | 390×844 |
|---|---|---|
| `python -m unittest tests.test_importar_lakehouse tests.test_versionar_site` | 26/26 | — |
| `node --test tests/decisao_textos.test.mjs tests/vazamento_textos.test.mjs` | 26/26 (15 + 11 novos) | — |
| `tests/v5_tela.js` (novo: bloco contra o JSON, filtros, clique, B5, B3) | OK | OK |
| `tests/v4_1_tela.js` (7 passos) | 7/7 | 7/7 |
| `tests/gestos.js` (3 abas; o bloco novo entrou como alvo) | 11/11 | 11/11 |
| `tests/v4_3_ajustes.js` (3 abas) | 3/3 | 3/3 |
| Console (erros, avisos, 404, pedidos com falha) | 0 | 0 |

**Como os testes de tela rodaram:**

- O Playwright MCP não conectou nesta sessão. Os mesmos arquivos rodaram no executor local `tests/rodar_playwright.cjs` (Chromium sem janela, sem captura de tela).
- O modo automático negou deixar o `http.server` rodando em segundo plano. Por isso, cada comando sobe o servidor, roda os testes e o encerra no fim. A porta 8000 foi conferida livre depois.

## B1. Dados

- **Contratos:** `vazamento_cesta.schema.json`, `vazamento_campanhas.schema.json` e `manifest.schema.json` (5.2) foram copiados do lakehouse. No git, os 25 contratos são iguais byte a byte aos do lakehouse.
  - Na conferência, `acionamento_crm` e `departamentos_quadrante` pareciam diferentes. Era só o fim de linha: a cópia de trabalho estava em CRLF por causa do `core.autocrlf`, e no git eles já eram iguais. Por isso não entraram no commit.
  - Um teste compara o conteúdo de todos os contratos antigos com o do commit `8c91ed3`.
  - Observação para depois: o `.gitattributes` protege `site/data/**` da conversão de fim de linha, mas não `contracts/**`. Por isso, a cópia de trabalho de um contrato pode diferir do lakehouse só no fim de linha.
- **Importador:**
  - `VERSAO_CONTRATO = "5.2"`.
  - Testes novos: o 5.0, o 5.1 e o 5.3 são recusados; os contratos antigos ficam iguais em conteúdo; o manifest 5.2 só acrescenta.
- **Importação:** código 0, 0 arquivos removidos, sem aviso de lakehouse sujo.
- **Uma diferença fora da v5:** `acionamento_crm.json` mudou 1 centavo em 3 valores.
  - Os valores: `valor_capturado_historico` 1.024,05 → 1.024,06 (capacidade 25, regra simples, nos dois objetivos) e 844,53 → 844,54 (capacidade 50, modelo, pausas).
  - A causa é a G50 do lakehouse (somas em DECIMAL, 11/11/2026), anterior à v5. O painel ainda tinha a exportação de antes.
  - Fica dentro da tolerância de dinheiro (±0,01). Os gabaritos do `decisao_textos.test.mjs` (capacidade 100) não mudam.

## B2. O bloco, número a número (5 campanhas, segmento "todos")

**Os 3 números:**

| Na tela | No JSON | Confere |
|---|---|---|
| Pares escolhidos: 5 | `pares` com 5 itens | sim |
| Clientes únicos: 911 | `clientes_unicos` 911 | sim |
| Valor potencial: Até US$ 26,6 mil | `valor_potencial_total` 26.567,03 | sim; a soma do `valor_potencial` das 5 linhas destacadas dá o mesmo (±0,01) |

**Frase do teste:** "No teste com dados antigos, 23% dos clientes sinalizados passaram a comprar B, contra 14% de clientes parecidos."
- Vem de `hist_adocao_sinalizados` 0,2312 e `hist_adocao_demais_ajustada` 0,1371.
- O intervalo de 6,1 a 12,9 pp não inclui o zero, então sai a frase que afirma.
- Com 3 e com 10 campanhas o intervalo também não inclui o zero.

**A tabela:**
- As 10 linhas têm `ordem_campanha` 1 a 10; os ranks são 1, 2, 3, 4, 5, 8, 10, 23, 24 e 28, como no relatório da gold.
- Com 3, 5 e 10 campanhas, as N linhas destacadas são exatamente os `pares` da linha de campanhas, na mesma ordem.
- Primeira linha: VEGETABLES - SHELF STABLE / DELI MEATS / 290 / "69% dos compradores de A vs. 46% de todos" / "até US$ 5,8 mil".

**Outras capacidades:**
- Com 3 campanhas: 3 pares, 749 clientes, "Até US$ 16,5 mil".
- Com 10 campanhas: 10 pares, 1.476 clientes, "Até US$ 48,4 mil".

**Filtros e gestos:**
- O texto do card fica idêntico com o segmento Fiéis e com o período de 4 semanas.
- O departamento DELI apaga as 8 linhas em que nem A nem B são de DELI (conferido contra o JSON).
- O clique na 1ª linha seleciona VEGETABLES - SHELF STABLE (o card de pares passa a "Pares com VEGETABLES - SHELF STABLE", com 4 linhas marcadas); o segundo clique desfaz.
- Enter na 3ª linha seleciona BEEF, e Esc limpa.
- `gestos.js` testa o clique, o clique de novo, o Ctrl + clique (seleção única) e o Esc.

**O ⓘ:** um só no card, com:
- o motivo dos segmentos ("só um par chega a ser 1,5 vez mais comum", com o "um" contado das linhas dos Fiéis no JSON; decisão do Caio 3);
- condição e exclusões;
- as 3 cestas, o 1,5 vez e os 100 compradores;
- teto e não causal;
- o teste com a explicação de "clientes de atividade parecida" e o intervalo;
- "O CRM recebe a lista de clientes; o painel mostra o resumo."

As regras e janelas saem de `manifest.parametros_vazamento`. Não há lista de clientes na tela.

**Teste dos 5 segundos:**
- **Bloco:** "Com 5 campanhas, 911 clientes compram A com frequência e nunca levam B, até US$ 26,6 mil, e no teste com dados antigos eles passaram a comprar B mais que clientes parecidos."
- **Top 10 subcategorias:** "As 10 maiores subcategorias do recorte, com barras na mesma distância qualquer que seja o número."
- **Radar de perfil:** "Onde o departamento fica, em percentil, entre os outros nos 6 atributos", agora sem nome cortado.

## B5. O bloco nasce sem maneirismos de IA

Conferido no navegador por `tests/v5_tela.js` (1440×900 e 390×844) e no Node por `tests/vazamento_textos.test.mjs`.

| # | Regra | Resultado | O que foi feito |
|---|---|---|---|
| 1 | Título sem "X: Y", subtítulo de até ~10 palavras, um ⓘ só | ok | "Quem compra A e não leva B"; o subtítulo da spec tem 9 palavras; 1 ⓘ, com o método |
| 2 | Sem caixa-alta espaçada | ok | Rótulos dos números em texto normal; o teste lê `text-transform` e `letter-spacing` de todo elemento do card |
| 3 | Sem "·", "×" só numérico, sem ⇄ ⚠ ◐ → | ok | O par fica em duas colunas, sem seta; no ⓘ, "clientes sem B vezes o gasto típico" no lugar de "×" |
| 4 | Não repetir filtro; etiqueta só se muda a leitura | ok | Só "últimas 26 semanas da base" e "todos os clientes", porque o bloco não segue período nem segmento. O teste da v4.3 que proíbe "todos os clientes" passou a ignorar este card, com o motivo no comentário |
| 5 | Sem jargão na tela | ok | lift, rank, teto, foto, semana 85 e elegível aparecem só no ⓘ e na Metodologia; o teste procura cada termo no texto visível |
| 6 | Tabela, não frases por linha; sem "O modelo ganha" | ok | `<table>`; a única frase é a do teste histórico |
| 7 | Formatador único: US$ com mil/mi e 1 casa; % abaixo de 10% com 1 casa e a partir de 10% sem casa; multiplicador com 1 casa; sem centavos | ok | `fmt.taxa` em `formatar.js` (decisão do Caio 2), `fmt.usdGrande` para dinheiro; nenhum centavo no card (testado). Ver "Duas regras de percentual" |
| 8 | "Campanhas" em controle segmentado | ok | `controleSegmentado`, com `aria-pressed` e canto de 6 px (pílula só nos filtros) |
| 9 | Sem botão "Tabela"; cabeçalhos acessíveis | ok | 5 `th scope="col"`, 10 `th scope="row"` e `caption`; no celular, o cabeçalho fica fora da vista, mas na página |
| 10 | Sem listar zeros; legendas com bolinha | ok | Nenhuma linha com zero; o bloco não tem legenda: o destaque é explicado no ⓘ ("as N primeiras linhas, com fundo e barra à esquerda, são as campanhas escolhidas") e no `caption` da tabela, para o leitor de tela |
| 11 | Nomes inteiros, quebra só entre palavras, nome no tooltip, nunca "…" | ok | `nomeQuebravel`: quebra entre palavras e depois de "/", palavra com hífen inteira; largura mínima nas colunas; `title` da linha com A e B e os departamentos; o teste mede cada palavra (uma linha só) e o transbordo |
| 12 | Todo texto com 4,5:1 ou mais | ok | Todo texto visível do card medido; o pior caso (texto apagado pelo departamento sobre o fundo de uma linha escolhida) dá 5,56:1 |
| 13 | Destaque das N linhas com a primária em fundo suave; verde e vermelho só para variação | ok | Fundo `--seq-1` e barra de 4 px na primária à esquerda (forma, além da cor); o texto fica em `--text-primary`; nenhuma cor do card é `--status-good` ou `--status-critical` |

## B3. Ajustes visuais

| Item | Resultado |
|---|---|
| Nenhuma palavra partida ("Pares característicos" e lista de departamentos) | Com Regulares ligado, nenhum nome da tabela de pares tem palavra em duas linhas nem transborda; na lista de departamentos também não (antes: "MEAT-PCKGD" quebrava no hífen, e "RESTAURANT", "AUTOMOTIVE" e "HOUSEWARES" transbordavam) |
| "Top 10 subcategorias" sem espaços grandes | Altura = 32 px por barra + 8 (328 px com 10), conferida em 4 recortes |
| Nenhum rótulo de eixo cortado | Sonda em todo texto dos gráficos, nas 3 abas e nos 27 departamentos de Categorias, nos 2 tamanhos: 0 cortados. Antes: o Top 10 (FRZN MEAT/MEAT DINNERS, BAKED BREAD/BUNS/ROLLS, ORAL HYGIENE PRODUCTS, MAKEUP AND TREATMENT), o radar (Crescimento, Penetração, Marca própria, Desconto) e, em 390, o nome do eixo do quadrante |

## Decisões

**Do Caio, na aprovação do plano (25/11/2026):**
1. **Tabela pela ordem das campanhas**, as N primeiras destacadas. A B2 da cópia da spec neste repositório foi atualizada. A cópia do lakehouse ainda deve ser atualizada (ver Pendências).
2. **`fmt.taxa` só no bloco novo.** O site fica com duas regras de percentual (ver abaixo).
3. **"Só um par chega a ser 1,5 vez mais comum"**, com o "um" contado do JSON.

**Pequenas, minhas (Claude):**
- **Card principal:** a borda de cima de 3 px na cor primária (`.painel--principal`). Não havia estilo de card principal no site.
- **Rolagem em 1440×900:** Cestas & Marcas e a Metodologia passaram a rolar para baixo. Os outros cards da aba ficaram com 440 px (marcas e pares) e 560 px (rede). Os painéis da Metodologia ficaram fixos em 308 e 417 px, a altura de antes.
- **Celular:** cada linha da tabela do bloco vira um bloco com o nome da coluna antes do valor (`data-rotulo`).
- **Metodologia:** seção nova com o mesmo texto do ⓘ (sem a dica de clique) e a tabela do teste para 3, 5 e 10 campanhas. A tabela rola por dentro no celular.
- **Radar:** o raio sai da largura dos 4 nomes laterais, até os 58% de antes, e "Marca própria" quebra entre as palavras. Em 1440×900 o radar ficou menor que antes, para nenhum nome sair do gráfico.
- **Quadrante:** o nome curto do eixo só entra quando o inteiro não cabe. Em 1440×900 continua o inteiro.
- **Testes da v4.3 ajustados com o motivo no código:**
  - item 22: a quebra do eixo agora vem pronta; o teste confere que juntar as linhas devolve o nome da tabela;
  - etiqueta "todos os clientes" permitida só no card do bloco v5.

## Duas regras de percentual (a unificar numa revisão futura)

| Regra | Onde | Exemplo |
|---|---|---|
| `fmt.taxa` (B5.7): abaixo de 10%, 1 casa; a partir de 10%, sem casa | Só o bloco "Quem compra A e não leva B" e a seção dele na Metodologia | 7,3%, 23% |
| `fmt.part` (v4.3): sem casa, e 1 casa só abaixo de 1% | O resto do site (participação, precisão, CRM) | 4%, 32%, 0,4% |

Num valor entre 1% e 10%, as duas regras mostram números diferentes: 7,3% contra 7%. A B5.7 explica por que 7% contra 6%
esconde a diferença. Unificar muda os blocos da v4.3 e os testes deles, por isso ficou para uma revisão própria.

## Pendências

- **Uma rodada do `v5_tela.js` em 390×844 falhou isolada:** as linhas do bloco não apareceram em 30 s, com o console vazio.
  - As 4 rodadas seguintes passaram inteiras, e uma sonda que abriu a aba 8 vezes seguidas deu 8 de 8.
  - Não achei a causa. O `http.server` local recusou conexões de vez em quando nesta sessão, sempre em `departamentos_quadrante_*.json`, como já registrado na v4.2. Mas não houve pedido recusado na rodada que falhou.
- **Spec do lakehouse:** atualizar a B2 de `C:\Dashboard_Lakehouse\docs\spec_v5_vazamento_cesta.md` com a regra da tabela, numa sessão daquele projeto. Este painel não altera o lakehouse.
- **1024×768 (fora dos tamanhos da spec):** o quadrante da Visão Geral tem 144 px de largura, e nem o nome curto do eixo cabe. Já era assim antes da v5.
- **Duas regras de percentual:** ver acima.
- **Capturas de tela:** não foram refeitas (pedido do Caio); as do README continuam as antigas.
