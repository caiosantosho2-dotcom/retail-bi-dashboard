# Validação — correção do bloco de vazamento e da aba Cestas & Marcas — 2026-11-26

Pedido do Caio: na aba Cestas & Marcas (servidor local, 13 semanas, Ctrl+F5), o bloco "Quem compra A e não leva B"
mostrava os números e a frase, mas não a tabela; embaixo dele sobrava um card vazio, e "Marca própria e fornecedores" e
"Pares que vão juntos" ficavam em branco. O `v5_tela.js` também falhava às vezes.

## Causa

O código e os dados do commit `9956d5d` desenham a aba inteira. Foram 64 aberturas: 4 períodos, com e sem segmento,
chegando pela Visão Geral e direto pela aba, em 1440x900 e 390x844, duas vezes. A conta também foi feita em 10 tamanhos de
janela. Nenhum erro de JavaScript apareceu. O problema estava no ambiente local, em três peças que se somam.

1. **Versões misturadas pelo cache do navegador (a causa do sintoma).** O `python -m http.server` não manda
   `Cache-Control`, só `Last-Modified`. O navegador então guarda cada arquivo por um tempo calculado pela idade dele: um
   arquivo de um dia fica valendo por cerca de 2,4 horas. O Ctrl+F5 só ignora o cache do que carrega junto com a página. Os
   módulos da aba (`tabs/produtos.js`, `vazamento_textos.js`) e os JSONs dela só são pedidos no clique, depois do
   carregamento, e podem vir do cache numa versão antiga. Enquanto isso, `componentes.js`, `formatar.js` e o manifest
   chegam novos.
   - **Prova:** com a aba aberta, `vazamento_textos.js` foi trocado no servidor. Depois de uma recarga ignorando o cache
     (o mesmo que o Ctrl+F5), a aba continuou com o título antigo, embora o servidor já tivesse o novo.
   - **Por que o sintoma bate:** uma versão antiga do código, durante o desenvolvimento da v5, encontrando o manifest ou
     os módulos novos, lança erro em `desenharVazamento`. O erro cai depois dos números e da frase e antes da tabela:
     é o ⓘ, que lê `manifest.parametros_vazamento`.
   - **Por que o resto some:** esse desenho roda dentro de `iniciar()`. O erro interrompe `iniciar()`, e `atualizar()`
     nunca roda. Com isso ficam vazios a linha de concentração (o "card vazio"), as marcas, os pares e a rede.
   - **O que não dá para recuperar:** qual versão antiga estava no cache do navegador do Caio. Ela não está no git.
2. **Conexões recusadas.** A fila do `http.server` puro é de 5. Com muitos pedidos ao mesmo tempo, o Windows recusa ou
   derruba conexões (`net::ERR_CONNECTION_REFUSED` em `cubo_periodo.json`, `kpis_filtrados.json`,
   `acionamento_crm.json`). Com 300 conexões de uma vez, o servidor puro perdeu 20 e o novo nenhuma. O `dados.js` tenta de
   novo depois de 800 ms, e isso atrasa a abertura do painel.
3. **Corrida na abertura (a falha intermitente do `v5_tela.js`).** O `app.js` terminava a inicialização com
   `selecionarAba('painel-visao-geral')`. Se o clique numa aba chegasse antes, por exemplo com a abertura atrasada pelo
   item 2, a aba era desenhada e logo escondida pela Visão Geral. Numa execução, a aba Cestas ficou completa, mas com
   `hidden`, e o teste esperou 30 s pela tabela. As outras falhas intermitentes eram esperas fixas na aba Categorias
   (gráfico ainda sem `yAxis`).

## Correções

- **`scripts/servidor_local.py` (novo).** Substitui o `http.server`:
  - `Cache-Control: no-cache`: o navegador confere cada arquivo antes de usar, e a resposta é um 304 barato;
  - fila de 128 conexões;
  - `.js` como `text/javascript`.
  - O README e o executor dos testes passam a usá-lo. No site publicado, a pasta versionada já cumpria esse papel.
- **`app.js`.** Um clique numa aba antes do fim da inicialização só anota a aba pedida, e a inicialização abre essa aba no
  lugar da Visão Geral.
- **Cada card desenha isolado.** `desenharCard` em `componentes.js`: um erro vira "Não foi possível mostrar este card." no
  próprio card, o cabeçalho continua, o erro completo vai para o console e os outros cards seguem. O desenho seguinte que
  der certo tira a mensagem. Na aba Cestas & Marcas, vale para o vazamento, a concentração, a rede, os pares e as marcas.
- **Conteúdo do bloco (spec B2 atualizada):**
  - 2 números, cada um numa linha e sem quebra no valor;
  - a tabela ao lado dos números no desktop e abaixo deles no celular;
  - o teste histórico em comparação compacta: "Passaram a comprar B depois", "Clientes da lista" X% (barra e peso 700),
    "Clientes parecidos" Y% e "diferença não confirmada" só quando o intervalo inclui o zero;
  - o método no ⓘ.

## Decisões pequenas tomadas aqui

- **Barras da comparação:** a fração de cada linha sobre a maior das duas, como a barra de marca própria. A da lista fica
  na cor primária; a dos parecidos, num tom mais claro da mesma escala.
- **Termos do ⓘ e da Metodologia alinhados aos da tela:**
  - "sinalizados" virou "clientes da lista";
  - "foto da semana 85" virou "teste feito na semana 85";
  - na tabela da Metodologia, as colunas viraram "Clientes da lista que passaram a comprar B" e "Clientes parecidos
    (atividade parecida)".
- **Etiqueta "diferença não confirmada":** usa a classe `etiqueta-card` ao lado do rótulo. O teste B5.4 passou a olhar só
  as etiquetas do cabeçalho.

## Frases do mesmo tipo que sobraram no bloco (só listadas, não mudadas)

1. **Coluna "Levam B":** "69% dos compradores de A vs. 46% de todos". É uma frase montada por linha a partir de dois
   números; a spec define assim.
2. **No ⓘ:**
   - "Nos Fiéis, quase todos já compram de tudo, e só um par chega a ser 1,5 vez mais comum entre quem compra A; em
     Esporádicos e Em pausa, nenhum par chega a 100 compradores de A". Montada a partir da contagem de linhas do JSON.
   - "A tabela traz os 10 primeiros pares na ordem das campanhas; as 5 primeiras linhas, com fundo e barra à esquerda, são
     as campanhas escolhidas."
   - "Com 5 campanhas: 23% contra 14% (11% sem o ajuste pela atividade); diferença de 9,4 pontos percentuais, com
     intervalo de 95% de 6,1 a 12,9 pontos". É o método pedido para o ⓘ, mas segue o formato de frase gerada.
3. **Texto para leitor de tela e tooltip das linhas:**
   - legenda da tabela: "Quem compra A e não leva B: os 10 primeiros pares pela ordem das campanhas; as 5 primeiras linhas
     são as campanhas escolhidas" (formato "X: Y");
   - rótulo de cada linha: "… e …, campanha escolhida: ver os pares de …".
4. **Fora do bloco, na Metodologia:** o subtítulo "Regras, teste com dados antigos e limites do bloco de Cestas & Marcas"
   e o rótulo "Teste com dados antigos por número de campanhas" ainda usam "dados antigos".

## Testes

Rodada única no fim:

| Comando | Resultado |
|---|---|
| `node --test tests/decisao_textos.test.mjs tests/vazamento_textos.test.mjs` | 26/26 |
| `python -m unittest tests.test_importar_lakehouse tests.test_versionar_site tests.test_servidor_local` | 29/29 (3 novos) |

- **Testes de tela não entraram na rodada final.** Por decisão do Caio, `v5_tela.js`, `v4_1_tela.js`, `gestos.js` e
  `v4_3_ajustes.js` ficaram de fora.
- **O `v5_tela.js` novo já tinha rodado durante a tarefa**, antes do último ajuste dos testes. Nos dois tamanhos (1440x900
  e 390x844), ele passou: 2 números, comparação, 4 períodos com troca de aba, card isolado e posição da tabela. O console
  só teve o erro forçado pelo teste.
- **O `v4_1_tela.js` e o `v4_3_ajustes.js` também tinham passado**, e o `gestos.js` em 390x844.
- **Ainda não conferido:** o `gestos.js` em 1440x900 não devolveu resultado na aba Cestas, e a causa não foi verificada.
  Depois dessas rodadas, mudaram o README, o comentário do executor e este relatório. Nenhum código do site mudou.
