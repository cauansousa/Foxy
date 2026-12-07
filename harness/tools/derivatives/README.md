# Gravador de derivativos (M7.3)

```
python3 harness/tools/derivatives/deriv.py record --quiet     # grava até ser interrompido (launchd)
python3 harness/tools/derivatives/deriv.py summary            # o que foi gravado, por dia
cd harness/tools/derivatives && python3 -m unittest           # testes offline
```

Dados públicos dos futuros perpétuos BTCUSDT da Binance. Só leitura, sem chave, sem custo. Dados em `data/` (fora do git).

**É outro mercado.** O preço aqui é o dos futuros, não o spot do gráfico. Quem mostrar esses números precisa dizer a origem.

## O que grava
| Linha | O quê | Ritmo | De onde |
|---|---|---|---|
| `M` | preço de marcação, índice, taxa de funding, hora do próximo funding | 1 por minuto | fluxo |
| `O` | contratos em aberto (BTC) | 1 por minuto | 1 pedido, peso 1 |
| `R,global` | proporção de contas compradas e vendidas, todas | 5 min | 1 pedido |
| `R,top_acc` | proporção de contas, maiores operadores | 5 min | 1 pedido |
| `R,top_pos` | proporção de posições, maiores operadores | 5 min | 1 pedido |
| `R,taker` | volume agressor de compra e de venda | 5 min | 1 pedido |
| `R,oi` | contratos em aberto e valor, série de 5 min | 5 min | 1 pedido |
| `L` | liquidações | quando acontecem | fluxo |
| `H` / `K` | buraco no fluxo / fluxo de volta | | |
| `E` | pedido que falhou ou foi adiado | | |

O formato exato de cada linha está no topo do `deriv.py`.

Toda linha `R` termina com a **hora de chegada** (relógio local, ms) da resposta que trouxe o ponto. Quem usar o dado como "o que se sabia ao vivo" compara essa hora com o instante da decisão; ponto repreenchido depois de o gravador ficar parado chega horas depois do próprio horário e não existia ao vivo. Linhas gravadas antes dessa mudança (04/dez/2026) não têm o campo.

## Limites do dado
- **Liquidações são amostra.** A Binance envia só a maior liquidação de cada segundo. A soma gravada é sempre menor ou igual ao total real, e a diferença cresce justamente nos momentos de mais liquidação. Não dá para reconstruir o total.
- **As proporções são de contas ou de posições dos maiores operadores**, publicadas pela Binance já calculadas. Não há posição nem alavancagem por conta. Um mapa de "onde seriam liquidados" continua sendo estimativa de quem o desenha.
- As séries de 5 min existem na Binance só para os últimos 30 dias. Ao ligar, o gravador busca as últimas 41 horas; depois de parado, repreenche até 41 horas num pedido por série. Mais que isso vira buraco, visível no `summary` como falha na sequência.
- `O`, `M` e `L` não têm repreenchimento: o que não foi gravado ao vivo está perdido. A série `R,oi` cobre os contratos em aberto em 5 min.
- Entre `H` e `K` nenhuma liquidação foi vista. Ausência de linha `L` fora de buraco quer dizer que nenhuma chegou, não que nenhuma aconteceu.

## Orçamento de pedidos
- Cerca de 120 pedidos por hora: 1 por minuto e 5 a cada 5 min. O fluxo não conta como pedido.
- Os futuros têm contador próprio na Binance (2.400 de peso por minuto), separado do spot. O banimento, porém, é por IP e atinge tudo que sai desta máquina.
- Cada resposta traz o peso já contado; acima de 600 o gravador para um minuto. Em 429 ou 418 respeita a espera pedida, e a pausa fica em `data/state.json` para valer depois de reinício.
- Depois de o Mac dormir, recomeça do agora com um pedido, sem rajada.
- Não verificado: os pontos de estatística de 5 min não devolvem o peso gasto; a documentação que li antes fala em 1.000 pedidos por 5 min para eles, e o uso aqui é 5.

## Não testado
Queda real do fluxo com retomada, 24 h de conexão, troca de dia com compactação ao vivo, resposta a 429 de verdade. Termos de uso dos dados da Binance não lidos: uso local, o dado não sai da máquina.

## Séries de 5 min em três bolsas (`series.py`, rodada 6)

Para o mapa estimado: contratos em aberto e candle dos futuros perpétuos de bitcoin em Binance, Bybit e OKX. Processo separado do `deriv.py`, só leitura, sem chave.

```
python3 harness/tools/derivatives/series.py record --quiet     # fica rodando; a primeira rodada repreenche 30 dias (~2 min)
python3 harness/tools/derivatives/series.py record --once      # uma rodada e sai
python3 harness/tools/derivatives/series.py summary
python3 harness/tools/derivatives/series.py list binance --days 7   # JSON para quem desenha
```

Arquivos em `data/series/` (fora do git), uma linha por ponto, em ordem:

| Arquivo | Linha |
|---|---|
| `<bolsa>-oi.csv` | `ms, contratos em aberto em BTC, chegada_ms` (foto no instante `ms`) |
| `<bolsa>-px.csv` | `abertura_ms, máxima, mínima, fechamento, chegada_ms` (só candle fechado) |
| `okx-oi1h.csv` | como o `-oi`, de hora em hora |
| `events.csv` | `ms, série, o que falhou` |

`list` (e a função `rows`) devolve uma linha por intervalo fechado de 5 min: `[abertura_ms, contratos em aberto em BTC no fechamento, máxima, mínima, fechamento, chegada_ms]`. Intervalo sem os dois dados não sai: buraco é linha ausente. `chegada_ms` é a hora em que a linha foi baixada; em linha repreenchida ela fica muito depois do fechamento.

Como se cura: toda rodada (uma por minuto, no segundo 20) pede só o que falta desde a última linha, andando para trás até alcançá-la. Se a máquina dormiu, a rodada seguinte repõe o intervalo inteiro, até onde a bolsa guarda. Erro no meio não grava nada daquela série; fica para a rodada seguinte.

Até onde cada bolsa guarda (conferido em 07/dez/2026):

| Série | Para trás |
|---|---|
| Binance, contratos em aberto 5 min | 30 dias exatos (pedido mais antigo dá erro) |
| Bybit, contratos em aberto 5 min | pelo menos desde nov/2020 |
| OKX, contratos em aberto 5 min | pouco mais de 4 dias |
| OKX, contratos em aberto 1 hora | pelo menos 49 dias (60 já não vem) |
| OKX, contratos em aberto 1 dia | mais de 1 ano |
| Candle de 5 min dos futuros, nas três | anos (conferido 400 dias; Bybit 1.500) |

Pedidos: no máximo um por segundo por bolsa; em regime, 2 séries por bolsa a cada 5 min. Recusa (403, 418, 429) ou erro de rede pausa só aquela bolsa, com espera crescente guardada em `data/series/state-<bolsa>.json`. Na Binance vale também o teto de peso de 600 por minuto (o repreenchimento de 30 dias gastou cerca de 45).

Não conferido: os limites oficiais de pedidos de Bybit e OKX (uso muito abaixo de qualquer um plausível); se o ponto de contratos em aberto de Bybit e OKX é a foto no instante do rótulo (na Binance conferi contra a leitura de 1 min, com 11 pontos); recusa real de qualquer das três.
- `series.py delay <bolsa>`: atraso entre o fechamento do intervalo e a chegada, só das linhas ao vivo (as que chegaram sozinhas na rodada).

## Entrega ao gerador do mapa (`feed.py`)

`python3 harness/tools/derivatives/feed.py` fica rodando: 3 min depois de cada virada de 5 min grava `data/series/liqmap-in.json` (lista da Binance dos últimos 2 dias, troca atômica) e chama `node liqmap/gerar.ts --entrada <arquivo>` a partir de `indicators/`. Só encanamento; recusa do gerador vai para o log e a rodada seguinte tenta de novo. `--once` roda uma vez e devolve o código de saída do gerador.

Entrada sugerida no `harness/autostart.sh` (quem instala é o Maestro):

```
plist com.foxy.liqmap "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/derivatives/feed.py
```
