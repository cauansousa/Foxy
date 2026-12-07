# Rodada 6, #89: contratos em aberto em três bolsas e até onde dá para repreencher (Tick)

Conferido em 07/dez/2026, 14:40 UTC. FATO = conferi hoje; SUPOSIÇÃO = não conferi.

## Resposta: quais janelas existem no primeiro dia

| Bolsa | 24 h | 3 dias | 7 dias | 30 dias |
|---|---|---|---|---|
| Binance | sim, 5 min | sim, 5 min | sim, 5 min | sim, 5 min (é o limite exato da fonte) |
| Bybit | sim, 5 min | sim, 5 min | sim, 5 min | sim, 5 min (a fonte vai a anos) |
| OKX | sim, 5 min | sim, 5 min | **só com pontos de 1 hora** depois do 4º dia | **só com pontos de 1 hora** |

- FATO: a fatia A (só Binance) nasce com 30 dias em 5 min. Não nasce com mais que isso: a Binance recusa pedido mais antigo. Para trás de 30 dias só existe o histórico já em disco (até mai/2026), com um vão de jun a início de nov/2026.
- FATO: a fatia B (agregado) nasce com 3 dias em 5 min nas três. Para 7 e 30 dias, a OKX entra com 1 hora, mais grossa que a coluna de 30 min da referência em 7 dias e mais fina que a de 2 h em 30 dias.
- FATO: a partir de hoje a OKX acumula 5 min sozinha; em 7 dias de gravação a janela de 7 dias fica inteira em 5 min, se a máquina não parar por mais de 4 dias seguidos.

## O que foi construído
- `harness/tools/derivatives/series.py` (processo separado, só leitura, sem chave) e `test_series.py` (9 testes; os 18 da pasta passam). Detalhes no README da pasta.
- Grava, por bolsa, contratos em aberto em BTC e o candle de 5 min dos FUTUROS (máxima, mínima, fechamento), com hora de chegada. O Pavio pediu o candle porque a marcação de 1 min perde pavio.
- FATO: rodei uma vez à mão: 30 dias repreenchidos em 2 min 09 s, nenhum ponto faltando no meio em nenhuma série, zero falha. Em disco agora: Binance e Bybit 07/nov a 07/dez; OKX 5 min de 03/dez a 07/dez e 1 hora de 07/nov a 07/dez. 2,1 MB.
- **Pronto para o launchd:** `python3 harness/tools/derivatives/series.py record --quiet`. Não deixei rodando; à mão ele não sobrevive a reinício.
- Saída para a tela e para o Pavio: `series.py list <bolsa> --days N`, uma linha por intervalo fechado. Contratos em aberto = foto do fechamento do intervalo.

## Pedidos
- FATO: cada bolsa tem o seu controle (um pedido por segundo no máximo, pausa crescente guardada em disco). O orçamento da Binance não mudou: mesmo teto de 600 de peso por minuto; o repreenchimento inteiro gastou cerca de 45.
- SUPOSIÇÃO: os limites oficiais de Bybit e OKX não foram reconferidos na documentação. O uso em regime é de 2 pedidos por bolsa a cada 5 min.

## Problema que encontrei: a máquina está dormindo
- FATO: de 05 a 07/dez o Mac dormiu centenas de vezes (144, 308 e 93 entradas em repouso no registro de energia; parte por tampa fechada, na bateria). O `caffeinate` não segura repouso por tampa fechada.
- FATO: o gravador ao vivo dos derivativos cobriu 72% dos minutos em 05/dez, 12% em 06/dez e 15% em 07/dez. O gravador do livro tem os mesmos buracos.
- Consequência 1: as **liquidações reais**, que são o desfecho da conferência, têm buracos grandes e não se repreenchem. O que não foi gravado está perdido.
- Consequência 2: as séries de 5 min deste arquivo não sofrem com isso (se curam), dentro do que cada bolsa guarda. A OKX em 5 min é a frágil: mais de 4 dias parado vira buraco definitivo em 5 min.
- Isto corrige o que escrevi em `harness/rounds/r5/dados-tick.md` sobre os gravadores: a cobertura lá vale até 04/dez.
- Só o Cauan resolve (manter na tomada com a tampa aberta, ou desligar o repouso). Registrei como decisão no painel.

## Avisos para a Lupa e o Pavio
- As séries em `data/series/` contêm preço dos futuros de nov/2026, que cai dentro do trecho final reservado do M6.3. Baixei porque o pedido da rodada manda repreencher para desenhar; **não pode servir para escolher parâmetro**.
- Hora de chegada de linha repreenchida é a hora em que baixei. Só 2 ou 3 pontos por série chegaram ao vivo até agora. A conferência deve usar só linhas com chegada próxima do fechamento.
- Preço: cada bolsa tem o seu preço de futuros, e nenhum é o preço do gráfico (spot). Na mesma janela de 5 min as máximas das três diferem em alguns dólares.
- Liquidações reais de Bybit e OKX: não gravo e não foi pedido. Dá para avaliar depois.
- Não testado: recusa real de qualquer bolsa; virada de vários dias rodando; se o rótulo do ponto de Bybit e OKX é o instante da foto.
