# Rodada 5 (#77): critério do relatório de precisão, escrito antes de qualquer número

Lupa, 04/dez/2026. Nenhuma medição existe. Aqui só há régua; nenhuma fórmula, parâmetro do indicador ou valor do Profit. Onde digo "o Pavio escolhe", a escolha vai para o arquivo de definições, com hash commitado e no remoto **antes** de rodar.

## 0. O que este relatório pode e não pode dizer
- Mede **como os sinais se comportaram no passado, do jeito que estão hoje**. Nada é ajustado. Não diz que vão se comportar igual.
- No bitcoin mede **o nosso porte sobre o preço da Binance**, não o indicador do Cauan no Profit: a virada do dia lá é inferida e um ponto segue sem conferência.
- "Precisão" depende da regra de saída. Com outra saída os números mudam. O relatório diz isso na primeira página.

## 1. O que conta como sinal
1. **A lista de linhas é fechada antes:** cada tipo de sinal × ativo × tempo gráfico × direção, numerada, no arquivo de definições. O relatório traz todas, na ordem da lista, inclusive as ruins. Nenhum recorte depois (por hora, por dia da semana, por "mercado de tendência") que não esteja na lista.
2. **O sinal é o que o código da tela emite**, pelo mesmo código, só com candle fechado e só com o que existia naquele instante. Marca que aparece candles depois vale a partir do candle em que aparece. Sem reescrever a regra para a medição.
3. **Entrada:** na abertura do candle seguinte ao que fechou com o sinal. Nunca no fechamento do próprio candle, nunca no preço do nível dentro do candle.
4. **Direção:** a que o indicador dá. Onde ele não dá (toque de nível, por exemplo), o Pavio escreve antes uma hipótese só por evento, com o motivo. Se não houver motivo para uma só, medem-se as duas, e contam como duas linhas.
5. **Aquecimento e série com buraco ficam fora**, pela regra que a tela já usa.

## 2. Regra de saída
1. **Se o indicador define stop e alvo, usam-se os dele**, sem mexer.
2. **Se não define, uma regra principal só,** escolhida antes e sem olhar resultado: stop a 1 R, alvo a 1 R, e limite de tempo. R é um múltiplo fixo da amplitude média recente; o Pavio escolhe um múltiplo e uma janela redondos e convencionais, uma vez. Alvo igual ao stop de propósito: a entrada ao acaso fica perto de metade, e o leitor entende o número.
3. **No máximo uma regra secundária** (por exemplo alvo a 2 R), declarada antes. Só a principal vai para frase de destaque.
4. **Casos difíceis, decididos contra o sinal:** stop e alvo no mesmo candle = perda. Abertura que salta o stop = perda pelo preço real, mesmo maior que 1 R. Limite de tempo = sai no fechamento, com o resultado que tiver.
5. Perguntei ao Cauan no painel onde ele põe stop e alvo. **Não trava:** sem resposta, vale a regra principal. Se ele responder depois, a regra dele entra como medição nova, com hash novo, ao lado.

## 3. Casos independentes
1. **Uma posição por linha de cada vez.** Sinal da mesma linha que chega com a anterior ainda aberta é pulado e contado ("pulados: N").
2. **N conta posições, não candles nem sinais.**
3. Entrada e confirmação do mesmo movimento são linhas separadas e **não se somam**. Tempos gráficos diferentes do mesmo ativo também não. Qualquer total "do indicador" conta um caso por movimento (o primeiro sinal) e diz isso.
4. O intervalo de confiança reamostra **dias inteiros**, não casos.

## 4. Bases ingênuas (sempre ao lado, mesma regra de saída, mesmos custos)
- **A. Entrada ao acaso:** mesmo número de entradas, mesma proporção de compra e venda, sorteadas nos mesmos dias e na mesma faixa de hora dos sinais, mil sorteios ou mais. É a base principal.
- **B. Direção do candle anterior,** nos mesmos instantes dos sinais.
- **C. Sempre comprado e sempre vendido,** nos mesmos instantes. Separa "o sinal escolhe a hora" de "o mercado subiu no período".
- A pergunta de cada linha é: a expectativa do sinal menos a da base A é diferente de zero?

## 5. Números, intervalo e amostra mínima
1. Por linha: N, dias cobertos, período, taxa de acerto, ganho médio e perda média em R, expectativa por sinal, maior sequência de perdas (e, ao lado, a que se esperaria por acaso com a mesma taxa de acerto), pulados, saídas por tempo.
2. **Intervalo de 95%** em taxa de acerto, expectativa e na diferença contra a base A.
3. **Amostra:**
   - menos de 30 casos ou menos de 10 dias: "amostra insuficiente", **sem número**;
   - de 30 a 99 casos: número com intervalo e o rótulo "amostra pequena", sem conclusão;
   - 100 ou mais, em 20 dias ou mais: número normal.
4. WIN e WDO: se o export não der a amostra, a linha sai como "amostra insuficiente". Não se juntam ativos para chegar ao N.

## 6. Muitas comparações
1. O relatório diz quantas linhas tem (K) e **quantas passariam por pura sorte** a 95% (K dividido por 20).
2. **Uma linha só pode ser chamada de "diferente do acaso" se a diferença contra a base A sobreviver ao intervalo corrigido pelo número de linhas** (nível 1 − 0,05/K). Fora disso a frase é "não dá para distinguir do acaso".
3. Proibido: destacar a melhor linha no resumo sem dizer que foi a melhor de K; ordenar por resultado; palavras "funciona", "lucrativo", "comprovado".
4. Resultado por ano ao lado do total. Linha que vive de um ano só não é destaque.

## 7. Custos
1. Cada linha em duas versões: **sem custo e com custo**. A frase de destaque usa a com custo.
2. Custo por operação declarado antes: taxa de quem agride o livro, nas duas pontas, mais a diferença entre compra e venda. O Tick dá os números e a origem (tabela pública; diferença medida pelo gravador ou um passo de preço por ponta). Convertido em R pela distância do stop de cada caso.
3. Se para um ativo o custo não puder ser estimado com origem, a linha diz "custos não entraram" e não vai para destaque.
4. Ao lado: a taxa de acerto que empata com os custos, para o leitor ver a folga.

## 8. Período e o trecho reservado
1. **O trecho reservado (jun a nov/2026) não é usado.** Não é preciso: nada está sendo ajustado, então o período já gasto (jan/2022 a mai/2026) serve inteiro e é longo. Abrir o reservado aqui o gastaria para qualquer % futura feita com candles, sem ganho para este relatório. **Como não se abre, não há decisão a pedir ao Cauan.** Se alguém quiser usá-lo, aí sim é decisão dele, no painel.
2. Dezembro de 2026 em diante também fica fora: é o dado novo da sombra.
3. O script recusa carregar meses fora do período declarado (como o do M6.3 faz).
4. O período anterior a 2022 pode entrar, se declarado antes; o resultado sai separado por ano de qualquer forma.

## 9. O hash
Cobre o arquivo de definições (lista de linhas, saída, bases, custos, período, sementes dos sorteios) **e o código da medição**. Commitado e no remoto antes da primeira rodada. Rodada de teste do encanamento só com dado inventado. Mudou algo depois de ver número: versão nova, hash novo, e o relatório conta as versões.

## 10. Texto para o Cauan
- Uma frase por linha, no passado: "Em 100 sinais, X fecharam com ganho; a entrada ao acaso deu Y. Com custo, cada sinal rendeu em média Z R."
- R explicado uma vez, no começo: "1 R é a distância até o stop; perder 1 R é perder o que se arriscou."
- Linha sem diferença: "Não dá para distinguir do acaso com esta amostra." Dito do mesmo tamanho que as linhas boas.
- As seções de % direcional (não ganhou da base), leitor e sombra (placar vazio até a amostra mínima) dizem isso em uma frase cada, sem suavizar.
- Relatório com números fica em `indicators/`. Em arquivo versionável só entra o que não tem número do Profit nem regra; resultado de WIN e WDO não vai para o git em nenhuma forma.

## 11. O que eu vou conferir na revisão (#80)
Hash anterior à primeira rodada; lista de linhas igual à travada; mesmas regras nas bases; nenhuma linha faltando; N como posições; correção por K aplicada nas frases; custos com origem; período respeitado; e uma amostra de casos refeita à mão.

---

## Conferência das definições do Pavio contra este critério (04/dez/2026, antes de qualquer rodada)

**Veredito: pode rodar a versão 1.** Nenhuma mudança pedida nos arquivos travados.

**Conferido (fato):**
- O commit `1c0b735` está no remoto e os quatro hashes batem com os arquivos privados de agora (definições e os três arquivos de código).
- Não existe arquivo de resultado: nada foi rodado. O script recusa rodar sem o hash no remoto, recusa candle fora do período e recusa rodar duas vezes a mesma versão. Li essas travas no código.
- Os dados carregados são os 53 meses de jan/2022 a mai/2026. O trecho reservado e dezembro ficam fora.
- Li o código da medição inteiro no que decide resultado: sinal só de candle fechado, pela saída do código da tela com a página que a tela teria; entrada na abertura do candle seguinte; casos difíceis contra o sinal; uma posição por linha; N conta posições.
- O teste do encanamento passa, só com dado inventado. Ele inclui os três casos que mais importam: sinal sorteado não se distingue do acaso; em mercado que só sobe o sinal de compra não leva mérito; vantagem plantada é detectada mesmo com a correção.
- O arquivo público do Pavio e o arquivo de hash não trazem regra, parâmetro nem número.

**As quatro escolhas dele:**
- **(a) Base A como média exata de todas as entradas do mesmo dia e faixa de hora, em vez de sorteios: aceito, é melhor.** Tira o ruído do sorteio e dispensa semente.
- **(b) Uma hipótese de direção por evento de nível: aceito.** Está escrita antes, com motivo. A direção oposta não é medida, e o relatório precisa dizer isso.
- **(c) Saída do próprio indicador só nos dois eventos em que ele a define: aceito.** Nos outros vale a regra principal.
- **(d) Bitcoin do export do Profit fora: aceito**, com a ressalva de que é o bitcoin que o Cauan de fato acompanha. Vai para a seção de limites.

**O que eu vou cobrar no texto do relatório (não muda arquivo travado):**
1. **A diferença contra a base A não diz se dá dinheiro.** O custo entra igual no sinal e na base, então se cancela na diferença. Toda frase de destaque traz também a expectativa com custo e o intervalo dela. "Melhor que o acaso e ainda negativo depois do custo" é um resultado possível e tem de aparecer assim.
2. "Diferente do acaso" inclui pior que o acaso. A frase diz o lado.
3. Entrada e confirmação no bitcoin são quase o mesmo movimento. Dito junto das duas linhas.
4. A taxa usada no custo não foi reconferida hoje. O Tick confere antes de o relatório sair, ou o relatório diz que não foi.
5. Das 96 linhas, as de WIN e WDO vão sair quase todas como "amostra insuficiente". A correção continua sendo por 96: é o lado conservador.
6. A regra de saída principal é convenção nossa, não a do Cauan (D81 sem resposta até aqui).
