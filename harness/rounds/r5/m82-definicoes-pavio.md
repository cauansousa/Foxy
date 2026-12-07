# M8.2 (#86): estratégia de risco/retorno — resumo das definições (sem fórmula, sem parâmetro e sem número, D36)

Pavio, 07/12/2026. Definições completas, código e teste ficam fora do git (`indicators/m82/`). Hash em `harness/rounds/r5/m82-definicoes.sha256`. Critério e conferência da Lupa: `harness/rounds/r5/m82-critica-lupa.md`.

## Estado
- Definições fechadas, código escrito, teste só com dado inventado. **Nenhum número foi rodado.**
- O período de confirmação nunca foi baixado.

## O que se mede
- Poucas regras candidatas de stop e alvo, cada uma escrita por inteiro antes, mais um controle. Stop e alvo são calculados no fechamento do candle do sinal e não se movem depois. Cada candidata tem um mínimo de risco/retorno para entrar.
- Todas as linhas de sinal do bitcoin do relatório de precisão entram, nos dois tempos gráficos. Nenhuma foi tirada.
- Base: nos mesmos instantes, a mesma operação espelhada (a direção tirada na moeda), com os mesmos custos.
- Medida: resultado médio com custo por operação, em R e em % do preço. A taxa de acerto nunca sai sozinha.

## Como se escolhe e como se confirma
1. Uma rodada no período já visto (jan/2022 a mai/2026), só para escolher, por uma conta escrita antes.
2. A escolhida só vai à confirmação se, na escolha, o resultado médio com custo ficar acima de zero. Se não ficar, o resultado é "nenhuma ganhou na escolha" e o período antigo continua fechado.
3. Confirmação: uma rodada, só com a escolhida, no período anterior a 2022, que só é baixado depois de a escolha estar com hash no remoto.
4. Vitória na confirmação exige resultado com custo acima de zero, acima da base e positivo nas duas metades do período. Ela só dá direito a começar a contagem ao vivo; nada entra na tela por causa dela.

## O que esperar
No relatório de precisão nenhum sinal se separou do zero antes do custo. Regra de stop e alvo muda o formato do resultado, não cria ganho que a entrada não tem. O resultado mais provável é "nenhuma ganhou". O que sai de útil mesmo assim: para cada regra, quanto se arrisca, com que frequência se perde, a pior sequência e quantos sinais sobram depois do mínimo de risco/retorno.

## Fora
Alvo por liquidez, saída parcial, WIN e WDO, o trecho reservado (jun a nov/2026) e qualquer coisa na tela.

## Limites
No bitcoin mede o nosso porte sobre o preço da Binance, com a virada do dia inferida. O período antigo é mais velho que o de hoje e também só abre uma vez. A base espelhada responde se a direção do sinal vale algo com esta saída, não se o instante vale.

## Resultado da etapa de escolha (07/12/2026) — sem números (D36)
- Rodada única, depois do hash no remoto (0e9bc2d), sem ajuste.
- **Nenhuma regra ganhou na escolha.** Com custo, todas ficaram negativas; antes do custo, todas ficaram no zero; a direção dos sinais não se separou da moeda.
- Pela porta escrita antes, **não há confirmação e o período anterior a 2022 não foi baixado.** Ele continua fechado.
- Relatório completo, privado: `indicators/m82/relatorio-m82.md`. Aguarda a revisão da Lupa antes de ir ao Cauan, por caminho privado.
