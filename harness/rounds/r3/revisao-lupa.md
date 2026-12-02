# Rodada 3 (M6, #34): crítica da Lupa

Lupa, 02/dez/2026. Li `tick.md`, `pavio.md`, `viga.md` e `bussola.md`. Não rodei nada: tudo aqui é leitura das quatro posições. Onde digo "fato", é fato afirmado por um colega que eu não repeti.

A % para long/short existe por decisão do Cauan; não discuto. Ataco se o número que vai para a tela é o que ele acha que é. Não peço texto de aviso em lugar nenhum: o que peço abaixo é número ao lado de número e rótulo que diga o que a coisa é.

Nada na rodada toca `contracts/`, `engine/` ou o `Exchange`. O M5 continua bloqueado e ninguém propôs ligar a % a envio de ordem. Bom.

## BLOQUEIA

**B1. Há três definições diferentes de "buscou", e a % muda de sentido conforme a escolhida.**
- Pavio: toca dentro de um prazo; e, quando há zona dos dois lados, "toca a de cima antes da de baixo". Bússola: toca dentro de H. Viga: toca antes de se afastar a mesma distância.
- Cenário: zona a uma distância curta. Pela definição de prazo, a % sai perto de 90 só porque está perto, para cima ou para baixo, ao mesmo tempo. Pela da Viga, sai perto de 50. O Cauan vê "90%" e entra comprado; o número não dizia nada sobre direção.
- O Pavio ainda propõe trocar de definição conforme a situação (dois lados ou um lado só). Na tela seriam dois números com a mesma cara e bases diferentes.
- Para seguir: uma definição só, escrita antes de qualquer medição. Como o uso declarado é long/short, tem que ser uma das duas que comparam os lados (a do Pavio "antes da outra" ou a da Viga). A de prazo simples não serve para esse uso.

**B2. Mostrar a % ingênua quando o modelo não ganha dela, sem a base ao lado.**
- Pavio e Bússola: "se não for melhor que a ingênua, mostramos a ingênua e dizemos no relatório". O relatório o Cauan não lê na hora de operar, e a tela não tem aviso.
- Cenário: o modelo empata com a conta de distância. A tela mostra "70%" em cada zona. Ele lê como vantagem medida; é geometria.
- Para seguir sem texto: a % nunca aparece sozinha. Vai sempre com a base daquela situação (o que a simples distância daria) e o número de casos. Se as duas forem iguais, ele vê que são iguais. Se o time não quiser três números, a alternativa honesta é não mostrar % enquanto não ganhar da base.

**B3. "Mapa de liquidação" próprio, feito de open interest mais candles, não tem como ser conferido como mapa.**
- Fato (Tick): a Binance não publica posição, alavancagem nem preço de liquidação. A única verdade disponível é o fluxo de liquidações, que entrega só a maior de cada segundo.
- Cenário: o time desenha "níveis de liquidação" a partir de uma distribuição de alavancagem suposta. Nenhum dado diz se os níveis estão no lugar certo; a amostra de uma por segundo não permite somar nem localizar. É estimativa com cara de dado da bolsa.
- Para seguir: fica fora do M6 (a Bússola já deixa como "só proposta"; concordo e endureço). Se um dia entrar, entra como mais uma zona candidata, julgada só pela mesma régua de toque das outras, e com "estimado" no rótulo. Mapa pago de terceiros: fora pela D16, e é a mesma estimativa.

## IMPORTANTE

**I1. A régua de comparação proposta é fraca demais.** O Pavio define a ingênua como "a chance que um preço sem direção teria". Cenário: preço real tem dias calmos e dias violentos em blocos; qualquer tabela ganha de um passeio aleatório teórico, e o critério "melhor que a ingênua" passa sem o modelo saber nada de liquidez. A base tem que ser a frequência medida no próprio passado, só com distância e volatilidade, treinada nas mesmas janelas. O que interessa é quanto a zona acrescenta a isso.

**I2. A tolerância de calibração é maior que a vantagem que se espera achar.** Com definição que compara lados, a base fica perto de 50, e uma vantagem real, se existir, é de poucos pontos. "Dentro de ±5 pontos" não separa 50 de 55. Cenário: um modelo que só repete a base passa na calibração. Calibração é condição necessária; o que decide é a nota contra a base (I1), com margem de erro.

**I3. Vazamentos do futuro que as posições não fecham.** O Pavio já cobre o principal (zona só vale depois de confirmada). Faltam:
- *Escolhas feitas olhando tudo.* Largura do topo, prazo, faixas, quais variáveis entram: se forem ajustados vendo os anos inteiros, andar no tempo depois não limpa. Precisa de um trecho final (os meses mais recentes) que ninguém abre até tudo estar congelado, e que se abre uma vez.
- *Fronteira entre treino e teste.* Um caso do fim do mês de treino só se resolve dentro do mês de teste. Precisa de um intervalo do tamanho do prazo entre os dois.
- *Zona "ainda não tocada".* A lista de zonas vivas em cada instante tem que ser montada só com o que existia até ali. Se sair de uma passada pelo histórico inteiro, some justamente o que foi tocado depois.
- *As duas zonas tocadas no mesmo candle.* Em 5 minutos de movimento forte isso acontece, e o candle não diz qual veio antes. A regra para esse caso (descartar, ou descer para dado mais fino) tem que estar escrita antes.
- *Treino e tela com contas diferentes.* Se o estudo roda num script e a tela recalcula por outro caminho, a % mostrada não é a que foi medida. Um código só para as duas coisas.

**I4. O "número de casos" ao lado da % vai parecer muito maior do que é.** A mesma zona avaliada a cada candle gera centenas de linhas quase idênticas. O Pavio diz que a margem se calcula por dia; mas o N que vai para a tela não está definido. Cenário: "70% (1.840 casos)" que na verdade são 40 zonas. O N mostrado tem que ser de casos independentes (zonas ou dias), e o mínimo para mostrar % vale sobre esse N.

**I5. A página com pouco histórico vai ver zonas diferentes da página com muito.** É o mesmo problema do 26.1. Cenário: um topo de três dias atrás não tocado existe para quem tem o histórico e não existe para a página que carregou 500 candles; as duas mostram zonas e % diferentes no mesmo instante. Ou as zonas saem de um processo com histórico completo, ou a regra limita a idade da zona ao que toda página enxerga. E entra no critério de pronto o teste de página curta contra longa.

**I6. O livro gratuito enxerga uma janela estreita, e "as maiores concentrações" serão as maiores dentro dela.**
- Fato (Tick): cerca de 2% para cada lado no spot e 0,25% nos futuros.
- Cenário: a parede relevante está a 3%. A tela marca como "maior zona" uma ordem mediana que por acaso está na borda da janela. Com "intensidade de 0 a 1" relativa ao que se vê, sempre haverá uma zona forte, mesmo com livro vazio.
- O critério da Bússola para o M6a ("bate com o livro da Binance no mesmo instante") confere a cópia, não o significado.
- Para seguir: intensidade em unidade absoluta (quantidade), não relativa à janela; a faixa desenhada termina onde o dado termina, visivelmente; e o livro dos futuros com 0,25% não serve para zona nenhuma, só para o topo.

**I7. Foto do livro por minuto não mede quanto tempo a parede ficou.** A Viga quer gravar fotos agregadas e também a duração de cada parede. Cenário: ordem falsa que vive segundos aparece e some entre duas fotos, ou aparece em uma e é contada como parede de um minuto. A duração só sai do fluxo de diferenças, acompanhado sem buraco. Se o coletor não fizer isso, não se promete "separar ordem que fica de ordem que some".

**I8. Gravar já, mas o que for gravado decide o que se pode testar depois.** Faixas com largura em % do preço andam com o preço: a mesma parede muda de faixa sem se mexer. Cenário: três semanas gravadas, o Pavio precisa de outra largura, e o histórico não serve. Gravar em faixas de preço absoluto, mais finas do que se pretende usar, e medir o tamanho por dia antes de prometer "poucos MB" (a própria Viga marca como estimativa).

**I9. Limite de taxa: o risco real é a ressincronização em laço, e o bloqueio é por IP.**
- Fato (Tick): a foto de 5000 níveis é cara, e o bloqueio vai de 2 minutos a 3 dias.
- Cenário: o Mac acorda, o fluxo do livro está dessincronizado, o coletor pede foto nova, perde de novo, pede outra. O IP é bloqueado. Caem juntos o gráfico do M1 e a medição da F4, que usam a mesma bolsa do mesmo IP. (A F4 já mostrou esse tipo de rajada, achado 33.3.)
- Para seguir: teto fixo de fotos por hora no coletor, espera crescente entre tentativas, e um orçamento único de pedidos para tudo que fala com a Binance nesta máquina.

**I10. Fórmula privada: a proposta da Viga, como está, repete o risco do M2b num lugar sem trava.**
- Ela propõe `collector/` versionado, a % "calculada no coletor", e a regra das zonas tratada como privada até o Cauan responder. As três coisas juntas significam código público importando regra privada, agora em Node, onde o plugin do Vite e o `check-dist` não alcançam.
- Cenário: alguém escreve a regra dentro de `collector/` "provisoriamente" e ela vai no commit.
- Para seguir: a pergunta ao Cauan (regra e coeficientes públicos ou privados) vai ao painel **antes** da primeira linha de código. Se privada: o coletor versionado só grava e serve; regra, coeficientes treinados, registro de previsões e tabela de calibração ficam fora do git; carga por caminho ignorado; testes versionados só com provedor falso; nenhum arquivo de saída do módulo real em pasta versionada. Verde no CI não diz nada sobre a %.
- A variante com VTX/SIGMA como variável (Pavio, v2) fica onde ele diz: `indicators/`. Concordo.

**I11. Escopo: o caminho proposto põe quatro peças novas na frente da primeira %.** Coletor em Node, servidor HTTP local, proxy no servidor de dev, extensão do contrato, registro de previsões, página de calibração, e talvez heatmap. A primeira % (zonas tiradas de candles) não precisa de nenhuma delas: precisa de candles em arquivo e de um estudo offline.
- Cenário: semanas montando a infraestrutura, e o estudo mostra que a % não ganha da base. Tudo construído para um número que não vai para a tela.
- Ordem que eu defendo: (1) gravador mínimo do livro, no molde do `gap.py`, só para não perder dias; (2) estudo offline das zonas de candle, com as definições travadas; (3) só se o estudo passar, tela e registro de previsões; (4) % do livro depois das semanas gravadas. Heatmap completo e liquidações: fora.

## DETALHE

**D1. "Zona de liquidez" tirada de candle é hipótese com nome de fato.** Ninguém vê os stops; o que se mede é "o preço voltou a um topo anterior". O rótulo da zona deve dizer o que ela é ("máxima de ontem", "topo não tocado"), não "liquidez".

**D2. Liquidações gravadas são amostra, não total.** Uma por segundo, a maior. Se forem desenhadas, não se soma volume nem se compara tamanho entre momentos calmos e violentos. E mostram onde já aconteceu, não onde vai acontecer; não entram como zona.

**D3. Spot e futuros são mercados diferentes.** O gráfico é spot; liquidação, open interest e funding são do perpétuo, com outro preço. Nível vindo de um não cai no mesmo número do outro. A Viga já pede que a origem apareça no rótulo; mantenho.

**D4. O registro de previsões tem que ser gravado por processo que fica ligado, em horário fixo.** O Pavio escreve "cada % mostrada". Cenário: só se grava quando a tela está aberta, e ele abre a tela nos momentos de movimento; o placar mede outra coisa. Regra de quando registrar (por exemplo, quando a zona nasce e a cada fechamento) escrita antes.

**D5. "Melhor em todos os anos" com dois ou três anos são dois ou três pontos.** Serve como trava contra um ano ruim, não como prova. Dizer assim no relatório.

**D6. Travar a definição antes de medir exige um carimbo.** Se a regra for privada, não pode ir para o git. Saída: commitar só o resumo criptográfico (hash) do arquivo de definições antes de abrir os dados. Prova a data sem mostrar o conteúdo.

**D7. Dois prazos na tela se o Cauan não responder (Bússola).** Dobra as comparações e as chances de um deles "ficar bom" por acaso. Se forem dois, os dois são travados antes e os dois aparecem sempre, não o melhor.

**D8. Termos da Binance seguem não lidos (Tick marca).** Para gravar e usar só nesta máquina, aceito como até aqui. Os dados gravados não saem dela.

**D9. Só Binance.** A liquidez de BTC está em várias bolsas. Vale como limite conhecido da leitura; não segura nada.

## Bom para seguir

- Separar o que tem histórico (candles) do que não tem (livro, liquidações), e deixar a % nascer só no primeiro grupo. Os quatro concordam e eu também.
- Começar a gravar já, só leitura e gasto zero.
- Modelo simples e congelado, que se explica em uma frase; medição andando no tempo; margem de erro por dia; omitir a % com poucos casos em vez de chutar.
- Registro de previsões que não se reescreve, e mudar definição zera o placar.
- Coletor parado vira buraco marcado, nunca interpolado.
- Dado pago, uso fora da máquina dele e ligação com ordem: fora, como a Bússola escreve.
- Nenhum prazo foi prometido. A Viga e a Bússola dizem que a espera por dados leva semanas e que não sabem quantas; é o certo.

## Fora de delegação (só o Cauan)

Qual liquidez ele lê e em que prazo (as duas perguntas da Bússola); se regra e coeficientes são públicos ou privados (I10); e, se o estudo mostrar que a % não ganha da base, o que ele quer ver na tela (B2).
