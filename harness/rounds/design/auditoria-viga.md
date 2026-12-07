# DESIGN: auditoria da tela /grafico e proposta (Viga, 07/dez)
Origem: o Cauan disse "não está nada amigável a interface". Ele usa muito pelo celular e às vezes no Mac.
Prints ficam fora do repo (têm saída do módulo real). Caminhos absolutos no fim.

## 1. Auditoria (tela como estava, medida em 390 px e 1280 px)
**Fato medido:** no celular a página tinha 2.663 px de altura (mais de 3 telas) e o gráfico ocupava 420 px, menos da metade da primeira tela. No Mac, 1.451 px; o gráfico disputava a altura com seis painéis sempre abertos.

O que confunde
- A palavra "níveis" aparecia em três lugares com três significados: as linhas do gráfico, a tabela dentro de "Indicador e leitura" e o painel "Níveis acima e níveis abaixo".
- Cada frase da leitura repetia a mesma data e hora (dez vezes seguidas), e o título repetia de novo.
- Livro e volume misturavam, na mesma linha corrida, o controle (piso, janela), a legenda da cor e o texto explicativo. No celular quebrava em quatro ou cinco linhas sem ordem.
- No celular, os nomes das linhas e das marcas eram escritos em cima dos candles e tapavam o preço. Nome cortado na borda.
- O preço atual não aparecia em destaque em lugar nenhum: só na etiqueta pequena do eixo e na linha de abertura/máxima/mínima/fechamento.
- "Volume ... (spot Binance, UTC)" e "o dia vira 00:00 de Brasília" na mesma tela, sem dizer qual vale para quê.

O que sobra (não precisa estar sempre à vista)
- Texto de legenda do livro e do volume: lido uma vez, ocupava espaço para sempre.
- As onze linhas do indicador em tabela, a maioria longe do preço.
- "Últimos 3 dias" e "Dados" (tick mínimo, candles carregados, moeda, fonte).
- "Voltar para a negociação" por extenso ocupando uma linha do celular.

O que compete pela atenção
- Seis painéis com o mesmo peso visual e todos abertos: nada dizia o que ler primeiro.
- A leitura do leitor (o que mais interessa depois do gráfico) ficava abaixo de dois painéis de configuração.
- Dois títulos em caixa alta pequena ao lado de caixas de marcar: pareciam rótulo, não botão. Alvo de toque de 13 px.
- Tamanho de letra de 13 px em tudo; no celular os campos de escolha ficavam abaixo de 16 px (o navegador do iPhone dá zoom ao tocar).

## 2. Proposta (o mínimo já implementado, sem commit)
Hierarquia: **linha de cima → resumo → gráfico → camadas → painéis recolhidos**.
- **Linha de cima, uma só:** voltar (seta), ativo, 5 min / 60 min, estado (ponto colorido).
- **Resumo:** preço grande com o tempo para fechar o candle; a primeira linha do leitor exatamente como o módulo mandou (hoje é a curva); a ordem parada mais próxima acima e abaixo que alcança o piso escolhido (livro "agora", com distância em % e quantidade).
- **Gráfico manda:** 62% da altura da tela no celular; no Mac ocupa toda a altura e os painéis vão para uma coluna à direita de 380 px com rolagem própria. A página do Mac não rola mais.
- **Abertura, máxima, mínima, fechamento** foram para dentro do gráfico, no canto, junto com o que o dedo ou o mouse apontam (marcas do candle, livro e volume naquele preço).
- **Camadas** em botões de liga/desliga logo abaixo do gráfico: Livro, Volume, Linhas, Marcas. Linhas e Marcas são novas. A escolha fica gravada no aparelho.
- **Painéis recolhidos por padrão**, cada um com uma dica curta na linha fechada: Leitura, Níveis acima e abaixo, Linhas do gráfico, Livro, Volume por preço, Últimos 3 dias, Dados. O que ele abrir fica aberto na próxima visita.
- **No celular** as linhas mostram só o preço colorido no eixo e as marcas só a seta; o nome aparece no canto ao tocar no candle e nos painéis.
- **Tokens** (em chart.css): três tamanhos de letra (12, 14, 22), quatro espaços (4, 8, 12, 16), alvo de toque de 44 px em tela de toque e 32 px com mouse, cores só as de styles.css. Campos de escolha com 16 px no celular.
- **Mantido:** sem texto de aviso; estados (atrasado, sem dados, candle faltando) continuam aparecendo; nada de indicators/ no build (check-dist passou).

**Fato medido depois:** celular com tudo recolhido 1.135 px (antes 2.663); Mac 800 px, sem rolagem da página.

## 3. O que eu não resolvi e precisa de decisão ou de colega
- **"Direção da curva" no resumo:** a web não conhece nome de bloco (regra do M7). Mostro o primeiro bloco que o módulo manda, com o texto inteiro, que no celular ocupa duas linhas. Proposta ao Pavio: um campo opcional de resumo curto na saída.
- **"Liquidez mais próxima" no resumo:** hoje sai do livro. Na rodada 6 o Cauan disse que a liquidez que ele lê é o mapa de liquidações; quando a #90 existir, este pedaço do resumo deve vir de lá. É uma conta da web em dado cru com o piso que ele escolhe; a Lupa diz se isso fere "a web não classifica".
- **Arrastar com o dedo para cima e para baixo** dentro do gráfico continua mexendo no preço, não rola a página. Deixei espaço fora do gráfico para rolar. Não mudei o gesto.
- **Logotipo da biblioteca de gráfico** no canto: a licença pede atribuição; não tirei.
- **Modo claro:** não existe; a tela é só escura. Não fiz.

## 4. Não testado
Celular de verdade (só navegador sem tela, 390 px, com toque emulado); 60 min; estados de atraso e de servidor fora do ar no layout novo; leitor de tela; girar o celular.

## Prints (fora do repo)
Antes:
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/antes-390-dobra.png
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/antes-390-inteira.png
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/antes-1280-dobra.png
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/antes-1280-inteira.png
Depois:
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois-390-dobra.png
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois-390-aberta.png (todos os painéis abertos)
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois-1280-dobra.png
- /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois-1280-aberta.png

## Acréscimo (mesmo dia): mapa de liquidações (#90) dentro do layout novo
- O mapa entrou como segunda visão da mesma página (botões Candles / Mapa na linha de cima), com o mesmo esqueleto: resumo, desenho, controles, painéis.
- Prints com dado INVENTADO (podem circular, não têm nada do módulo): /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/mapa-inventado-390-24h.png, /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/mapa-inventado-390-7d.png, /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/mapa-inventado-1280-24h.png, /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/mapa-inventado-1280-7d.png

## Depois da revisão da Lupa (#94)
- **94.1 feito:** a "ordem parada mais próxima" saiu do resumo, com a conta e o teste dela. O resumo agora é só preço e a primeira linha do leitor. A seção 2 acima descreve a versão anterior neste ponto.
- **94.2 feito:** painel fechado mostra o estado na própria linha (indicador falhou, servidor não respondeu, atrasado, sem livro recente), em âmbar. Conferido na tela com falhas simuladas (livro e volume fora do ar, módulo inventado que falha ao calcular): /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois2-390-falhas.png
- **94.3 feito:** no celular, ao tocar, o canto mostra o nome e o preço da linha mais perto do dedo. Não testei o toque de verdade.
- **94.4 feito:** "spot" ao lado do ativo; vira "futuros" na visão do mapa.
- **94.5 feito:** unidade do volume de volta no canto.
- **94.6 conferido:** botão desligado fica sem preenchimento e com letra cinza (visível no print acima, "Marcas" desligado).
- **94.7 não mexi:** ponto decimal no eixo de preço.
- **Mapa velho:** com o dado atrasado, os painéis e o resumo do mapa esvaziam; o desenho fica. Hoje o atraso é medido pelo fim da última coluna; quando a grade trouxer o instante próprio, troco.
- Prints da versão final: /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois2-390-dobra.png, /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois2-390-aberta.png, /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois2-1280-dobra.png, /private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/design/depois2-1280-aberta.png
