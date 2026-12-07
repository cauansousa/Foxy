# M8.2 (#85): crítica da Lupa ao plano de risco/retorno, antes de qualquer medição

Lupa, 07/dez/2026. Crítica de plano: não rodei nem medi nada. Sem fórmula, sem parâmetro, sem valor do Profit, sem número de resultado. Só este arquivo foi escrito.

## Veredito: **o plano pode virar tarefa, com as respostas abaixo como critério. Não recomendo abrir o trecho reservado, então não há decisão a pedir ao Cauan.** Um ponto bloqueia até ser escrito nas definições (B1).

## Antes de tudo: o que esperar (IMPORTANTE, dizer ao Cauan antes de gastar esforço)
- **Fato:** no relatório de precisão, nos 53 meses medidos, nenhuma linha de sinal do bitcoin se separou do zero antes do custo, com saída simétrica.
- **Consequência (raciocínio, não medição):** regra de stop e alvo muda o formato do resultado (quantas vezes ganha, quanto ganha, quanto perde, tamanho das sequências ruins). Não cria ganho médio que a entrada não tem.
- **Cenário:** o time passa dias escolhendo regra, o resultado sai "nenhuma ganhou", e ele entende que faltou tentar mais regras. O resultado mais provável é esse, e ele tem de saber disso agora, em uma frase.
- **O que o M8.2 entrega de útil mesmo sem vitória:** para cada regra, quanto se arrisca, com que frequência se perde e qual a pior sequência. Isso é descrição de risco, e é legítimo. Só não é "estratégia que ganha".

## 1. Qual dado novo: nem o reservado, nem só ao vivo. Há um terceiro.
- **Fato (Tick, e conferi os nomes dos arquivos em disco):** o 5 min do BTCUSDT de ago/2017 a dez/2021 existe na Binance e **nunca foi baixado**. Ninguém do time viu sinal nem resultado nesse período.
- **Proposta:**
  - **Escolha:** jan/2022 a mai/2026 (já visto; serve para escolher, não para provar).
  - **Confirmação:** o período anterior a 2022, baixado **só depois** de a escolha estar travada com hash no remoto.
  - **Antes de qualquer coisa na tela:** contagem ao vivo de dez/2026 em diante.
  - **Trecho reservado (jun a nov/2026): fica fechado.**
- **Por que não abrir o reservado:** a expectativa honesta é "não ganha". Gastar a única prova que só abre uma vez para confirmar um provável não é o pior uso possível dela.
- **Limites do período antigo, ditos no relatório:**
  - é mais velho que o período de escolha; mercado, liquidez e custo eram outros. Passar lá não garante hoje; por isso a contagem ao vivo continua obrigatória;
  - o 60 min de 2020 e 2021 já foi usado para os limiares do leitor (estado da curva, não resultado de sinal). Contaminação pequena, mas declarada; o resultado sai também separado em "antes de 2020" e "2020 a 2021";
  - **ele também só abre uma vez.** Aberto, vira dado visto.
- **Detalhe:** baixar pelo arquivo público de histórico, não pela API em rajada. O Tick decide o caminho dentro do orçamento. Termos da Binance seguem não lidos.

## 2. Escolher e confirmar sem usar o mesmo dado
1. Hash das definições no remoto (candidatas, base, custo, regra de escolha, lista de linhas, código).
2. **Uma rodada só** no período de escolha.
3. A regra que segue é decidida **por conta escrita antes**, não por leitura: a de maior limite inferior do intervalo da expectativa com custo, na pergunta principal (item 4). Empate: a de menos parâmetros.
4. Arquivo de escolha com hash no remoto. **Só então** o período antigo é baixado. O script recusa carregar antes disso.
5. **Uma rodada só** na confirmação, com a regra escolhida e mais nenhuma.
6. Não passou: o resultado é "não passou". A segunda colocada **não** vai para o mesmo período. Regra nova depois disso só tem dado ao vivo.

## 3. Quantas candidatas
- **No máximo 4**, como o plano diz, contando variações: mudar um número é outra candidata.
- **B1 BLOQUEIA até estar escrito:** cada candidata fechada por inteiro antes do hash, sem "a definir". Cenário: "stop em múltiplo da amplitude" com o múltiplo escolhido depois de ver a rodada são dez candidatas com nome de uma.
- **Todas as linhas de sinal do bitcoin entram**, as mesmas do relatório de precisão. Proibido tirar as que foram mal lá: o time já viu esse resultado, e tirar é escolher olhando.
- Stop e alvo só com o que existe no instante do sinal (nível já traçado, candle fechado). Nível que se move depois não desloca stop já posto, a menos que a regra diga isso antes.

## 4. Base e critério de vitória
- **Base:** os mesmos instantes dos sinais, a mesma regra de stop e alvo espelhada, com a direção **tirada na moeda** (média exata de comprado e vendido naquele instante). Não usa sorteio de instante: foi isso que estragou a base A do relatório.
- **Filtro de risco/retorno mínimo:** faz parte da candidata. A base usa os instantes **depois** do filtro. O relatório diz quantos sinais o filtro tirou.
- **A medida é a expectativa com custo, nunca a taxa de acerto. IMPORTANTE.** Cenário: alvo curto e stop longo dá taxa de acerto alta por construção, com qualquer entrada. Ele lê "acerta quase sempre" numa regra que perde. Toda taxa de acerto sai ao lado da taxa que empata.
- **Não comparar candidatas só em R. IMPORTANTE.** Cenário: stop muito largo deixa o custo pequeno em R e a expectativa perto de zero; vira "a melhor" por perder menos. Cada linha sai também em % do preço por operação.
- **Vitória na confirmação exige as três coisas:**
  1. expectativa com custo **maior que zero**, com o intervalo corrigido pelo número de comparações;
  2. **maior que a base**, com o mesmo intervalo;
  3. mesmo sinal de resultado nas duas metades do período.
  "Perde menos que a moeda" não é vitória; é frase própria.
- **Pergunta principal, uma só, escrita antes:** todos os sinais juntos, um caso por movimento (o primeiro sinal), por tempo gráfico. As linhas separadas saem ao lado, corrigidas pelo número delas, sem destaque.
- Amostra, intervalo por dias inteiros, casos difíceis contra o sinal, uma posição por vez e custo: valem as seções 2 a 7 de `criterio-lupa.md`. **A taxa do custo precisa ser reconferida pelo Tick antes do hash**, e para o período antigo vale a taxa de hoje (declarado: mede a regra de hoje, não o que se pagava lá).
- **Vitória na confirmação dá direito a começar a contagem ao vivo, não a entrar na tela.** Ao vivo: mesma régua de amostra da sombra, sem prazo prometido.

## 5. Os outros pontos do plano
- **"Próxima liquidez" como alvo:** fora da primeira versão. Só existe desde 02/dez e o gravador tem buracos quando o Mac dorme. Pode ser definida agora e contada ao vivo, sem número até a amostra mínima. **ok**
- **Saída parcial:** fora. **ok**
- **WIN e WDO: fora, e um alerta IMPORTANTE.** Histórico intradiário de B3 "grátis na internet" costuma ser redistribuição sem licença. Cenário: o time mede em arquivo de origem duvidosa e o dado derivado acaba em relatório. Antes de usar qualquer fonte da #83, o Tick traz a licença por escrito; sem ela, não se usa. E mesmo com fonte boa: nenhum valor em arquivo versionável.
- **Sombra:** são perguntas diferentes e podem contar ao vivo em paralelo. **Mas stop e alvo desenhados no gráfico ao lado do sinal são "entre aqui, saia ali".** É o "sugiro" por outra porta. Se um dia ganhar, mostrar é decisão só do Cauan, no painel, com o resultado na frente.
- **Fidelidade:** no bitcoin mede-se o nosso porte, com a virada do dia inferida e um ponto de paridade sem fechar. Os níveis usados como stop herdam isso. Dito na primeira página.

## 6. O que eu vou conferir depois
Hash antes de cada rodada; período antigo ausente do disco até o hash da escolha; uma rodada por etapa; candidatas sem número em aberto; base nos mesmos instantes; frase de destaque com expectativa com custo; nenhuma taxa de acerto sozinha; uma amostra de operações refeita à mão.

## Está bom para seguir
Regra em `indicators/` e só hash no git; nada na tela antes de ganhar; "se nenhuma ganhar, ele lê isso"; nenhum prazo prometido; ajuste do indicador fora.

---

## Conferência das definições do Pavio (#86), antes do hash (07/dez/2026)

**Veredito: ainda não. Duas mudanças antes do hash (E1 e E2) e uma pequena (E3). As oito escolhas dele eu aceito.**

**Conferido (fato):**
- Li as definições e o código inteiros. O teste em dado inventado passa (15).
- Nenhum resultado existe, a pasta do período antigo não existe, e não há arquivo de hash do M8.2 ainda.
- O script recusa: rodar sem o hash no remoto, rodar a mesma etapa duas vezes, candle fora do período, escolha com a pasta do período antigo presente, confirmação sem o hash da escolha no remoto. A segunda colocada não tem caminho no código.
- A escolha é feita por conta e gravada em arquivo, sem leitura de ninguém.
- As 24 linhas entram todas, na ordem do relatório de precisão. As quatro candidatas estão fechadas, sem número em aberto (B1 atendido).
- Base: mesmos instantes, depois dos filtros, operação espelhada com as mesmas distâncias. Conferi a conta: a diferença contra a base é metade da diferença entre sinal e espelho, na mesma unidade.
- Stop e alvo usam só o candle do sinal e anteriores. Uma posição por vez.

**As três perguntas dele:**
1. **Unidade que decide é % do preço, não R: ok.** O efeito colateral que ele mesmo aponta (entre regras sem vantagem, ganha a de menor variação) é real e não tem conserto: escolher entre regras sem vantagem é arbitrário em qualquer unidade.
2. **Escolhe-se um par candidata × tempo gráfico, 8 pares: ok.** A confirmação fica com uma comparação só.
3. **Guarda de stop mínimo, valendo também para a base: ok.** É a única peça que nasceu de resultado já visto, e ele declarou. Consequência a dizer no relatório: no 5 min ela vai tirar boa parte dos sinais de mercado calmo; a contagem do que saiu já está prevista.

As outras cinco (espelho geométrico, limite no fim do dia do indicador, metades, ordem de desempate, stop da candidata A no rompimento): aceito.

**O que muda antes do hash:**
- **E1 (segura; a falha é do meu critério): falta uma porta antes da confirmação.** Hoje o melhor dos 8 pares vai para o período antigo mesmo que, na escolha, a expectativa com custo dele seja negativa. Cenário: os oito saem negativos depois do custo, que é o resultado mais provável; o "menos ruim" é escolhido, a confirmação falha como era certo, e o único período nunca visto fica gasto sem ter respondido nada. **Regra:** só há confirmação se o par escolhido tiver, na escolha, expectativa com custo em % do preço acima de zero. Se não tiver, o resultado é "nenhuma ganhou na escolha", não se baixa o período antigo, e ele continua fechado para outra ideia.
- **E2 (segura, pequena): buraco no meio do dia.** O limite de tempo para no último candle antes de um buraco, e a posição sai ali "por tempo". Isso usa o futuro: ninguém sabe que a série vai ter buraco. Pelo critério, buraco antes da saída descarta o caso. O trecho veio copiado do relatório de precisão, onde eu li e não vi; lá o período tinha um buraco só. No período antigo deve haver mais (suposição: a bolsa parava por horas naquela época). **Pedido:** o limite vai até o fim do dia do indicador, e a simulação descarta o caso se encontrar buraco.
- **E3 (pequena, mas é código travado):** a confirmação confere que o arquivo de hash da escolha bate, mas não que ele lista o arquivo de escolha. Exigir a linha pelo nome.

**Detalhes (não seguram):**
- O texto fala em quatro arquivos do relatório de precisão e lista três. Acertar a contagem.
- Declarar nos limites: a virada do dia do indicador no período antigo. Entre 2017 e 2019 o Brasil tinha horário de verão; não conferi como o código trata. Qualquer que seja, mede a regra de hoje.
- As 24 linhas sozinhas, com correção por 192, têm intervalo grosso pela reamostragem. São secundárias; basta dizer.

**Testemunha (hashes do que eu li; mudam com E1 a E3):** definições `47d055bd…`, biblioteca `5f74d0a6…`, medição `300ea538…`.

### Reconferência das definições do M8.2 (#86), 07/dez: **ok, pode gravar o hash**
- **E1 atendido:** a escolha grava se o par vai ou não à confirmação (expectativa com custo, em % do preço, acima de zero na escolha). Sem isso o script da confirmação recusa, e a escolha avisa que o período antigo não é baixado.
- **E2 atendido:** o limite vai até o fim do dia do indicador; buraco no caminho descarta o caso; saída por tempo só vale se o dia terminou de fato na série.
- **E3 atendido:** a confirmação exige a linha do arquivo de escolha, pelo nome, no arquivo de hash da escolha.
- 17 testes em dado inventado passam. Nenhum resultado e nenhuma pasta do período antigo existem.
- **Testemunha do que eu aprovei:** definições `fb8b1d6d…`, biblioteca `8bc59bfd…`, medição `aa105161…`.
- Ordem que eu vou conferir depois: hash no remoto, uma rodada de escolha, hash da escolha no remoto (se houver), só então o download do período antigo.
