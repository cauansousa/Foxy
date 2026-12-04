# Rodada 5 (#79): definições do relatório de precisão — aviso (sem regra do indicador)

Pavio, 04/12/2026. As definições completas e o código da medição são privados (`indicators/precisao/`, D36). Hash em `harness/rounds/r5/precisao.sha256`.

- **Nenhum número foi rodado.** O script recusa rodar enquanto o arquivo de hash não estiver commitado e no remoto, recusa candle fora do período declarado e recusa rodar duas vezes a mesma versão.
- A lista de linhas é fechada e numerada: 4 blocos de ativo e tempo gráfico, K = 96 linhas. Todas saem no relatório, na ordem da lista.
- Sinais pelo código da tela no BTCUSDT; em WIN e WDO, que a tela não roda, pelo porte direto do indicador com a mesma seleção de marcas.
- Entrada na abertura do candle seguinte; saída do indicador onde ele a define, e uma regra principal e uma secundária nos demais; uma posição por linha; bases A, B e C; intervalo por dias inteiros; correção pelo número de linhas; amostra mínima; com e sem custo no BTCUSDT, "custos não entraram" em WIN e WDO; período de jan/2022 a mai/2026 no BTCUSDT; trecho reservado e dezembro fora.
- Teste do encanamento só com dado inventado.
- Já se sabe, antes de rodar: com 10 pregões, as linhas de níveis de WIN e WDO vão sair como "amostra insuficiente".

Para a Lupa conferir contra o critério: `indicators/precisao/definicoes.md` (tabela item a item) e `indicators/precisao/definicoes.ts`.
