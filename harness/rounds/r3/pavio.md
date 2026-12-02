# Rodada 3, #34 (M6): posição do Pavio — a % de "buscar a liquidez"

Marcação: **[F]** fato verificado, **[S]** suposição a conferir. Nada aqui usa a fórmula do VTX/SIGMA.

## 1. O que é "zona de liquidez" (duas famílias, tratadas separadas)
- **A. Inferida do preço**: onde costuma haver ordem parada (stop) — máxima/mínima do dia anterior, topos e fundos ainda não tocados, topos/fundos iguais. Sai só dos candles. [F] já temos esses candles no M1; [S] a Binance dá anos de candles de graça (Tick confirma).
- **B. Vista no livro**: ordens grandes paradas (e, se houver, liquidações). [S] dá para ver ao vivo de graça; [S] não há histórico grátis do livro do spot, então só existe o que gravarmos daqui para a frente. [F] ordem no livro pode ser retirada antes de o preço chegar; a zona B é menos estável que a A.
- Proposta: a **% nasce só na família A** (tem histórico para medir). A família B entra primeiro só como desenho; ganha % depois de semanas de gravação local, medida do mesmo jeito.

## 2. Definições que têm que ser fixadas antes de olhar resultado
- **Zona existe** só depois de confirmada com candles fechados (um topo precisa de candles à direita). No histórico, a zona só pode ser usada a partir do candle em que seria conhecida. Senão é dado futuro.
- **"Buscou"**: a máxima (zona acima) ou a mínima (zona abaixo) de um candle alcança o preço da zona dentro do horizonte. Tocou, a zona sai do gráfico.
- **Horizonte**: fixo por tempo gráfico, contado em candles fechados (proposta inicial: 4 h no 5m, 24 h no 1h; o Cauan pode preferir outro, mas é um só por tempo gráfico).
- **Variante direcional** (a que serve para long/short): "toca a zona de cima **antes** de tocar a de baixo". Proponho mostrar esta quando houver zona dos dois lados, e a de horizonte quando houver de um lado só.

## 3. Modelo: simples e conferível
- [F] A variável que mais pesa é óbvia: **distância até a zona medida em volatilidade recente**. Zona perto é tocada quase sempre, com qualquer método.
- Por isso a régua de comparação é a **"% ingênua"**: a chance que um preço sem direção teria de tocar aquela distância naquele horizonte. A % da Foxy só vale algo se for **melhor que a ingênua fora da amostra**. Se não for, mostramos a ingênua e dizemos isso no relatório.
- Variáveis candidatas além da distância (poucas, todas de candle fechado): lado da zona em relação ao movimento recente, idade da zona, quantas vezes já foi quase tocada, hora do dia (UTC), tipo da zona. Para a B, mais tarde: tamanho no livro e há quanto tempo a ordem está lá.
- Forma: tabela por faixas ou regressão logística com essas poucas variáveis, **congelada** depois do treino. Nada de rede/modelo opaco: o Cauan tem que poder ver por que deu 70.

## 4. Como provar que a % é honesta
- **Fora da amostra, andando no tempo**: treina até o mês M, mede no M+1, avança. Nunca ajustar olhando o mês de teste. [S] 2 a 3 anos de 5m bastam para ter centenas de casos por faixa.
- **Tabela de calibração**: por faixa de % dita (0–10, …, 90–100), quantas vezes aconteceu de fato e com quantos casos. "Disse 70" tem que dar perto de 70.
- **Nota única** (erro quadrático médio da %) comparada com a da % ingênua. Critério de pronto proposto: calibração dentro de ±5 pontos nas faixas com casos suficientes **e** nota melhor que a ingênua em todos os anos testados, não só na média.
- [F] Casos de candles vizinhos são quase o mesmo caso; a margem de erro se calcula por dia, não por candle, senão parece mais certa do que é.
- **Na tela, sem texto de aviso**: a % arredondada de 5 em 5, com o número de casos que a sustenta ao lado. Faixa com poucos casos: não mostra % (omite, não chuta).
- **Depois de ligado**: gravar localmente cada % mostrada e o desfecho; uma página local com a tabela de calibração ao vivo. Se sair da margem, é fato visível para ele, não opinião nossa.
- [F] A % responde "toca dentro do horizonte". Não diz até onde vai depois nem se a operação paga; é só o que ela mede.

## 5. Conversa com VTX/SIGMA sem vazar a fórmula
- As zonas da família A e o modelo usam só conceito público e dado público: **não dependem de `indicators/`**. Podem ser um segundo módulo de overlay.
- Usar VTX/SIGMA como variável (ex.: zona coincide com nível; estado da faixa) é **experimento da v2**: só entra se melhorar a nota fora da amostra. Se entrar, essa variante vive em `indicators/` (fora do git) e a web só recebe zona + % pelo contrato genérico.
- Contrato: hoje só há linha, marca e frase. Zona é faixa de preço com número; [S] precisa de extensão pequena no contrato (Viga decide: campo novo ou linha com rótulo).

## 6. Dependências e perguntas
- **Tick**: histórico grátis de candles (quantos anos), se existe histórico de livro/liquidações, custo de gravar o livro local (D16 = zero).
- **Viga**: desenho de zona e onde roda o treino (script local, fora do navegador).
- **Para o Cauan (negócio)**: (1) quais zonas ele considera "liquidez" (lista da família A, livro, liquidações); (2) o horizonte que ele opera; (3) o módulo de liquidez e os coeficientes treinados podem ficar no repo público ou também ficam fora, como a D18?
- Ordem sugerida: definir zonas A → medir a % ingênua → tentar bater → só então desenhar a % na tela.
