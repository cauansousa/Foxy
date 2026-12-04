# Perfil de volume BTCUSDT spot (M6.2b, dados)

Rodar (da raiz do repo; não para sozinho, feito para o launchd com reinício automático):

    python3 harness/tools/volume-profile/vprofile.py run --quiet

Ver o cache:

    python3 harness/tools/volume-profile/vprofile.py summary

Só leitura, sem chave, sem dependência fora do Python. Dado puro: BTC negociado por faixa de 10 USDT de preço absoluto (as mesmas faixas do livro), por dia UTC. Sem ponto de controle, sem área de valor, sem lado.
Cache em `harness/tools/volume-profile/data/` (fora do git), um JSON pequeno por dia.

## Como o gráfico recebe
O servidor local do livro (`harness/tools/orderbook/book.py serve`, 127.0.0.1:8766) lê este cache e responde em `GET /volume`:

    { "band": 10, "unit": "BTC", "source": "binance-spot", "tz": "UTC",
      "t": <ms do último segundo incluído>, "stale": <último dado com mais de 10 min>,
      "day":  { "from", "to", "total", "bands": [[faixa, q], ...] },
      "week": { "from", "to", "days": [7 dias], "missing": [...], "approx": [...], "total", "bands": [...] } }

- `day` = hoje, desde 00:00 UTC. `week` = 7 dias UTC corridos **incluindo hoje** (não é a "semana anterior" do painel de níveis).
- `missing` = dias ainda sem dado completo. `approx` = dias que ainda vêm da regra aproximada (ver abaixo); normalmente só hoje.

## De onde vem o volume
1. **Dia fechado: negócios, exato.** Arquivo diário público de negócios agregados (data.binance.vision), baixado uma vez, conferido pelo SHA-256 publicado. Não passa pela API e não gasta orçamento. Cerca de 20 a 40 MB por dia baixados; só o resultado fica em disco.
2. **Hoje (e dia fechado cujo arquivo ainda não saiu): candles de 1 segundo pela API, aproximado.** Quando o arquivo do dia sai, o aproximado é trocado pelo exato.

## Regra de repartição do candle de 1 s
Candle com mínima L, máxima H e volume V:
- L e H na mesma faixa: V inteiro nela.
- senão: V espalhado por igual ao longo do preço entre L e H; cada faixa recebe `V × (trecho da faixa dentro de [L, H]) / (H − L)`.

## Conferência contra os negócios (`vprofile.py verify --day ...`)

| Dia | Candles de 1 s que cruzam faixas | Volume neles | Volume fora do lugar pela regra | Se fosse tudo no fechamento |
|---|---|---|---|---|
| 21/nov/2026 (agitado, amplitude de 10,6%) | 28,6% | 77,6% | 8,4% | 14,1% |
| 01/dez/2026 (calmo) | 17,2% | 64,6% | 6,3% | 9,9% |

A regra não cria pico onde o preço só passou, mas **achata pico real**. Em 21/nov as três faixas de preço redondo mais negociadas saíram com 52% a 72% do volume real. Em 01/dez uma faixa com 569 BTC reais saiu com 64. Por isso os dias fechados usam os negócios; a regra fica só para o trecho ainda sem arquivo, e o JSON diz quais dias são aproximados.

## Orçamento de pedidos à Binance (limite oficial: 6000 de peso por minuto por IP)
- Só o trecho de hoje usa a API: candles de 1 s, 1000 por pedido, peso 2. Ao ligar no fim do dia são até 87 pedidos, um por segundo; depois, um pedido a cada 2 minutos.
- Antes de cada lote de 10 pedidos, uma consulta de peso 1 lê quanto a Binance já contou para o IP no minuto; acima de 1500 no total, espera.
- Falha: espera de 1, 2, 4... até 30 minutos. 429, 418 ou 403: respeita o tempo pedido, no mínimo 2 ou 10 minutos. A espera fica gravada em disco: reiniciar em laço não a ignora.
- O que já está no cache não é pedido de novo. Cada lote é gravado ao terminar.
- Arquivo diário que ainda não saiu: nova tentativa só depois de 1 hora.

## Limites
- Uma bolsa só, mercado à vista, em USDT.
- O dia vira às 00:00 UTC (21:00 em Brasília).
- Hoje é aproximado até o arquivo sair (visto publicado antes das 16:40 UTC do dia seguinte; a hora exata não foi medida).

Testes offline, com dado inventado: `cd harness/tools/volume-profile && python3 -m unittest`
