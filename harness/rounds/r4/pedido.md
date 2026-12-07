# Rodada 4: M7 "opinador" (aberto pelo Cauan em 03/dez)

**Ideia do Cauan:** frases como "sugiro comprado pois alta liquidez no strike X", "sugiro vendido pois liquidez em Y", "mercado com influência externa", classificando a derivada da curva.

**Combinado com ele, em duas etapas:**
- **M7.1 LEITOR (agora):** classifica o estado em frases curtas, só fato medido, sem "sugiro". (a) inclinação da curva: subindo, caindo, de lado, acelerando ou perdendo força; (b) liquidez: mais ordens paradas acima ou abaixo, quanto e a que distância (livro, M6.1 e M6.2a); (c) influência externa: volume fora do normal (perfil, M6.2b), salto de preço sem livro por trás, Binance descolando do oráculo (F4).
- **M7.2 "SUGIRO" (depois):** as classificações do leitor entram como variáveis na medição, junto com as variáveis do livro (M6.4). Só diz comprado ou vendido onde ganhar da base (distância + volatilidade), com critério travado antes (hash) e Lupa; o trecho final abre uma vez e o Cauan decide. Não usar os dados já gastos em v0 e v1.

**Regras da rodada:** limiares das classificações definidos antes de olhar resultado. Regra de decisão fica em `indicators/`, fora do git (D36). Sem texto de aviso na tela. Uso só do Cauan (D3), gasto zero (D16).

**Proposta inicial da Bússola (para reagirem):**
- As frases saem no painel de leitura que já existe, uma linha por bloco (curva, liquidez, externo), com a hora do candle. Só candle fechado; com dado atrasado ou livro velho, o bloco some em vez de repetir frase antiga.
- (a) Curva: cinco estados, calculados nos fechamentos do tempo gráfico aberto. Um estado por vez.
- (b) Liquidez: quantidade parada acima e abaixo dentro do alcance do livro (cerca de 2%), a maior parede de cada lado com distância em % e quantidade. Parede só conta com permanência mínima e piso em quantidade (pedido antigo da Lupa).
- (c) Externo: volume do candle como múltiplo da média; salto de preço maior que o livro explicava; diferença Binance x oráculo acima do normal. A frase diz o fato ("volume 3x a média"); a etiqueta "influência externa" aparece quando os limiares travados forem atingidos.
- Fora do M7.1: "sugiro", comprado/vendido, qualquer %, envio de ordem, dado pago.
- Pronto: limiares em arquivo com hash commitado antes de qualquer medição; mesma frase ao vivo e recarregando; página curta e longa iguais; teste que gera todas as frases e reprova palavra de recomendação; fora do build publicado.
