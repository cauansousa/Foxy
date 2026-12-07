# Rodada 5: relatório de precisão do indicador (pedido do Cauan, 04/dez)

Coordenação: Bússola. Lupa define o critério antes e revisa; Pavio mede; Tick responde pelos dados.
Nada é ajustado: os sinais são medidos como estão hoje. Sem fórmula, coeficiente ou número do Profit neste arquivo nem em nada que vá para o git.

## Ordem (não pular)
1. Lupa escreve o critério em `harness/rounds/r5/criterio-lupa.md`.
2. Tick escreve a cobertura dos dados em `harness/rounds/r5/dados-tick.md` (em paralelo com 1).
3. Pavio escreve as definições (o que é cada sinal, regra de saída, bases, intervalo de confiança) em arquivo, gera o hash e commita o hash ANTES de rodar qualquer número. Lupa confere que as definições seguem o critério.
4. Pavio roda e escreve o relatório completo em `indicators/` (privado).
5. Lupa revisa o relatório. Só depois o Claude Code publica a versão privada para o Cauan.

## Conteúdo do relatório
1. **Fidelidade:** o nosso VTX/SIGMA reproduz o Profit? (M2a, D54: WIN e WDO iguais; bitcoin compatível, virada do dia inferida; risco 53.3 aberto.) Dizer o que foi conferido, contra o quê, e o que não foi.
2. **Precisão dos sinais como estão hoje:** cada sinal de entrada e de confirmação do SIGMA, e cada toque e rompimento de nível do VTX. Para cada um: taxa de acerto, ganho médio x perda média em R, expectativa por sinal, maior sequência de perdas. Por ativo (BTCUSDT da Binance; WIN e WDO com o export D9 local) e por tempo gráfico. Sempre ao lado de uma base ingênua (entrada aleatória; mesma direção do candle anterior) e com intervalo de confiança. Regra de saída (stop e alvo) escrita e com hash antes de rodar; se o indicador já define stop e alvo, usar os dele.
3. **% direcional:** v0 e v1 não ganharam da base. Dito claro, sem enfeite.
4. **Leitor e sombra:** o que está gravando, desde quando, quantos episódios; placar vazio até a amostra mínima da régua (#69).
5. **Limites:** uma bolsa só, dias cobertos por ativo, buracos, o que o export D9 não cobre.

## Pontos que a Bússola pede para o critério resolver antes
- O trecho final reservado do M6.3 (jun a nov/2026) só abre uma vez, por decisão do Cauan. A medição do item 2 no BTCUSDT pode usar esse trecho? Se a Lupa disser que não sem perguntar, vira decisão no painel.
- Amostra pequena no WIN/WDO (o export D9 é curto): N mínimo abaixo do qual a linha sai como "amostra insuficiente" em vez de número.
- Muitos sinais x ativos x tempos gráficos = muitas comparações; como evitar que um acerto por sorte vire manchete.
- Custos (taxa e diferença entre compra e venda): entram ou o relatório diz que não entraram.
- Sinais sobrepostos (mesmo movimento contado várias vezes): como contar casos independentes.
- Texto para o Cauan: frase simples por linha ("em 100 sinais, X deram ganho; a entrada ao acaso deu Y"), R explicado uma vez.
