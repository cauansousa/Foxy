# Rodada 1 — escopo do M1 (gráfico ao vivo de cripto)

**Tema:** definir um M1 pequeno que o Cauan consiga usar: objetivo, o que ele faz ao final, tarefas, dependências, critério de pronto e o que fica de fora.

**Base confirmada no painel (respostas do Cauan, 02/dez):** D2 = índice futuro (WIN), dólar (WDO) e bitcoin. D3 = só o Cauan, não vai para o público. D1/D5–D7 = o indicador chegou como `cauan.psf` compilado; Pavio recuperou a lógica do bytecode e conferiu o VTX contra print do Profit.

---

## Pavio (indicadores)

FATOS
- D2: índice futuro, dólar e bitcoin. D3: só o Cauan.
- Nos prints ele usa WINFUT 5min, WDOFUT 10min e BTCFUT 60min. O bitcoin dele é o futuro da B3 (BTCFUT), com pregão, e não o spot 24h.
- São 3 indicadores (VTXFinal, VTXhs, SIGMAFLOWPRO). A lógica fica fora do repositório público (D18).

O QUE O GRÁFICO DO M1 PRECISA GARANTIR PARA O M2
1. Candle com: abertura em epoch ms UTC, O, H, L, C, volume e um campo 'fechado' (sim/não). O candle em formação tem que ser distinguível, porque o SIGMA repinta até fechar.
2. Histórico: no mínimo 500 candles fechados por timeframe ao abrir a tela (aquecimento dos indicadores) e pelo menos 3 dias completos (o VTX usa dias anteriores).
3. Agregado diário (máxima, mínima, fechamento por dia) com corte de dia explícito e configurável. Em cripto 24h o corte muda todos os níveis do VTX; sugiro 00:00 UTC como padrão.
4. Timeframes: 5min e 60min no M1. O 10min não é nativo nas corretoras de cripto; se entrar, é agregado de 5min e tem que bater nas bordas.
5. Fuso: guardar em UTC, exibir em America/Sao_Paulo.
6. Metadado por ativo: tick mínimo (a confirmação do SIGMA é em ticks).
7. Sem buraco silencioso: candle faltando aparece como falta, não é preenchido; reconexão refaz o trecho perdido.

RISCO PARA O ESCOPO
- O M2 diz 'bater com o Profit nos mesmos candles'. Com M1 só em BTC e ETH spot isso não é possível: o Profit dele mostra BTCFUT da B3, outro preço e outro calendário. Em cripto dá para provar a conta (mesma fórmula, candles dados), não a igualdade com o Profit. A prova contra o Profit exige candles exportados de lá, o que não depende de fonte licenciada ao vivo.

FORA DO M1: qualquer cálculo de indicador, 10min, ativos da B3.
SUPOSIÇÃO: os 500 candles e o corte em 00:00 UTC são propostas dele, não pedido do Cauan.

---

## Viga (arquitetura)

1. ONDE MORA: só na web, módulo novo `web/src/marketdata` (adaptador da fonte) + tela de gráfico separada. Nada em contracts/ nem em engine/. Sem banco, sem serviço novo no M1.
2. FLUXO: Binance spot → REST klines carrega 500 candles por timeframe → WS kline atualiza o candle em formação → adaptador converte para o formato único → estado em memória → gráfico. Queda do WS: reconecta com espera crescente e repreenche por REST; candle faltando aparece como falta.
3. O formato único é o contrato entre dados e indicador. Trocar de fonte ou mover para um serviço depois não mexe na tela nem no indicador.
4. ISOLAMENTO: o módulo não importa nada de ordens/carteira nem chama o motor; carrega sob demanda na rota do gráfico. Binance fora = "sem dados" e a negociação segue. Motor parado = gráfico funciona.
5. FATO: a API do motor não tem candles (SPEC) e a web não tem biblioteca de gráfico (package.json). M1 não encosta no Exchange.
6. ESFORÇO: pequeno (P). Com serviço próprio no meio, médio (M).
7. Discorda em parte do Tick: para um usuário, adaptador na web basta. Serviço vira obrigatório com fonte com chave/licença (B3), alerta com aba fechada ou histórico gravado; aí como processo separado do motor.
8. RISCOS: (a) não verificado se o REST da Binance aceita chamada direta do navegador (CORS) nem bloqueio por região: teste de 10 min é a tarefa zero; se falhar, proxy do Vite em uso local. (b) Preço do gráfico é Binance spot, não o oráculo: a tela tem que dizer a fonte. (c) lightweight-charts suposto, versão e peso não avaliados. (d) limites e queda do WS em 24h não confirmados.
9. RISCO DE ROADMAP: M1 em BTC/ETH spot prova o encanamento, mas o M2 ("bater com o Profit") depende de dado B3, hoje no M4. Sugere M1 só com BTC (ETH opcional) e decidir se M4 sobe antes do M2.
10. ALTERNATIVA MAIS SIMPLES: é a própria recomendação. Abaixo disso, só o widget do TradingView, que não entrega dados ao indicador; não serve ao M2.
11. PRONTO: gráfico de BTC 5min e 60min abre com 500 candles, candle em formação anda sozinho, sobrevive a desligar/religar a rede sem buraco, testes do motor e da web seguem passando sem mudança em engine/.

---

## Tick (dados de mercado)

FONTE 1 (principal): Binance spot, BTCUSDT e ETHUSDT. FATO (docs oficiais): WS público sem chave em data-stream.binance.vision; stream kline com campo de candle fechado, atualiza a cada 2s; REST /api/v3/klines sem chave, até 1000 candles por chamada, peso 2; custo zero; 429 ao estourar limite e 418 com banimento de IP de 2 min a 3 dias se insistir.
FONTE 2 (reserva): Coinbase Exchange, BTC-USD e ETH-USD. FATO: WS sem chave (ticker, matches, heartbeat 1s, sequência para detectar buraco); REST de candles máx 300 por chamada, 10 req/s por IP, sem candle em intervalo sem negócio.
NÃO VERIFICADO: cláusula de licença/exibição das duas (páginas não carregaram), bloqueio por região, queda forçada do WS em 24h, limite de peso por minuto, profundidade do histórico. SUPOSIÇÃO: uso pessoal sem redistribuição é risco baixo; se virar público, licença volta a ser bloqueio. Latência não medida.
CANDLE único: {fonte, símbolo, intervalo, abertura_ms UTC, open, high, low, close, volume, negócios, fechado}. Preço como texto decimal, nunca float. TICK: {fonte, símbolo, tempo_ms, preço, quantidade, lado_agressor, id_negócio}. Por ativo: tick mínimo. Diário com corte 00:00 UTC.
MONTAGEM: no M1 usa o candle pronto da fonte; montar por negócio fica para a B3. Candle sem negócio: repete o fechamento anterior com volume 0, marcado.
QUEDA/ATRASO: sem mensagem por 10s = tela marca 'atrasado' com horário do último dado; reconecta com espera crescente; ao voltar, repreenche pelo REST; nunca inventa nem interpola. Troca para a reserva é manual.
GRÁFICO x ORÁCULO: gráfico = último negócio de UMA corretora (BTCUSDT). Contrato = Chainlink BTC/USD; margem, PnL e liquidação seguem o oráculo. Rótulo fixo 'preço Binance, não é o preço de liquidação'.
ONDE RODA: inclinação por serviço Node pequeno fora do caminho de negociação; navegador direto aceitável como versão mais simples, depende do teste de CORS.
FORA do M1: B3 e câmbio (é o que o Cauan de fato usa: precisa virar discussão cedo, não no M4), 10min, livro de ofertas, banco de candles, troca automática de fonte.
PRONTO: 5min e 60min de BTC e ETH abrem com 500 candles, atualizam ao vivo, candle fechado confere com o REST da fonte, desligar a rede por 1 min mostra 'atrasado' e depois fecha o buraco.

---

## Lupa (crítica)

1. BLOQUEIA (o texto do M2, não o M1): "bater com o Profit nos mesmos candles" é impossível com BTCUSDT spot. Cenário: Cauan abre BTCFUT 60min no Profit e BTC na Foxy; níveis do VTX saem diferentes e ele conclui que o porte está errado, ou lê nível de spot como se fosse o dele. Correção: M2 = "bate com o Profit em candles exportados do Profit" (prova offline); em cripto, só "a conta fecha".
2. IMPORTANTE (ordem): M1 atende no máximo 1 dos 3 ativos dele, e nem é o mesmo instrumento. A prova do indicador não depende de dado ao vivo: M2a (porte + prova com candles exportados) em paralelo ou antes do M1; do M4, subir já só a pesquisa de fonte/custo/licença B3, sem construir. Não se sabe se o Cauan consegue exportar candles do Profit no Mac.
3. IMPORTANTE (a checar com Pavio): D7 pediu o "ajuste" do WIN. Se o VTX usa ajuste, em cripto spot não existe; o indicador em cripto vira outro e precisa estar dito na tela.
4. IMPORTANTE (licença): termos de Binance/Coinbase não lidos. Aceito para protótipo local, com trava: rota do gráfico desligada por padrão no build publicado (a web vai para a testnet). Ler os termos antes de qualquer uso fora da máquina dele.
5. IMPORTANTE (origem do indicador): se o VTX/SIGMAFLOWPRO não foi escrito pelo Cauan, commitar o .psf ou a lógica recuperada é risco de licença de terceiro. Manter fora do git até ele confirmar a autoria.
6. Navegador x serviço: com a Viga no M1. Condições: teste de CORS/região como tarefa zero; reconexão com teto e sem rajada de REST (senão 429/418 bane o IP de casa por até 3 dias). Serviço volta a ser obrigatório na B3.
7. IMPORTANTE (gráfico x oráculo): rótulo basta só com o gráfico em rota separada. No M1: sem linha de posição/liquidação no gráfico e fora da tela de negociação. Para o M5 é bloqueio até resolver.
8. IMPORTANTE (conta que não fecha): 500 candles de 5min = 41,7h, não 3 dias. O diário tem que vir de candles 1d/1h da fonte. Diário e tick mínimo não estão no critério de pronto.
9. DETALHE (importante na B3): Pavio diz "falta aparece como falta", Tick diz "repete o fechamento com volume 0". Regras opostas que mudam o cálculo do indicador; decidir uma no formato.
10. Pronto testável só em parte. Definir: "sem buraco" = aberturas contíguas e todo candle fechado igual ao REST após religar; "anda sozinho" = atualiza em até N s; virada do candle de 60min; horário em São Paulo; rota abre sem carteira. Só BTC (com a Viga).
11. DETALHE: preço texto → número só na borda da tela; conferir licença do lightweight-charts. "Esforço P" não é prazo.

BOM PARA SEGUIR: isolamento total de contracts/engine/Exchange, formato único com campo fechado, UTC guardado, nunca interpolar, marca de "atrasado", Binance como fonte de protótipo local, 5min e 60min, sem cálculo de indicador no M1. Nada de recomendação de investimento.

## Proposta consolidada (Bússola)

Estado: **proposta**, nada aprovado. Detalhe completo na nota `Roadmap`.

**A proposta em 10 linhas**
1. M1 = gráfico ao vivo só de BTCUSDT (Binance spot), 5min e 60min, em rota separada, só na web. Sem ETH, sem 10min, sem indicador.
2. Objetivo do M1 é provar o encanamento (fonte → formato único de candle → tela). Ele não cobre nenhum dos 3 instrumentos que o Cauan opera (WINFUT, WDOFUT, BTCFUT).
3. Tarefa zero: teste de CORS e bloqueio por região da Binance no navegador. Se falhar, proxy do Vite para uso local.
4. Formato único de candle com campo "fechado", preço como texto decimal, UTC guardado e São Paulo exibido, tick mínimo por ativo, diário vindo do candle 1d da fonte (corte 00:00 UTC).
5. Queda: "atrasado" após 10s sem dado, reconexão com teto e sem rajada de REST, repreenchimento ao voltar, nunca interpola.
6. Travas: rota desligada por padrão no build publicado, sem linha de posição/liquidação, rótulo "preço Binance, não é o preço de liquidação", nada em contracts/ ou engine/.
7. Texto do M2 corrigido: M2a = indicador portado e provado offline contra **candles exportados do Profit**; em cripto só se promete "a conta fecha".
8. Ordem: M2a roda em paralelo ao M1 (Pavio confirmou que não depende do M1, só do formato de candle e dos arquivos do Cauan).
9. M4a (pesquisa de fonte, custo e licença da B3, sem construir) sobe para agora, em paralelo. M2b (indicador no gráfico ao vivo) vem depois de M1 + M2a.
10. Pronto do M1 é testável: 500 candles por timeframe, formação em até 5s, diário e tick mínimo iguais aos da Binance, 1 min sem rede sem buraco, rota fora do build publicado.

**Desacordos que sobraram**
- Navegador x serviço (Tick x Viga): fica navegador no M1, com Viga e Lupa. Tick preferia serviço Node. Todos concordam que serviço vira obrigatório na B3.
- Candle sem negócio (Pavio "falta é falta" x Tick "repete o fechamento com volume 0"): no M1 vale o que a fonte entrega, sem fabricar candle. A regra para a B3 fica aberta e precisa fechar antes do M4b, porque muda o cálculo do SIGMA.
- Ajuste (Lupa item 3): Pavio diz que o VTX não usa o ajuste, mas conferiu em um único dia e sem o valor do ajuste. Não está fechado; resolve na prova do M2a com o diário exportado.
- 500 candles, corte 00:00 UTC e "até 5s" são propostas do time, não pedido do Cauan.
- Não verificado: termos de uso da Binance, licença do lightweight-charts, limites e queda do WS em 24h.

**Perguntas que só o Cauan responde** (registradas no painel)
- BTC spot da Binance (24h, em dólar) te serve no dia a dia, ou só interessa WIN/WDO/BTCFUT? Decide se o M1 vale como produto ou só como infraestrutura.
- Você consegue exportar candles do Profit em CSV (no Mac ou em outra máquina)? Sem isso o M2a não tem prova.
- VTX e SIGMAFLOWPRO foram escritos por você ou vieram de terceiro? Até responder, .psf e lógica recuperada ficam fora do git.
- Aprova a ordem: M1 e M2a em paralelo, pesquisa de B3 já?
