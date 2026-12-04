# Gravador do livro BTCUSDT spot (M6.1)

Rodar (da raiz do repo; não para sozinho, feito para o launchd com reinício automático):

    python3 harness/tools/orderbook/book.py record --quiet

Ver o que já foi gravado (tamanho por dia, buracos, cobertura):

    python3 harness/tools/orderbook/book.py summary

Só leitura, sem chave, sem dependência fora do Python. Não contém regra de zona: só grava.
Dados em `harness/tools/orderbook/data/` (fora do git), um CSV por dia UTC; os dias fechados viram `.gz`.
O formato das linhas está no topo de `book.py`.

## O que grava
- Livro local montado como a Binance documenta: uma foto de 5000 níveis por lado e, por cima, o fluxo de diferenças (1 por segundo), conferido pelo número de sequência.
- A cada 10 s, por faixa de **10 USDT de preço absoluto**: quantidade em **BTC** no fim da janela, e a mínima e a máxima dentro dela. Parede que ficou a janela toda tem mínima alta; parede que apareceu e sumiu só aparece na máxima.
- Só o trecho em que o livro é completo (hoje cerca de 2% para cada lado do preço). Cada janela diz onde o trecho começa e termina.

## Servir ao gráfico (M6.2a)

    python3 harness/tools/orderbook/book.py serve

Sobe `http://127.0.0.1:8766` (só nesta máquina; pedido com outro nome de servidor recebe 403). Lê apenas os arquivos gravados: **não fala com a Binance**, então não gasta orçamento. Pode cair ou reiniciar sem afetar a gravação.

`GET /liquidity?interval=5m|1h&from=<ms>[&to=<ms>]` devolve:

    { "band": 10, "unit": "BTC",
      "columns": [ { "t": <abertura do candle, ms UTC>, "lo": .., "hi": .., "coverage": 0..1,
                     "bids": [[faixa, q], ...], "asks": [[faixa, q], ...] } ],
      "now": { "t": <fim da última janela>, "lo", "hi", "bids", "asks" } | null }

- `q` de uma coluna = média da quantidade no fim de cada janela de 10 s gravada dentro do candle. Em `now`, a quantidade no fim da última janela.
- `lo`/`hi` = trecho completo durante a coluna inteira; só vêm faixas dentro dele.
- `coverage` = fração do candle coberta por janelas. Candle sem janela não vem. O candle em formação vem por último.
- `closed` = `true` quando já chegou uma janela do candle seguinte. Coluna com `closed: true` não muda mais, nem ao vivo nem com o servidor reiniciado (teste `ClosedColumnTest`). Antes disso a coluna ainda pode ganhar janelas.
- `near` = totais perto do preço: `{pct, coverage, bids, asks}`. Em cada janela soma-se o que está parado até `pct` % (hoje 0,4) de cada lado do preço médio daquela janela, em faixas inteiras; `bids` e `asks` são a média dessas somas no candle, em BTC. `coverage` = fração do candle em que a distância coube no trecho completo. `near` é `null` se não coube em nenhuma janela.
- Por que 0,4%: o gravador só renova a foto quando o preço chega a 0,5% da borda do trecho completo, então acima disso não há garantia. Medido em 02 e 03/dez: 0,5% coube em todas as 6.978 janelas, 0,75% faltou em 43 e 1% em 154. Não é garantia absoluta: se a renovação for recusada pelo orçamento, a janela fica fora e o `coverage` do `near` cai.
- `now` é `null` se a última janela tem mais de 30 s ou o livro está em buraco.
- No máximo 500 colunas por pedido; o servidor guarda as 520 mais recentes de cada intervalo.
- Dado puro: sem regra de zona, sem porcentagem.

`GET /volume` devolve o perfil de volume (hoje e últimos 7 dias); o cache é mantido por `harness/tools/volume-profile/vprofile.py` e o formato está no README de lá.

## Conferência
- A cada hora o gravador tira uma foto pequena (1000 níveis por lado, peso 50) e compara com o livro local quando o fluxo passa dela. Grava uma linha `C` com: níveis iguais, níveis que mudaram depois da foto (esperado), níveis **divergentes**, total e, dos divergentes, quantos são **fantasmas**.
- Divergente = nível da foto com outra quantidade no livro local, ou fantasma: nível que o livro local tem dentro do alcance de preço da foto e a foto não traz. Só conta se nenhum evento posterior mexeu no nível. Tem que ser zero; o `summary` mostra o pior caso do dia.
- Divergente é consertado na hora pela própria foto, sem pedido novo. O que foi gravado antes do conserto fica como estava: uma linha `C` com divergente marca que a hora anterior é suspeita naquelas faixas.
- A conferência só alcança os 1000 níveis mais próximos do preço. O resto do trecho completo não tem como ser conferido de graça.
- Testes offline, sem rede: `cd harness/tools/orderbook && python3 -m unittest`
- Para testar ao vivo sem misturar com a gravação contínua: `python3 harness/tools/orderbook/book.py --data-dir <outra pasta> record --minutes 2 --check`

## Limites
- A resolução de tempo é a do fluxo: 1 segundo. Ordem que vive menos que isso não aparece.
- Qualquer quebra de sequência, queda de conexão ou Mac dormindo vira uma linha de buraco. O livro só volta a ser gravado depois de uma foto nova.
- A conexão dura no máximo 24 h (regra da Binance): espere ao menos um buraco curto por dia.

## Orçamento de pedidos à Binance
O limite oficial é 6000 de peso por minuto por IP, somando gráfico, `oracle-gap` e este gravador.
- Antes de cada foto (peso 250) uma consulta de peso 1 lê quanto a Binance já contou para o IP no minuto. A foto só sai se o total ficar abaixo de 1500.
- No máximo 6 fotos por hora e 2 minutos entre fotos.
- Foto que falha ou não serve: espera de 1, 2, 4... até 30 minutos. Resposta 429, 418 ou 403: respeita o tempo pedido pela Binance, no mínimo 2 ou 10 minutos.
- Reconexão do fluxo com espera crescente até 2 minutos. Depois de dormir, recomeça do agora; não há fila para alcançar.

Enquanto espera, o gravador fica em buraco em vez de insistir.
