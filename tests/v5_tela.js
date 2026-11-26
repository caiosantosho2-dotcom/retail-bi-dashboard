// v5: bloco "Quem compra A e não leva B" (spec B2, B4 e B5) e os ajustes visuais da v4.3 (B3), conferidos no navegador, sem
// captura de tela. Playwright: browser_run_code_unsafe com filename = tests/v5_tela.js (ou o executor local), painel aberto
// em localhost:8000 e sem filtros. Uma execução faz tudo; rode em 1440x900 e em 390x844:
//   $env:PW = "<pasta do pacote playwright>"; node tests/rodar_playwright.cjs tests/v5_tela.js 1 1440x900
// Os números são comparados com o JSON pelo mesmo formatador do site (formatar.js), nunca com conta nova.
// Correção de 26/11/2026: 2 números (sem "Pares escolhidos") e o teste histórico em comparação compacta; a aba nos 4
// períodos e na troca de aba, com todos os cards com conteúdo; um erro forçado num card não apaga os outros; esperas por
// condição (não por tempo fixo) onde o teste falhava às vezes. O servidor tem de ser o scripts/servidor_local.py.
async (page) => {
  const espera = (ms = 400) => page.waitForTimeout(ms);
  const naLateral = async (acao) => {
    const botao = page.locator('#abrir-filtros');
    const celular = await botao.isVisible();
    if (celular) { await botao.click(); await espera(250); }
    await acao();
    if (celular) { await page.click('#fechar-filtros'); await espera(250); }
  };
  const r = {};

  // Todos os cards da aba com conteúdo, e nenhum com a mensagem de erro (desenharCard).
  const cardsCheios = () => page.evaluate(() => {
    const pd = document.getElementById('painel-produtos');
    const rede = echarts.getInstanceByDom(document.querySelector('.pd-rede .painel__grafico'));
    const c = {
      visivel: !pd.hidden,
      vazamento: document.querySelectorAll('.pd-vaz__pares tbody tr').length === 10 && document.querySelectorAll('.pd-vaz__numeros dd').length === 2
        && document.querySelectorAll('.pd-vaz__comparacao dd').length === 2,
      resumo: document.querySelector('.pd-resumo').textContent.trim().length > 0,
      marcas: document.querySelectorAll('.pd-marcas tbody tr').length > 0,
      pares: document.querySelectorAll('.pd-pares .tabela-pares tbody tr, .pd-pares .aviso-amostra').length > 0,
      rede: (rede?.getOption()?.series?.find((x) => x.id === 'nos')?.data?.length ?? 0) > 0,
      semErro: !pd.querySelector('.painel__erro, [data-erro]'),
    };
    return { ...c, ok: Object.values(c).every(Boolean) };
  });
  const esperarCards = () => page.waitForFunction(() => {
    const pd = document.getElementById('painel-produtos');
    return !pd.hidden && document.querySelectorAll('.pd-vaz__pares tbody tr').length === 10 && document.querySelectorAll('.pd-marcas tbody tr').length > 0
      && document.querySelector('.pd-resumo').textContent.trim().length > 0;
  }, null, { timeout: 15000 }).catch(() => null);

  await page.click('#aba-produtos');
  await esperarCards();
  await espera(500);
  r.abertura = await cardsCheios();

  // ---------------------------------------------------------------- números da tela = JSON (5 campanhas, "todos")
  const conferir = (n) => page.evaluate(async (n) => {
    const { fmt } = await import('/js/formatar.js');
    const ler = async (a) => (await (await fetch(`/data/${a}`)).json()).linhas;
    const [cesta, camp] = await Promise.all([ler('vazamento_cesta.json'), ler('vazamento_campanhas.json')]);
    const c = camp.find((l) => l.segmento === 'todos' && l.campanhas === n);
    const tabela = cesta.filter((l) => l.segmento === 'todos' && l.ordem_campanha !== null).sort((a, b) => a.ordem_campanha - b.ordem_campanha).slice(0, 10);
    const p = document.querySelector('.pd-vaz');
    const dd = [...p.querySelectorAll('.pd-vaz__numeros dd')].map((d) => d.textContent);
    const zero = c.hist_ic95_inf <= 0 && c.hist_ic95_sup >= 0;
    const teste = p.querySelector('.pd-vaz__teste');
    const comp = [...teste.querySelectorAll('.pd-vaz__comp')].map((x) => [x.querySelector('dt').textContent, x.querySelector('.pd-vaz__comp-valor').textContent,
      getComputedStyle(x.querySelector('.pd-vaz__comp-valor')).fontWeight]);
    const linhas = [...p.querySelectorAll('tbody tr')];
    const celulas = linhas.map((tr) => [...tr.children].map((x) => x.textContent));
    const esperado = tabela.map((l) => [l.subcategoria_a, l.subcategoria_b, fmt.contagem(l.clientes_sem_b),
      `${fmt.taxa(l.adocao_b_dado_a)} dos compradores de A vs. ${fmt.taxa(l.adocao_b_geral)} de todos`, `até ${fmt.usdGrande(l.valor_potencial)}`]);
    const marcadas = linhas.filter((tr) => tr.dataset.escolhida === 'true');
    const chave = (a, b) => `${a}|${b}`;
    return {
      numeros: JSON.stringify(dd) === JSON.stringify([fmt.contagem(c.clientes_unicos), `Até ${fmt.usdGrande(c.valor_potencial_total)}`])
        && !p.querySelector('.pd-vaz__numeros').textContent.includes('Pares escolhidos'),
      // Cada valor numa linha só: o texto do dd ocupa uma linha (uma altura de linha) e não transborda.
      semQuebra: [...p.querySelectorAll('.pd-vaz__numeros dd')].every((d) => { const f = document.createRange(); f.selectNodeContents(d);
        return new Set([...f.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size === 1 && d.scrollWidth <= d.clientWidth + 1; }),
      tabela: JSON.stringify(celulas) === JSON.stringify(esperado),
      destacadas: marcadas.length === n && JSON.stringify(marcadas.map((tr) => chave(tr.children[0].textContent, tr.children[1].textContent)))
        === JSON.stringify(c.pares.map((x) => chave(x.subcategoria_a, x.subcategoria_b))),
      teste: !p.querySelector('.pd-vaz__frase') && teste.querySelector('.pd-vaz__teste-rotulo').firstChild.textContent === 'Passaram a comprar B depois'
        && JSON.stringify(comp.map((x) => x.slice(0, 2))) === JSON.stringify([['Clientes da lista', fmt.taxa(c.hist_adocao_sinalizados)], ['Clientes parecidos', fmt.taxa(c.hist_adocao_demais_ajustada)]])
        && comp[0][2] === '700' && Number(comp[1][2]) < 700
        && (teste.querySelector('.pd-vaz__teste-etiqueta')?.textContent ?? null) === (zero ? 'diferença não confirmada' : null)
        && !/dados antigos|sinalizad|No teste/.test(p.innerText),
      comp,
      ligado: p.querySelector('.segmentado__opcao[aria-pressed="true"]')?.textContent === String(n),
      dd,
    };
  }, n);
  r.padrao5 = await conferir(5);
  const campanha = async (n) => { await page.click(`.pd-vaz .segmentado__opcao[data-campanhas="${n}"]`); await espera(); return conferir(n); };
  r.campanhas3 = await campanha(3);
  r.campanhas10 = await campanha(10);
  r.campanhas5 = await campanha(5);

  // ---------------------------------------------------------------- a tabela ao lado dos números (desktop) ou abaixo (celular)
  r.posicao = await page.evaluate(() => {
    const a = document.querySelector('.pd-vaz__resumo').getBoundingClientRect();
    const t = document.querySelector('.pd-vaz__tabela').getBoundingClientRect();
    const lado = innerWidth >= 1024;
    return { lado, ok: t.height > 100 && (lado ? t.left >= a.right - 1 && t.top < a.bottom : t.top >= a.bottom - 1) };
  });

  // ---------------------------------------------------------------- os 4 períodos e a troca de aba: todos os cards com conteúdo
  r.periodos = {};
  for (const per of ['4s', '13s', 'base', '26s']) {
    await naLateral(() => page.click(`.filtro[data-periodo="${per}"]`)); await esperarCards(); await espera(300);
    const direto = await cardsCheios();
    await page.click('#aba-visao-geral'); await page.waitForSelector('.vg .vg-crm__frase'); await espera(300);
    await page.click('#aba-produtos'); await esperarCards(); await espera(300);
    const pelaAba = await cardsCheios();
    r.periodos[per] = { ok: direto.ok && pelaAba.ok, ...(direto.ok ? {} : { direto }), ...(pelaAba.ok ? {} : { pelaAba }) };
  }

  // ---------------------------------------------------------------- um erro num card não apaga os outros (item 2)
  r.isolado = await page.evaluate(async () => {
    const { fmt } = await import('/js/formatar.js');
    const original = fmt.taxa;
    fmt.taxa = () => { throw new Error('erro forçado pelo teste v5_tela'); };
    document.querySelector('.pd-vaz .segmentado__opcao[data-campanhas="3"]').click();
    const filtro = document.querySelector('.filtro[data-periodo="13s"]');
    filtro.click();
    await new Promise((ok) => { setTimeout(ok, 1500); });
    const vaz = document.querySelector('.pd-vaz');
    const durante = {
      mensagem: vaz.querySelector(':scope > .painel__erro')?.textContent ?? null,
      vazEscondido: getComputedStyle(vaz.querySelector('.pd-vaz__corpo')).display === 'none',
      cabecalho: getComputedStyle(vaz.querySelector('.pd-vaz__cabecalho')).display !== 'none',
      outros: document.querySelectorAll('.pd-marcas tbody tr').length > 0 && document.querySelector('.pd-resumo').textContent.trim().length > 0
        && document.querySelectorAll('.pd-pares tbody tr').length > 0 && !document.querySelector('.pd-marcas[data-erro], .pd-pares[data-erro], .pd-rede[data-erro]'),
    };
    fmt.taxa = original;
    document.querySelector('.pd-vaz .segmentado__opcao[data-campanhas="5"]').click();
    document.querySelector('.filtro[data-periodo="26s"]').click();
    await new Promise((ok) => { setTimeout(ok, 1500); });
    const depois = { semMensagem: !vaz.querySelector('.painel__erro') && !vaz.dataset.erro, linhas: vaz.querySelectorAll('tbody tr').length };
    return { durante, depois, ok: durante.mensagem === 'Não foi possível mostrar este card.' && durante.vazEscondido && durante.cabecalho && durante.outros
      && depois.semMensagem && depois.linhas === 10 };
  });

  // ---------------------------------------------------------------- não segue período nem segmento
  const foto = () => page.evaluate(() => document.querySelector('.pd-vaz').innerText);
  const antes = await foto();
  await naLateral(() => page.click('.chip[data-segmento="Fiéis"]')); await espera(700);
  const comSegmento = await foto();
  await naLateral(() => page.click('.filtro[data-periodo="4s"]')); await espera(900);
  const comPeriodo = await foto();
  await naLateral(() => page.click('.chip[data-segmento="Fiéis"]')); await espera(500);
  await naLateral(() => page.click('.filtro[data-periodo="26s"]')); await espera(900);
  r.naoSegue = { segmento: comSegmento === antes, periodo: comPeriodo === antes };

  // ---------------------------------------------------------------- B3: "Pares característicos" com segmento ligado (nomes inteiros)
  const palavrasInteiras = (seletor) => page.evaluate((seletor) => {
    const quebradas = [];
    for (const no of document.querySelectorAll(seletor)) {
      if (!no.offsetParent) continue;
      const andar = document.createTreeWalker(no, NodeFilter.SHOW_TEXT);
      while (andar.nextNode()) {
        const t = andar.currentNode;
        for (const m of t.textContent.matchAll(/[^\s/]+\/?/g)) {
          const faixa = document.createRange();
          faixa.setStart(t, m.index); faixa.setEnd(t, m.index + m[0].length);
          const linhas = new Set([...faixa.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)));
          if (linhas.size > 1) quebradas.push(m[0]);
        }
      }
      if (no.scrollWidth > no.clientWidth + 1) quebradas.push(`transborda: ${no.textContent.slice(0, 30)}`);
    }
    return quebradas;
  }, seletor);
  await naLateral(() => page.click('.chip[data-segmento="Regulares"]')); await espera(700);
  r.b3ParesCaracteristicos = { titulo: await page.textContent('.pd-pares .painel__titulo'), quebradas: await palavrasInteiras('.pd-pares .tabela-pares .pares__nome') };
  await naLateral(() => page.click('.chip[data-segmento="Regulares"]')); await espera(500);
  r.b3Bloco = await palavrasInteiras('.pd-vaz__nome');

  // ---------------------------------------------------------------- departamento destaca, clique seleciona A
  await naLateral(async () => {
    await page.click('#botao-departamentos'); await espera(250);
    r.b3ListaDepartamentos = await palavrasInteiras('.lista-departamentos .opcao-departamento__nome');
    await page.locator('.opcao-departamento').filter({ has: page.locator('.opcao-departamento__nome', { hasText: /^DELI$/ }) }).click(); await espera(500);
    await page.keyboard.press('Escape'); await espera(200);
  });
  r.departamento = await page.evaluate(async () => {
    const { estado } = await import('/js/app.js');
    const deps = estado.filtros.departamentos;
    const linhas = [...document.querySelectorAll('.pd-vaz tbody tr')];
    const cesta = (await (await fetch('/data/vazamento_cesta.json')).json()).linhas.filter((l) => l.segmento === 'todos' && l.ordem_campanha !== null)
      .sort((a, b) => a.ordem_campanha - b.ordem_campanha).slice(0, 10);
    const esperado = cesta.map((l) => String(!deps.has(l.departamento_a) && !deps.has(l.departamento_b)));
    return { deps: [...deps], ok: deps.size === 1 && JSON.stringify(linhas.map((tr) => tr.dataset.fora)) === JSON.stringify(esperado),
             apagadas: esperado.filter((x) => x === 'true').length };
  });
  await naLateral(() => page.click('#limpar-filtros')); await espera(600);

  const linha = (i) => page.locator('.pd-vaz tbody tr').nth(i);
  await linha(0).click(); await espera();
  r.clique = await page.evaluate(() => ({ titulo: document.querySelector('.pd-pares .painel__titulo').textContent,
    pressionadas: [...document.querySelectorAll('.pd-vaz tbody tr[aria-pressed="true"]')].length }));
  r.clique.ok = r.clique.titulo === 'Pares com VEGETABLES - SHELF STABLE' && r.clique.pressionadas === 4;
  await linha(0).click(); await espera();
  r.desfaz = (await page.textContent('.pd-pares .painel__titulo')) !== 'Pares com VEGETABLES - SHELF STABLE';
  await linha(2).focus(); await page.keyboard.press('Enter'); await espera();
  r.teclado = (await page.textContent('.pd-pares .painel__titulo')) === 'Pares com BEEF';
  await page.keyboard.press('Escape'); await espera();

  // ---------------------------------------------------------------- B5, item a item, no card
  r.b5 = await page.evaluate(() => {
    const p = document.querySelector('.pd-vaz');
    const visivel = (n) => { for (let e = n.parentElement; e; e = e.parentElement) { if (e.hidden || e.classList.contains('sr-only') || e.classList.contains('info__texto') || getComputedStyle(e).display === 'none') return false; } return true; };
    const nos = []; const andar = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (andar.nextNode()) if (andar.currentNode.textContent.trim() && visivel(andar.currentNode)) nos.push(andar.currentNode);
    const texto = nos.map((n) => n.textContent).join(' ');
    const rgb = (c) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([a, b, c]) => [a, b, c].map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
    const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const fundo = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) return c.slice(0, 3); } return [255, 255, 255]; };
    const baixos = nos.map((n) => [n, contraste(rgb(getComputedStyle(n.parentElement).color).slice(0, 3), fundo(n.parentElement))]).filter(([, c]) => c < 4.5).map(([n, c]) => `${n.textContent.trim().slice(0, 25)} ${c.toFixed(2)}`);
    // O mesmo contraste com as linhas apagadas pelo departamento sobre o fundo das escolhidas (o pior caso).
    const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const piorCaso = contraste(hex(css('--text-muted')), hex(css('--seq-1')));
    const cores = [...p.querySelectorAll('*')].flatMap((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
    const proibidas = [css('--status-good'), css('--status-critical')].map((h) => `rgb(${hex(h).join(', ')})`);
    const escolhidas = [...p.querySelectorAll('tbody tr.pd-vaz__linha--escolhida')];
    const elementos = [...p.querySelectorAll('*')].filter((e) => e.offsetParent);
    return {
      1: { titulo: !/:/.test(p.querySelector('.painel__titulo').textContent), subtitulo: p.querySelector('.painel__subtitulo').textContent.split(/\s+/).length <= 10,
           umInfo: p.querySelectorAll('.info').length === 1 },
      2: elementos.every((e) => getComputedStyle(e).textTransform !== 'uppercase' && !(parseFloat(getComputedStyle(e).letterSpacing) > 0.5)),
      3: !['·', '⇄', '⚠', '◐', '→'].some((s) => texto.includes(s)) && !/[^\d\s]\s*×|×\s*[^\d\s]/.test(texto),
      4: JSON.stringify([...p.querySelectorAll('.painel__etiquetas .etiqueta-card')].map((e) => e.textContent)) === JSON.stringify(['últimas 26 semanas da base', 'todos os clientes']),
      5: ['lift', 'Lift', 'rank', 'teto', 'foto', 'semana 85', 'elegível', 'dados antigos', 'sinalizad', 'null', 'undefined', 'NaN'].filter((j) => texto.includes(j)),
      6: !!p.querySelector('table') && !texto.includes('O modelo ganha'),
      // 7: sem centavos; percentual com vírgula só abaixo de 10%, e sem vírgula só a partir de 10%.
      7: !/US\$\s?[\d.]+,\d\d\b/.test(texto) && [...texto.matchAll(/(\d+(?:,\d+)?)%/g)].map((m) => m[1])
        .every((v) => (v.includes(',') ? parseFloat(v.replace(',', '.')) < 10 && v.split(',')[1].length === 1 : Number(v) >= 10)),
      8: !!p.querySelector('.controle[role="group"] .segmentado') && p.querySelectorAll('.segmentado__opcao[aria-pressed]').length === 3
         && parseFloat(getComputedStyle(p.querySelector('.segmentado__opcao')).borderTopLeftRadius) < 100,
      9: !p.querySelector('.botao-tabela') && p.querySelectorAll('thead th[scope="col"]').length === 5 && p.querySelectorAll('tbody th[scope="row"]').length === 10 && !!p.querySelector('caption'),
      10: !/(^|\s)0(\s|$)/.test(p.querySelector('tbody').innerText) && !p.querySelector('.legenda, .vg-crm__legenda'),
      11: !texto.includes('…') && elementos.every((e) => getComputedStyle(e).textOverflow !== 'ellipsis') && [...p.querySelectorAll('tbody tr')].every((tr) => tr.title.includes(tr.children[0].textContent)),
      12: { baixos, piorCaso: Number(piorCaso.toFixed(2)), ok: !baixos.length && piorCaso >= 4.5 },
      13: { fundo: escolhidas.every((tr) => getComputedStyle(tr).backgroundColor === `rgb(${hex(css('--seq-1')).join(', ')})`), semVerdeVermelho: !cores.some((c) => proibidas.includes(c)) },
    };
  });
  const b5 = r.b5;
  r.b5ok = b5[1].titulo && b5[1].subtitulo && b5[1].umInfo && b5[2] && b5[3] && b5[4] && !b5[5].length && b5[6] && b5[7] && b5[8] && b5[9] && b5[10] && b5[11] && b5[12].ok && b5[13].fundo && b5[13].semVerdeVermelho;

  // ---------------------------------------------------------------- layout: sem rolagem para o lado
  r.layout = await page.evaluate(() => ({ semRolagemLateral: document.documentElement.scrollWidth <= innerWidth,
    tabelaCabe: (() => { const t = document.querySelector('.pd-vaz__tabela'); return t.scrollWidth <= t.clientWidth + 1; })() }));

  // ---------------------------------------------------------------- B3: Top 10 subcategorias e rótulos de eixo
  await page.click('#aba-categoria');
  const graficoPronto = () => page.waitForFunction(() => {
    const dom = document.querySelector('.ct-subcategorias .painel__grafico');
    return !!dom && !!echarts.getInstanceByDom(dom)?.getOption()?.yAxis?.[0]?.data?.length;
  }, null, { timeout: 15000 }).catch(() => null);
  await graficoPronto(); await espera(300);
  const top10 = () => page.evaluate(() => {
    const dom = document.querySelector('.ct-subcategorias .painel__grafico');
    const g = echarts.getInstanceByDom(dom);
    const n = g.getOption().yAxis[0].data.length;
    return { n, altura: dom.getBoundingClientRect().height, esperado: n * 32 + 8 };
  });
  const cortados = () => page.evaluate(() => {
    const fora = [];
    for (const dom of document.querySelectorAll('.painel-aba:not([hidden]) [_echarts_instance_]')) {
      const g = echarts.getInstanceByDom(dom); if (!g || dom.offsetParent === null) continue;
      for (const e of g.getZr().storage.getDisplayList()) {
        if (e.type !== 'tspan' || !e.style?.text || e.invisible || e.ignore) continue;
        const b = e.getBoundingRect().clone(); b.applyTransform(e.getComputedTransform());
        if (b.x < -1 || b.x + b.width > g.getWidth() + 1) fora.push(e.style.text);
      }
    }
    return fora;
  });
  r.b3Top10 = [await top10()];
  r.b3Cortados = { categoria: await cortados() };
  const deps = await page.locator('.ct .item-lista').count();
  for (let i = 1; i < deps; i++) {
    await page.locator('.ct .item-lista').nth(i).click(); await graficoPronto(); await espera(300);
    const c = await cortados(); if (c.length) r.b3Cortados[`dep${i}`] = c;
    if (i <= 3) r.b3Top10.push(await top10());
  }
  await page.locator('.ct .item-lista').nth(0).click(); await espera(300);
  await page.click('#aba-visao-geral'); await page.waitForSelector('.vg .vg-crm__frase'); await espera(900);
  r.b3Cortados.visaoGeral = await cortados();
  await page.click('#aba-produtos'); await esperarCards(); await espera(700);
  r.b3Cortados.produtos = await cortados();

  const falhas = [];
  if (!r.abertura.ok) falhas.push('abertura');
  for (const k of ['padrao5', 'campanhas3', 'campanhas10', 'campanhas5']) for (const c of ['numeros', 'semQuebra', 'tabela', 'destacadas', 'teste', 'ligado']) if (!r[k][c]) falhas.push(`${k}.${c}`);
  if (!r.posicao.ok) falhas.push('posicao');
  for (const [per, v] of Object.entries(r.periodos)) if (!v.ok) falhas.push(`periodo.${per}`);
  if (!r.isolado.ok) falhas.push('isolado');
  if (!r.naoSegue.segmento || !r.naoSegue.periodo) falhas.push('naoSegue');
  if (r.b3ParesCaracteristicos.titulo !== 'Pares característicos' || r.b3ParesCaracteristicos.quebradas.length) falhas.push('b3ParesCaracteristicos');
  if (r.b3Bloco.length) falhas.push('b3Bloco');
  if (r.b3ListaDepartamentos.length) falhas.push('b3ListaDepartamentos');
  if (!r.departamento.ok) falhas.push('departamento');
  if (!r.clique.ok || !r.desfaz || !r.teclado) falhas.push('clique');
  if (!r.b5ok) falhas.push('b5');
  if (!r.layout.semRolagemLateral || !r.layout.tabelaCabe) falhas.push('layout');
  if (r.b3Top10.some((t) => Math.abs(t.altura - t.esperado) > 1)) falhas.push('b3Top10');
  if (Object.values(r.b3Cortados).some((c) => c.length)) falhas.push('b3Cortados');
  return { ok: !falhas.length, falhas, r };
}
