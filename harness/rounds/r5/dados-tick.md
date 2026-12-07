# Rodada 5: cobertura dos dados (Tick, 04/dez/2026, 14:45 UTC)

FATO = contei nos arquivos locais ou no `summary` de cada gravador. SUPOSIÇÃO = não conferi. Nenhum preço do Profit aqui.

## 1. BTCUSDT (Binance spot), candles em disco
| Onde | Tempo | Período (UTC) | Candles | Buracos |
|---|---|---|---|---|
| `indicators/liq/data/dev/` | 5 min | 01/jan/2022 a 31/mai/2026 | 464.240 de 464.256 | FATO: 1 buraco, 16 candles, em 24/mar/2023 de 12:40 a 13:55 |
| `indicators/reader/data/` | 60 min | 01/jan/2020 a 31/dez/2021 | 17.514 de 17.544 | FATO: 14 buracos, 30 candles (de 1 a 5 horas cada, em 2020 e 2021) |
- FATO: nenhum candle duplicado nos dois conjuntos.
- FATO: jun a nov/2026 (trecho final reservado do M6.3) não está em disco.
- FATO: não há 60 min de 2022 em diante nem 5 min antes de 2022 em disco; o 60 min pode ser montado do 5 min.
- FATO: os 15 buracos são da própria Binance. Pedi cada intervalo à API e nenhum devolveu candle; não é falha de download.
- FATO: na Binance o primeiro candle de BTCUSDT é de 17/ago/2017, em 5 min, 60 min e diário. O que há antes de 2020 (60 min) e de 2022 (5 min) existe na fonte e não foi baixado.
- Também em disco, futuros perpétuos (outro mercado): 5 min, funding e métricas diárias de jan/2022 a mai/2026 (53 meses, 1.612 dias). FATO: o 5 min dos futuros está completo (464.256 candles, nenhum buraco) e as métricas têm os 1.612 dias. Não abri o conteúdo das métricas nem do funding.

## 2. Export D9 do Profit (`d9/`, fora do git)
| Arquivo | Tempo | Período | Candles |
|---|---|---|---|
| WINFUT | 5 min | 17/nov a 01/dez/2026, 09:00 a 18:20 | 1.130 |
| WDOFUT | 10 min | 17/nov a 01/dez/2026, 09:00 a 18:20 | 570 |
| BTCFUT | 60 min | 17/nov a 01/dez/2026 | 249 |
| diário | 1 dia | mesmos pregões | 30 linhas (10 por ativo) |
- FATO: são 10 pregões por ativo, um único tempo gráfico por ativo. É amostra pequena para medir precisão.
- FATO: o export não tem WIN nem WDO em 60 min, nem BTCFUT em 5 min.
- FATO: WIN e WDO não têm buraco dentro dos pregões: 113 e 57 candles em cada um dos 10 dias, de 09:00 a 18:20.
- FATO: os 10 pregões são dias úteis de 17/nov a 01/dez; 20/nov não está (SUPOSIÇÃO: feriado, bolsa fechada).
- FATO: o BTCFUT não tem sábado nem domingo no export, e cada dia tem 3 saltos fora do passo de 60 min (27/nov tem 4 e um candle a menos). O bitcoin da Binance negocia sem parar; os dois não são comparáveis candle a candle.
- Não existe outra fonte de WIN/WDO: B3 ao vivo ou histórico maior depende de novo export do Cauan (D15/D16).

## 3. Gravadores (todos no launchd, BTCUSDT)
| Gravador | O que grava | Desde | Buracos |
|---|---|---|---|
| Livro (spot) | quantidade por faixa de 10 USDT, janela de 10 s | 02/dez 22:49 UTC | FATO: 02/dez 1 (1 min); 03/dez 3, somando 206 min, o maior de 3 h 25 a partir de 18:29; 04/dez nenhum. 38 conferências, nenhum nível divergente |
| Perfil de volume (spot) | volume por faixa de 10 USDT, por dia | dias 27/nov a 04/dez | FATO: 7 dias fechados exatos (arquivo de negócios); hoje aproximado. Sem buraco |
| Registro do leitor | o que o leitor diria por candle fechado | 03/dez (1 linha de buraco); frases desde 04/dez 13:35 UTC | FATO: 17 linhas no total. Não é o que o Cauan viu |
| Sombra | nada | não começou | FATO: chave desligada, pasta de registro não existe. Zero episódios |
| Derivativos (futuros) | contratos em aberto, funding, proporções, liquidações (amostra) | 04/dez 13:32 UTC | FATO: fluxo com 2 buracos de segundos; ficou parado de 13:51 até o launchd ligar (maior intervalo de contratos em aberto: 112 s). Séries de 5 min sem falha, 41 h repreenchidas |
| Binance x oráculo | preço Binance e feed Chainlink a cada 30 s | 02/dez 21:28 UTC | FATO: 4.943 amostras, 404 com alguma leitura falha, 2 buracos (5 min ao todo). O feed não é o da Foxy |

## 4. O que isso limita no relatório
- Livro, derivativos e leitor têm menos de dois dias: não sustentam nenhum número de precisão. Servem só para dizer "gravando desde".
- O livro de 03/dez tem 3 h 25 sem dado justamente no dia de maior volume da semana.
- WIN e WDO: 10 pregões, um tempo gráfico cada. Qualquer taxa de acerto sai com intervalo de confiança largo.
- BTCUSDT é o único ativo com histórico longo, e é uma bolsa só.
- Linhas das séries de derivativos gravadas antes de 13:51 UTC de hoje não têm hora de chegada.
