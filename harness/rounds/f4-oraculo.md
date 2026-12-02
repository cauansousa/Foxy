# F4 — preço da Binance x preço do oráculo (tarefa #33)

**Rodar o coletor** (a partir da raiz do repo; não para sozinho, feito para ficar dias):

    python3 harness/tools/oracle-gap/gap.py collect --quiet

**Ver o resumo** do que já foi gravado, a qualquer momento:

    python3 harness/tools/oracle-gap/gap.py summary

Tick, 02/dez/2026. Achado PARCIAL: 19 amostras em 9 minutos. Serve para provar que a medição funciona; não serve para concluir tamanho de risco.

## O que o coletor faz
- A cada 30 s grava uma linha com: último negócio BTCUSDT da Binance; preço, rodada e hora de atualização do oráculo BTC/USD; o mesmo para o feed USDT/USD; e a hora do último bloco de cada rede.
- Só leitura. Usa o RPC público da Arbitrum e o endpoint público da Binance. Sem chave, sem carteira, sem `contracts/.env`, sem biblioteca além do Python. Gasto zero.
- Grava em `harness/tools/oracle-gap/data/`, um CSV por dia UTC. A pasta está no `.gitignore`.
- Leitura que falha vira campo vazio e um aviso na coluna `errors`; o coletor não para. Se o processo morrer, basta rodar de novo: ele continua no mesmo arquivo. No launchd vale ligar o reinício automático.
- A idade do preço do oráculo é medida pelo relógio da própria rede, não pelo do Mac.

## Qual é o feed
FATO sobre a Foxy: o repositório não fixa o endereço do feed. Ele entra na hora do deploy pela variável `BTC_USD_FEED`, e ainda não existe deploy. O deploy previsto é na Arbitrum Sepolia (teste). Por isso meço dois feeds: o da Sepolia, que é o que o deploy de teste vai usar, e o da Arbitrum One, que é o que valeria em produção.

FATO sobre os feeds (diretório que a página oficial de endereços da Chainlink carrega, lido hoje; os dois endereços responderam no RPC público):

| Rede | Feed BTC/USD (proxy) | Desvio que dispara atualização | Atualização máxima sem desvio |
|---|---|---|---|
| Arbitrum One | `0x6ce185860a4963106506C203335A2910413708e9` | 0,05% | 1755 s segundo o diretório |
| Arbitrum Sepolia | `0x56a43EB56Da12C0dc1D972ACb089c06a5dEF8e69` | 0,3% | 120 s |

- Também leio o feed USDT/USD da Arbitrum One (`0x3f3f5dF88dC9F13eac63DF89EC16ef6e7E25DdE7`) para separar o efeito "USDT não é dólar".
- O feed de status do sequenciador da Arbitrum One é `0xFdB631F5EE196F0ed6FAa767959853A9F217697D`. O coletor não o lê. O diretório não lista um para a Sepolia.
- NÃO VERIFICADO: o valor de 1755 s da Arbitrum One. É o que o diretório traz; eu esperava um número redondo e não achei segunda fonte. Os dias de coleta vão mostrar o intervalo real.
- A Arbitrum One tem outras três entradas BTC/USD no diretório (variantes com outro propósito). Usei a principal, de 8 casas decimais.

## Achado parcial (9 minutos, 21:28 a 21:37 UTC)
Positivo = Binance acima do oráculo. 1 bps = 0,01%.

| | Arbitrum One | Arbitrum Sepolia |
|---|---|---|
| Diferença média, bruta | +62 USD (+10,5 bps) | +46 USD (+7,8 bps) |
| Maior diferença, bruta | +121 USD (+20,5 bps) | +116 USD (+19,6 bps) |
| Diferença média, Binance convertida para dólar | -14 USD (-2,3 bps) | -30 USD (-5,0 bps) |
| Maior diferença, Binance convertida para dólar | -84 USD (-14,1 bps) | -100 USD (-16,8 bps) |
| Tempo entre atualizações do oráculo | 30 a 210 s, mediana 60 s | 120 s em todas |
| Idade do preço do oráculo na hora da amostra | mediana 47 s, maior 197 s | mediana 39 s, maior 119 s |

- **Nesta amostra, a maior parte da diferença bruta é o USDT.** O feed USDT/USD marcou 0,99873 o tempo todo: o USDT valia cerca de 13 bps menos que o dólar. Um preço em USDT sai mais alto que o mesmo preço em dólar. Nestes minutos foi uma diferença constante; o desconto do USDT muda com o tempo.
- **A hipótese principal para o que sobra é o atraso do oráculo.** Tirando o USDT, a diferença chegou a 14 a 17 bps em 9 minutos de mercado calmo, com o oráculo até 3 minutos atrás. Outras causas possíveis, que esta amostra não separa: a Binance é uma bolsa só e o oráculo agrega várias, e o próprio feed USDT/USD também tem atraso.
- **Na Sepolia o oráculo só andou de 2 em 2 minutos** nesta amostra. É onde o deploy de teste vai rodar, então no teste o degrau será mais visível que em produção.
- Nenhuma leitura falhou nas 19 amostras.

## O que esta amostra NÃO diz
- Não houve movimento forte. O número que interessa para o M5 é a diferença nos minutos de queda ou alta rápida, e isso só aparece com dias de coleta.
- 19 amostras não sustentam percentil nem "pior caso".
- Amostra a cada 30 s não enxerga o que acontece entre duas leituras; o resumo conta quantas rodadas do oráculo foram puladas (zero até agora).
- O coletor lê o último negócio da Binance, não o candle. A máxima e a mínima de um candle podem ficar mais longe do oráculo do que qualquer amostra.

## Para o M5, depois de alguns dias
Rodar `summary` e olhar: maior desvio já convertido para dólar, o maior tempo entre atualizações na Sepolia e na One, e quantas leituras falharam (o RPC público pode limitar). Com isso dá para dizer que distância mínima entre preço do gráfico e preço de liquidação a tela precisa avisar. Até lá, minha posição da rodada 2 continua: M5 bloqueado.
