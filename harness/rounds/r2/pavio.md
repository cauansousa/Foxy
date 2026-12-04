# Rodada 2: posição do Pavio (indicador no BTCUSDT, tela do M2b, conteúdo do M3)

**Fatos.** (1) Não existe gráfico do Profit de BTCUSDT: nada aqui pode ser conferido contra o Profit; só dá para prometer "a conta é a mesma". (2) No original a distância de confirmação do SIGMA é medida em ticks; no BTCUSDT o tick é minúsculo perto do preço, então quase todo sinal viraria "confirmado" no candle seguinte (achado 13.10). (3) O ramo de tick pequeno é o menos conferido do porte. (4) O M1 já entrega 5min e 60min, diário com corte 00:00 UTC conferido contra a Binance e o tick no metadado. (5) O porte já separa candle fechado (grava) de candle em formação (só prévia).

## Parâmetros no BTCUSDT (proposta)
- **Confirmação do SIGMA. Padrão recomendado: distância proporcional à amplitude média recente dos candles**. Ela se ajusta sozinha ao ativo e ao timeframe. A proporção é calibrada offline nos dados do Profit, para dar em média a mesma distância relativa do original no índice e no dólar; o valor fica em `indicators/`, fora do git. Alternativas: (b) percentual fixo do preço: simples, mas não acompanha a volatilidade nem o timeframe; (c) ticks literais do original: fiel à letra, inútil na prática (fato 2); (d) não mostrar confirmação no BTCUSDT.
- **Até o Cauan escolher, o M2b sai com (d):** só os sinais de estado, sem "confirmado". Suposição minha: ele prefere (a); vai ao painel como decisão.
- **Corte do dia do VTX. Padrão recomendado: 00:00 UTC (21:00 em São Paulo)**, porque é o candle diário que a própria Binance publica e o M1 já confere. Alternativas: (b) 00:00 de São Paulo: mais intuitivo para ele, mas exige montar o diário a partir do intradiário e o histórico de 5min carregado hoje não cobre sempre o dia anterior inteiro (depende do Tick); (c) janela móvel de 24h: descarto, os níveis mudariam a cada candle.
- **Timeframes: 5min e 60min**, os do M1. 60min é o que ele usa no bitcoin do Profit. 10min fica fora: a Binance não tem esse intervalo e agregar 5min é trabalho novo sem pedido. Sábado e domingo contam como dias normais (no Profit não existem); a tela diz isso.

## O que a tela do M2b precisa dizer
1. Rótulo fixo junto ao indicador: "Mesma conta do seu indicador, sobre preço da Binance. Os níveis e sinais NÃO são os do Profit."
2. Ao lado dos níveis: de qual dia eles vêm e o horário do corte ("dia de 21:00 a 21:00, horário de São Paulo").
3. Sinal do candle em formação aparece como "provisório" e pode sumir; só candle fechado gera marca fixa.
4. Se a confirmação entrar: nome diferente do original (por exemplo "confirmado (régua Foxy)") e a régua usada visível.
5. "Descreve o gráfico. Não é recomendação de compra ou venda."
6. Os nomes originais de alguns níveis citam compra e venda. Proposta: manter como nome próprio, entre aspas, sempre junto do item 5; alternativa: nomes neutros. Decisão do Cauan.
7. Sem `indicators/` no disco (D18), o gráfico abre normal e mostra "indicador não instalado". Combinado com a Viga: `web/` conhece só um contrato genérico (linhas com rótulo, marcas por candle, frases prontas); a cola e as frases ficam em `indicators/`. O histórico que o M1 já carrega basta para o aquecimento. O build publicado não pode embutir `indicators/`.

## Conteúdo do M3 (frases descritivas)
Proposta: frases montadas por modelo fixo a partir do estado, sem texto livre gerado; cada frase é testável. Sempre no passado ou presente, nunca no futuro.
Exemplos ficam em `indicators/` (fora do git, D18).
Palavras proibidas no texto: entrada, alvo, stop, oportunidade, "deve", "vai", "bom momento". Nada de probabilidade de alta ou queda: o indicador não foi medido para isso.

**Não sei:** se o Cauan lê "confirmado" como gatilho de operação (muda o peso do item 4); se 21:00 como virada do dia incomoda no uso; se os níveis têm algum valor descritivo num mercado 24h. Só o uso responde.
