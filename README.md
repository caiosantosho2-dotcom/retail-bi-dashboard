# Painel BI de Varejo (Dunnhumby)

**Abrir o painel:** https://caiosantosho2-dotcom.github.io/retail-bi-dashboard/

Painel de BI em uma página web, tema claro, com 3 abas (Visão Geral, Categorias e Cestas & Marcas) e uma página de
metodologia, com filtros globais e clique que filtra, como no Power BI. O painel é **consumidor de um lakehouse**: ele lê
JSONs com contrato e não faz a conta dos números. Os modelos vieram do projeto "Assistente Comercial + Análise de Clientes"
(projeto de RAG) e foram conferidos. O escopo desta versão está em [`docs/spec_painel_v4.md`](docs/spec_painel_v4.md).

![Visão Geral](docs/capturas/visao_geral.png)

## O que tem em cada aba

| Aba | Para quem | O que mostra |
|---|---|---|
| **Visão Geral** | diretoria e gerência | 6 KPIs com a variação contra o ano anterior nas lojas comparáveis (*like-for-like*), o faturamento ao longo do período selecionado com o ano anterior tracejado, o faturamento por segmento, **quem o CRM deve acionar** com capacidade para N clientes (dois objetivos, comparados com a regra simples no teste), **onde agir no mix** (dispersão de participação vs. crescimento, com 4 quadrantes e 3 departamentos para defender primeiro) e os departamentos com o traço do ano anterior |
| **Categorias** | comercial e category management | "Todos os departamentos" ou a ficha de um: faturamento, variação, clientes e quem compra por segmento, o faturamento ao longo do período, **o que se compra junto** (tabela compacta de pares: "Se compra", "Também leva", "% das vezes", "Vezes mais que o normal", "Cestas"), o perfil contra os outros departamentos, as 10 maiores subcategorias e o dinheiro em risco |
| **Cestas & Marcas** | comercial, category management, CRM e trade marketing | primeiro, **quem compra A e não leva B**: com 3, 5 ou 10 campanhas, os pares de subcategorias em que mais clientes compram A com frequência e nunca levam B, com clientes únicos, "até US$ X" de valor potencial e o resultado do teste com dados antigos (sempre todos os clientes, nas últimas 26 semanas da base; o CRM recebe a lista, o painel mostra o resumo). Depois, quantas subcategorias fazem 80% do faturamento, a marca própria e a concentração de fornecedores por departamento, os pares que cada segmento compra junto bem mais que a média e, no fim, **o que vai junto na cesta**: a rede das 80 maiores subcategorias (clicar num nó mostra com o que ele vai junto) |
| **Metodologia e validação** (link no rodapé) | quem quer ver o rigor | a curva ROC do modelo de risco de pausa contra a regra simples, a matriz de confusão, o CLV por segmento com o backtest, o teste de desconto entre segmentos e o método do bloco "Quem compra A e não leva B", com o teste para 3, 5 e 10 campanhas |

**O gráfico de tempo** mostra só o período selecionado: um ponto por dia em 4 semanas e um por semana em 13, 26 semanas e
na base inteira. Em 4, 13 e 26 semanas, a linha é das lojas comparáveis do período, com o ano anterior tracejado. Por isso
a soma da linha dá menos que o KPI de faturamento, que conta todas as lojas. Na base inteira, a linha é de todas as lojas
e não há ano anterior.

Os filtros de período (4, 13 e 26 semanas ou a base inteira), segmento e departamento ficam numa barra lateral (no celular,
num painel aberto pelo botão "Filtros") e valem em todas as abas onde fazem sentido; quando um não se aplica, a aba diz por quê. A seleção funciona igual em todo gráfico que filtra: clicar filtra,
clicar de novo desfaz, Ctrl + clique soma, e Esc ou um clique no fundo vazio limpa.

**Cada card** tem título, no máximo um subtítulo curto e um ⓘ ao lado do título com o método, as regras e as dicas de
clique (abre com o mouse, com toque e com o teclado; Esc fecha). O card não repete os filtros, que já estão na barra
lateral. O que muda a leitura do número aparece como etiqueta curta ao lado do título ("123 lojas comparáveis",
"⚠ poucos pares no período", "última semana da base"). O texto completo de cada método continua na página de metodologia.
Dinheiro em blocos de decisão e listas aparece curto ("−US$ 9,2 mil"), com o valor exato no tooltip e nas tabelas; participação
e precisão sem decimal ("32%"); variação com uma casa ("▲ 3,1%"). O botão "Tabela" fica no quadrante e no faturamento por
departamento; nos outros gráficos a tabela está na página para o leitor de tela. O rodapé traz a fonte, o link da metodologia e
"Sobre os dados", que abre com a origem, o período, a data de geração, o hash da base e o commit do lakehouse.

**Onde agir no mix** marca no gráfico os 3 destaques só com o número (1, 2, 3), porque os nomes estão na lista "Defender
primeiro" ao lado; o departamento selecionado leva o nome, e os outros pontos têm tooltip. O bloco não mostra gráfico quando o recorte é só "Em pausa": o segmento é definido por ter parado de comprar,
então o crescimento cai por construção. Com "Em pausa" junto de outros segmentos, o bloco mostra uma etiqueta de aviso. Em 1440×900, a Visão Geral,
Categorias (desde a v4.3, com a linha do tempo da mesma altura da Visão Geral), Cestas & Marcas e a Metodologia (desde a v5, com o
bloco de vazamento de cesta) rolam a página; nenhuma aba rola para o lado.

| Categorias | Cestas & Marcas |
|---|---|
| ![Categorias](docs/capturas/categorias.png) | ![Cestas & Marcas](docs/capturas/cestas_marcas.png) |

| Metodologia e validação | Celular |
|---|---|
| ![Metodologia](docs/capturas/metodologia.png) | ![Celular](docs/capturas/celular.png) |

## Arquitetura

```
CSV da Dunnhumby → lakehouse (bronze → silver → gold) → JSON com contrato → este painel
```

O lakehouse é um projeto separado, em Delta Lake: [retail-lakehouse](https://github.com/caiosantosho2-dotcom/retail-lakehouse). É lá que moram a
limpeza, as métricas, os modelos e a conferência. Este repositório cuida só de levar os dados para o site e de mostrá-los.

## Rigor

Nenhum número é escrito à mão nem calculado no navegador além de somas do que soma (faturamento, desconto).

- **Uma definição por métrica:** cada métrica é definida uma vez, na gold do lakehouse. Se faltar um número no painel, ele
  nasce lá, nunca aqui.
- **Conferência no lakehouse:** a exportação foi comparada, linha a linha, com o painel anterior, calculado por outro
  caminho a partir do projeto de RAG: 54.130 de 54.131 linhas iguais, e a única diferença é um texto, registrado e
  explicado. A etapa também refaz os períodos por um segundo caminho e confere 20 gabaritos.
- **Contrato de dados:** cada JSON tem schema em [`contracts/`](contracts/), grão declarado e hash no `manifest.json`.
  [`scripts/importar_lakehouse.py`](scripts/importar_lakehouse.py) valida tudo antes de copiar e, se algo falhar, não toca
  em `site/data/` ([`tests/test_importar_lakehouse.py`](tests/test_importar_lakehouse.py)).
- **Procedência:** o rodapé mostra a origem, a base e o commit do lakehouse usados, lidos do `manifest.json`.
- **Seleção:** os 4 gestos (clique, clique de novo, Ctrl + clique, Esc) são testados por clique real do mouse em todos os
  gráficos clicáveis ([`tests/gestos.js`](tests/gestos.js)).
- **Publicação:** um cenário de controle reproduz o erro de cache sem a pasta versionada, e outros 4 provam que, com ela, a
  página fica inteira numa versão só ([`tests/cache_cenarios.js`](tests/cache_cenarios.js)).
- **Tela:** cada fase foi aberta no navegador (Playwright) em 1440×900 e 390×844, com os números da tela comparados aos
  JSONs. Os relatórios ficam em [`docs/validacao/`](docs/validacao/).

## Rodar localmente

O site é estático e roda sozinho com os JSONs já importados em `site/data/`, sem banco nem lakehouse:

```
python scripts/servidor_local.py
```

e abra `http://localhost:8000` (não por `file://`: o `fetch` dos JSONs falha nele). Use este servidor, e não o
`python -m http.server`: o servidor puro não manda `Cache-Control`, e o Ctrl+F5 não renova os arquivos que uma aba pede
depois de a página carregar. Assim, a aba Cestas & Marcas chegou a rodar com módulos antigos misturados aos novos. Ele
também recusa conexões quando a página pede muitos arquivos de uma vez. O `servidor_local.py` manda `no-cache` e tem uma
fila maior ([`docs/validacao/v5_1_correcao.md`](docs/validacao/v5_1_correcao.md)). A publicação no GitHub Pages é
feita pelo workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) a cada mudança em `site/` na `main`. O
workflow roda [`scripts/versionar_site.py`](scripts/versionar_site.py), que põe JS e CSS numa pasta com o hash do conteúdo,
para quem tem cache antigo não misturar versões. Localmente, quem faz esse papel é o `servidor_local.py`.

## Regenerar os dados

**Exige o projeto do lakehouse.** O site publicado não precisa dele.

1. No lakehouse, rode o pipeline, que vai da bronze à exportação e à conferência:

   ```
   python -m src.pipeline
   ```

2. Neste repositório, copie `config.example.yaml` para `config.yaml` (fora do git) e preencha `lakehouse_export`.
3. Crie o ambiente: `python -m venv venv` e `venv\Scripts\pip install -r requirements.txt`.
4. Importe:

   ```
   venv\Scripts\python scripts\importar_lakehouse.py
   ```

O importador confere a versão do contrato (5.2), valida cada JSON e confere bytes e sha256 contra o manifest. Só depois troca
`site/data/` e mostra um resumo: arquivos copiados e removidos, bytes da abertura, base e commit do lakehouse. Ele avisa se a
exportação veio de um estado sem commit. Importar não prova que a conta está certa: isso quem confere é o pipeline.

## O que a base não tem

- **Encarte e ponta de gôndola** (`causal_data`): existem na base, mas ficam para uma fase futura.
- **Share de gôndola e ruptura:** não existem na base Dunnhumby. O painel não mostra nem estima esses indicadores.
- **Calendário real:** as datas são inventadas, então o painel não mostra dia da semana, feriados nem sazonalidade de calendário.

## Dados

Base pública Dunnhumby, *The Complete Journey*: 2.500 domicílios, 2 anos de compras. O painel mostra só agregados e não usa
demografia.

## Estado

Painel v4 pronto na branch `v4-lakehouse`, ainda não publicado: o site no ar continua sendo o redesenho v3, com 4 abas e o
pipeline antigo (guardado na tag `v3-rag`). O que mudou e por quê está em
[`docs/mudancas/resumo_v4.md`](docs/mudancas/resumo_v4.md), e a validação em
[`docs/validacao/painel_v4.md`](docs/validacao/painel_v4.md).

**v4.1, na branch `v4-1-decisao`, validada no navegador e ainda não publicada:** os dois blocos de decisão na Visão Geral. O que mudou está em
[`docs/mudancas/resumo_v4_1.md`](docs/mudancas/resumo_v4_1.md), e a validação em
[`docs/validacao/v4_1_painel.md`](docs/validacao/v4_1_painel.md).

**v4.2, ajuste visual:** tema claro, nova paleta, fonte maior, filtros na barra lateral e textos dos cards enxutos (subtítulo
curto + ⓘ). Nenhum dado mudou. O que mudou está em [`docs/mudancas/resumo_v4_2.md`](docs/mudancas/resumo_v4_2.md), e a
validação em [`docs/validacao/v4_2_visual.md`](docs/validacao/v4_2_visual.md). As capturas acima ainda são do tema escuro
(v4.1): serão refeitas depois da conferência visual.

**v5, bloco "Quem compra A e não leva B" (vazamento de cesta):** primeiro card de Cestas & Marcas, com contrato 5.2 (só
acréscimo), e os ajustes visuais que ficaram da v4.3 (nenhuma palavra partida, Top 10 sem espaços grandes, nenhum rótulo de
eixo cortado). Spec em [`docs/spec_v5_vazamento_cesta.md`](docs/spec_v5_vazamento_cesta.md); o que mudou em
[`docs/mudancas/resumo_v5.md`](docs/mudancas/resumo_v5.md), e a validação em
[`docs/validacao/v5_painel.md`](docs/validacao/v5_painel.md). Sem capturas de tela novas.

Fase futura, fora do escopo atual: os dados de encarte e ponta de gôndola (`causal_data`).
