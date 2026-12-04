# Rodada 4 (M7.1 leitor): posição do Tick, dados

Conferido em 03/dez 18:09 UTC, no `summary` do gravador e no launchd. FATO = conferi; SUPOSIÇÃO = não conferi.

**1. O que já existe ao vivo e o que falta**
- Curva: FATO, sai dos candles fechados que o gráfico já carrega. Não depende de nenhum serviço meu.
- Liquidez acima x abaixo: FATO, o `/liquidity` entrega a quantidade por faixa de 10 USDT, o trecho completo (`lo`, `hi`) e o `now`. Somar acima e abaixo e achar a maior faixa de cada lado já dá.
- FATO: o trecho completo varia (mediana hoje 2,5% abaixo e 4,1% acima; ontem 1,8% e 2,4%). A soma precisa de uma distância fixa que caiba sempre dentro do trecho, senão os dois lados não são comparáveis.
- Falta: permanência de parede. O `/liquidity` só entrega a média do candle; a permanência está no arquivo gravado e precisa de um campo novo no servidor.
- Volume fora do normal: FATO, o volume por candle já vem nos candles do gráfico. O serviço do perfil (M6.2b) dá volume por preço no dia e na semana, não por candle; não serve para "3x a média".
- Oráculo: FATO, o CSV existe, mas nenhum servidor o entrega à tela. Falta uma rota.

**2. Permanência de parede**
- FATO: dá. O gravador guarda, por faixa e por janela de 10 s, o último valor, o mínimo e o máximo, então uma parede que some e volta dentro da janela aparece no mínimo.
- Resolução: 10 s no tempo e 10 USDT no preço. É permanência da soma da faixa, não de uma ordem: ordens podem trocar dentro da faixa sem aparecer.
- FATO: histórico só desde 02/dez 22:49 UTC, com 2 buracos (60 s e 30 s). Buraco zera a contagem de permanência.
- FATO: 20 conferências contra a Binance, nenhum nível divergente.

**3. Salto de preço sem livro por trás**
- Medível: quantidade parada nas faixas que o preço atravessou (janela anterior) contra o volume negociado no mesmo intervalo. Atravessar com volume bem menor que o parado indica ordens retiradas.
- Limites: resolução de 10 s, só Binance spot, e o volume em 1 s é repartido por regra (não exato). Em salto rápido a foto "antes" pode já estar velha.
- "Influência externa" como causa é inferência; o dado só mostra que as ordens saíram.

**4. F4**
- FATO: roda sempre pelo launchd desde 02/dez, a cada 30 s. Não é pontual.
- FATO: mede o feed da Arbitrum One, não o da Foxy (sem deploy, endereço não fixado). A maior parte da diferença bruta é USDT x USD, não atraso.
- "Acima do normal" exige uma base de vários dias; hoje há menos de dois.

**5. Custo em pedidos**
- FATO: o M7.1 lendo arquivos e o servidor local custa zero pedido novo à Binance. Permanência e salto saem do que já está gravado.
- FATO: o teto próprio é 1.500 de peso por minuto, contra 6.000 da Binance; o gravador faz no máximo 6 fotos por hora.
- Risco: só se a tela passar a pedir o livro ou negócios direto à Binance. Não fazer isso.

**6. O que cortar**
- Oráculo fora da etiqueta "influência externa" no M7.1: feed não é o da Foxy e a base é curta. No máximo o número, sem limiar.
- "Salto sem livro" para uma segunda fatia: é a leitura mais frágil e a única que pede cálculo novo sobre o arquivo bruto.
- Fica no M7.1: curva, liquidez acima x abaixo com permanência, volume do candle.
