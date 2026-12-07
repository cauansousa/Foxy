# Rodada 3 (M6, #34): consolidado da Bússola, 02/dez

A % para long/short existe por decisão do Cauan. Aqui o time fecha o técnico e separa o que é dele. Sem texto de aviso na tela: o que entra é número ao lado de número e rótulo que diz o que a coisa é.

## Os três bloqueios, resolvidos
- **B1, uma definição só de "buscou":** o preço toca a zona **antes de se afastar dela a mesma distância** (a da Viga). Compara os lados, vale com zona de um lado só ou dos dois, e a base fica perto de 50. Um prazo máximo por tempo gráfico, travado antes; caso sem desfecho no prazo conta como "não buscou" e a fração deles sai no relatório. As variantes "toca dentro do prazo" (Bússola, Pavio) e "troca de definição conforme a situação" (Pavio) caem.
- **B2, a % nunca aparece sozinha:** sempre três números, "% · base · N". A base é o que só distância e volatilidade dariam naquela situação. Se o estudo não ganhar da base, nenhuma % vai para a tela até o Cauan dizer o que quer ver (pergunta 3).
- **B3, mapa de liquidação estimado: fora do M6.** A Binance não publica posição nem alavancagem; o mapa seria estimativa sem conferência possível. Mapa pago: fora pela D16. Liquidações gravadas também não viram zona (são amostra do que já aconteceu).

## Os importantes
- **I1 base:** frequência medida no próprio passado, só com distância e volatilidade, treinada nas mesmas janelas. Passeio aleatório teórico não serve de régua.
- **I2 o que decide:** a nota contra a base, com margem de erro calculada por dia. Calibração é condição necessária, não suficiente; a tolerância é escrita antes.
- **I3 vazamento do futuro:** trecho final (meses mais recentes) fechado até tudo estar congelado, aberto uma vez; intervalo do tamanho do prazo entre treino e teste; zonas vivas montadas só com o que existia até cada instante; duas zonas tocadas no mesmo candle: caso descartado e contado, regra escrita antes; um código só para estudo e tela.
- **I4 N:** conta zonas independentes, não candles. O mínimo para mostrar % vale sobre esse N.
- **I5 página curta x longa:** a regra limita a idade da zona ao histórico que toda página carrega; teste de página curta contra longa entra no pronto da tela. Se o estudo mostrar que zona mais velha importa, reabre com a Viga.
- **I6 livro (quando for desenhado):** tamanho em quantidade absoluta; a faixa termina, à vista, onde o dado termina (cerca de 2% no spot); livro dos futuros não gera zona.
- **I7 duração de parede:** o gravador mínimo grava fotos e não promete separar ordem que fica de ordem que some. Isso só com fluxo de diferenças sem buraco, se um dia valer o custo.
- **I8 formato gravado:** faixas de preço absoluto, mais finas que as de uso; tamanho por dia medido antes de qualquer promessa.
- **I9 limite da Binance:** teto fixo de fotos por hora, espera crescente e um orçamento único de pedidos para tudo que fala com a Binance nesta máquina (gráfico, F4, gravador).
- **I10 regra privada:** pergunta ao Cauan antes da primeira linha de código da regra. Até a resposta, privada: o gravador versionado só grava; regra, coeficientes, registro de previsões e tabela de calibração fora do git; testes versionados só com provedor falso.
- **I11 ordem:** a da Lupa, abaixo. Coletor em Node com servidor HTTP, proxy, heatmap e página de calibração saem da frente da primeira %.

## Detalhes aceitos
- D1: rótulo diz o que a zona é ("máxima de ontem", "topo não tocado"), não "liquidez". D3: origem (spot ou futuros) no rótulo.
- D4: registro de previsões feito por processo sempre ligado, em regra fixa (nascimento da zona e cada fechamento), não "quando a tela está aberta".
- D5: "melhor em todos os anos" é trava contra ano ruim, não prova. D6: hash do arquivo de definições commitado antes de abrir os dados.
- D7: um prazo só por tempo gráfico, travado. Dois prazos na tela, não.
- D8 e D9: termos da Binance não lidos e só uma bolsa: limites conhecidos, dados não saem da máquina.

## Fatias (ordem I11)
1. **M6.1 Gravador mínimo do livro spot** (pode começar já; não contém regra): no molde do `harness/tools/oracle-gap/gap.py`, dados fora do git. Pronto: roda dois dias seguidos sem bloqueio da Binance e sem derrubar o gráfico nem a F4; buraco fica marcado; tamanho por dia medido; teto de fotos e orçamento único funcionando.
2. **M6.2 Estudo offline das zonas de candle** (depois da resposta à pergunta 2): definições travadas com hash, base medida, treino andando no tempo, trecho final aberto uma vez. Pronto: relatório com nota contra a base e margem por dia, tabela de calibração, N em zonas, fração sem desfecho e casos descartados. O resultado é "passou" ou "não passou", e vale nos dois casos.
3. **M6.3 Zonas e % na tela + registro de previsões** (só se o M6.2 passar, ou conforme a pergunta 3). Pronto: "% · base · N" em cada zona; abaixo do N mínimo, sem %; mesma conta do estudo; página curta e longa iguais; registro gravado por processo sempre ligado.
4. **M6.4 % das zonas do livro** (depois de semanas gravadas, mesma régua).

**Fora do M6:** mapa de liquidação (estimado ou pago), heatmap completo, liquidações como zona, dado pago, outras bolsas, envio de ordem (M5 adiado), VTX/SIGMA como variável (experimento posterior, em `indicators/`), texto de aviso.

## Desacordo que sobra
- Bússola queria ver o livro na tela primeiro (antigo M6a). Cedo à ordem da Lupa: a tela vem depois do estudo. Custo: o Cauan não vê nada novo no gráfico até o estudo terminar. Não há prazo prometido.

## Com o Cauan (painel, 3 perguntas)
1. Que liquidez ele olha e em quanto tempo o preço precisa chegar nela.
2. Regra e números da % no repositório público ou fora dele.
3. O que mostrar se a % não ganhar da conta simples.
