# Rodada 2 — Tick (dados)

**M2b e M3: o que exigem dos dados**
1. **Só candle fechado alimenta sinal e nível.** O candle em formação é desenhado, mas etiqueta e leitura (M3) só mudam no fechamento. FATO: a Binance marca o fechamento no próprio stream e o M1 já carrega esse campo. Motivo: sinal calculado em candle aberto aparece e some, e o texto do M3 mentiria.
2. **Aquecimento.** FATO: o M1 carrega 500 candles fechados por série; o REST entrega até 1000 por pedido. SUPOSIÇÃO: 500 bastam. Quem diz o número é o Pavio (não li indicators/). Regra proposta: sem o mínimo dele carregado, a tela mostra "aquecendo" e nenhum sinal.
3. **Diário do VTX.** Proponho corte 00:00 UTC (21:00 em São Paulo), usando o candle de 1 dia da própria Binance, que o M1 já confere. É o corte que qualquer outro gráfico de cripto usa, então dá para o Cauan conferir fora da Foxy. Outro corte de hora cheia é possível somando candles fechados de 60min, mas perde essa conferência externa. O dia em curso nunca entra no nível; só dias completos.
4. **Buraco.** Se faltar candle no meio da série, o indicador não calcula por cima: a tela suspende sinais ("série incompleta") até o REST preencher, e recalcula tudo a partir do buraco. Nada de interpolar. FATO: o M1 já detecta aberturas não contíguas e repreenche sem rajada.
5. **Atraso.** Sem dado por 10s a tela já diz "atrasado" (M1). Para M2b e M3: enquanto atrasado, sinais e texto ficam congelados com a hora do último candle fechado, e o M3 não pode escrever "agora".
6. **Relógio.** Achado meu na revisão do M1: o histórico decide "fechado" pelo relógio da máquina; relógio adiantado marca fechado um candle ainda aberto. No M1 era defeito visual; no M2b vira sinal errado. Tem que ser corrigido antes do M2b (pendente com a Viga; não confirmei se já foi).
7. **Reprodução.** Dado o mesmo conjunto de candles fechados, o resultado tem que ser igual ao vivo e recarregando a página. É o teste que eu pediria como "pronto" do M2b.

**M4b: marcar como bloqueado.** FATO: com D15 (sem Windows) e D16 (gasto zero) nenhuma rota verificada entrega WIN e WDO ao vivo por programa; a licença da B3 não é o bloqueio. Bitcoin saiu do M4b pela D20. Gatilhos de reabertura, qualquer um: (a) orçamento mensal na faixa do provedor pago levantado no M4a; (b) uma máquina Windows disponível; (c) a corretora do Cauan confirmar por escrito uma API de dados gratuita com uso por programa permitido. Enquanto bloqueado, não pedir cotação nem contratar nada. O que continua possível sem M4b: indicador offline em arquivo exportado (M2a).

**M5: risco concreto de preço Binance x oráculo**
- FATO (li o contrato): liquidação e funding usam o oráculo Chainlink; ele rejeita preço velho além de um limite por mercado e bloqueia quando o sequenciador cai. O gráfico usa último negócio de UMA corretora, em USDT.
- SUPOSIÇÃO (não verifiquei qual feed nem em qual rede a Foxy vai rodar): o oráculo é BTC/USD agregado de várias fontes e só atualiza por desvio mínimo ou por tempo. Então há três diferenças somadas: USDT não é dólar, uma corretora não é a média, e o oráculo anda em degraus enquanto o gráfico anda a cada negócio.
- Cenário de dano: o gráfico mostra o preço longe do nível de liquidação, o oráculo atualiza num degrau e a posição é liquidada "sem o preço ter chegado lá" na tela. O inverso também: pavio na Binance que o oráculo nunca registrou.
- Com indicador é pior: sinal calculado em preço Binance, ordem executada e liquidada em outro preço. Um nível do VTX pode ser "rompido" no gráfico e não no oráculo.
- Posição: M5 segue bloqueado. Condição mínima para reabrir: (1) saber o feed, a rede, o desvio e o intervalo reais do oráculo; (2) medir a diferença Binance x oráculo por alguns dias antes de desenhar tela; (3) na tela de negociação, preço de liquidação e margem vêm só do oráculo, e o gráfico Binance leva o preço do oráculo desenhado junto. Nunca desenhar linha de liquidação sobre candle da Binance sem isso.

**Não sei:** termos de uso de dados da Binance (não lidos; aceito só para uso local, D3); o aquecimento real do indicador; os parâmetros do oráculo da Foxy.
