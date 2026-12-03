# Resumo da v5: bloco "Quem compra A e não leva B" (vazamento de cesta)

**Pergunta que o bloco responde:** em quais pares de subcategorias há mais clientes que compram A com frequência e nunca levam
B, e quanto isso vale? **Quem decide:** CRM e trade marketing, com 3, 5 ou 10 campanhas. **Ação:** ofertar B para quem compra
A e não leva B. A conta nasceu na gold do lakehouse (Parte A, G51 a G56, contrato 5.2); o painel só mostra (Parte B). Spec:
[`docs/spec_v5_vazamento_cesta.md`](../spec_v5_vazamento_cesta.md). Validação: [`docs/validacao/v5_painel.md`](../validacao/v5_painel.md).

## O que mudou

| O que mudou | Por quê |
|---|---|
| **Bloco novo, primeiro card de Cestas & Marcas,** com a borda de cima na cor primária (card principal): controle "Campanhas" (3, 5 e 10; 5 por padrão), 3 números (pares escolhidos, clientes únicos, "Até US$ X"), a tabela dos 10 pares e uma frase com o teste com dados antigos | A pergunta de CRM e trade marketing da spec v5 |
| **A tabela segue a ordem das campanhas** (`ordem_campanha` 1 a 10), não o rank, com as N primeiras linhas destacadas | Decisão do Caio (1): com 1 par por B (G56), as campanhas escolhidas de 10 incluem os ranks 23, 24 e 28. Pela ordem das campanhas, os 3 números fecham sempre com as linhas destacadas |
| **Sempre todos os clientes e as últimas 26 semanas da base,** com as duas etiquetas | G54: nos Fiéis só um par passa nas regras; em Esporádicos e Em pausa, nenhum. O motivo está no ⓘ |
| **O departamento apaga os pares em que nem A nem B são dele; o clique numa linha seleciona a subcategoria A,** como o nó da rede (e mostra os pares dela no card de pares) | Os mesmos gestos do resto da aba |
| **Percentual do bloco com a regra da B5.7:** abaixo de 10%, 1 casa (7,3%); a partir de 10%, sem casa (23%). Função nova `fmt.taxa`, usada só no bloco | Decisão do Caio (2). O resto do site segue com `fmt.part`: são duas regras, a unificar numa revisão futura |
| **No celular, cada linha da tabela vira um bloco** (A e B em cima, os 3 valores com o nome da coluna) | As 5 colunas não cabem em 390 px; o cabeçalho continua para o leitor de tela |
| **Metodologia ganhou a seção do bloco:** o método (o mesmo texto do ⓘ) e o teste das 3 capacidades (sinalizados, demais sem e com ajuste, diferença e intervalo de 95%) | A B5 manda o jargão para o ⓘ e para a Metodologia |
| **Contrato 5.2:** dois contratos novos e o manifest com `parametros_vazamento`; o importador aceita só o 5.2 | B1. Os contratos que já existiam continuam iguais em conteúdo (há teste) |

## Ajustes visuais que ficaram da v4.3 (B3)

| O que mudou | Por quê |
|---|---|
| **Nenhuma palavra partida:** saiu o `overflow-wrap: anywhere`; os nomes quebram só entre palavras e depois de "/", e a palavra com hífen ("MEAT-PCKGD") fica inteira; colunas de texto com largura mínima | Na tabela de pares e na lista de departamentos, o navegador partia o nome no meio |
| **"Top 10 subcategorias" com altura proporcional ao número de barras** (32 px por barra) | Sem espaços grandes entre as barras |
| **Nenhum rótulo de eixo cortado:** os nomes do Top 10 vão quebrados para o ECharts, que passa a medir a largura real ("FRZN MEAT/MEAT DINNERS" saía cortado à esquerda); o raio do radar de perfil sai da largura dos nomes laterais ("Crescimento" e "Marca própria" saíam do gráfico); no celular, o eixo do quadrante usa o nome curto "Participação (escala logarítmica)" | A sonda de rótulos achou os 3 casos, nos 27 departamentos e nos 2 tamanhos |

**Layout:** em 1440×900, Cestas & Marcas e a Metodologia passaram a rolar para baixo, como a Visão Geral e Categorias.
Nenhuma página rola para o lado. Os painéis do laboratório mantiveram a altura que tinham (308 e 417 px).

**Nenhuma conta nova no navegador.** Os números vêm de `vazamento_cesta.json`, `vazamento_campanhas.json` e do manifest. A
única comparação é se o intervalo de 95% inclui o zero, para escolher entre as duas frases da spec.

## Depois da v5: regra única de percentual e testes no CI

| O que mudou | Por quê |
|---|---|
| **Uma regra só de percentual no site inteiro:** `fmt.part` saiu; todos os blocos usam `fmt.taxa` (abaixo de 10%, 1 casa; a partir de 10%, sem casa). Efeito visível: percentuais entre 1% e 10% ganham uma casa (2% vira 1,9%) | Pedido do Caio: fecha a pendência das "duas regras" registrada acima. Só exibição; nenhum JSON mudou |
| **O GitHub Pages só publica se os testes passarem:** o workflow roda `node --test` nos `*.test.mjs` e o `unittest` do Python antes de montar o site | Pedido do Caio: um número errado na tela não chega ao site publicado |
