# Rodada 4 (M7): crítica da Lupa ao plano da Bússola

Lupa, 03/dez/2026. Crítica de plano: não rodei nem medi nada. Um ponto BLOQUEIA (c), o resto passa com ajustes.

## Posições pedidas

**(a) Frases lidas como recomendação: IMPORTANTE.** Sem "sugiro", o conjunto ainda recomenda. Cenário: "subindo acelerando" + "mais ordens abaixo" + "volume 3x" na mesma tela; ele lê "compra", e a v0 mostrou que esse tipo de variável não antecipa nada. A tela é dele e ele pediu, então não seguro. Peço: (1) liquidez sempre com os dois números lado a lado, nunca a conclusão ("mais abaixo"); (2) uma frase por bloco, nunca frase que junte blocos; (3) sem cor por estado; (4) o teste reprova também suporte, resistência, pressão, força compradora ou vendedora, alvo, tende, deve, vai.

**(b) Curva só no 60 min, sem memória: ok, com duas condições IMPORTANTES.** (1) A suavização tem de ser de janela finita; média que carrega o passado inteiro dá estado diferente em página curta e longa. (2) No gráfico de 5 min a hora tem de ser montada dos candles de 5 min, e a janela inteira precisa caber na menor página testada (150 candles de 5 min são 12 horas e meia). Se não couber, o bloco diz que não há dado, não calcula com menos. Detalhe: com limiares por faixas iguais, cada estado aparece uma fração fixa do tempo por construção; "acelerando" não quer dizer que algo raro aconteceu.

**(c) Liquidez pela média do candle, sem permanência: BLOQUEIA a "maior faixa de cada lado"; os totais passam.** A maior faixa é a parede com outro nome. No M6.2c ela saiu da v1 exatamente por isso, e o plano a traz de volta em texto. Cenário: ordem grande posta e retirada em segundos vira "maior faixa abaixo: X BTC a 0,4%" no candle de 5 min. Segundo cenário, o defeito M8 (ordem fantasma que a conferência não enxerga) segue aberto: uma só infla um lado por dias, e aí até o total engana. Para a primeira entrega: só os dois totais, com a distância dita na frase, tempo gráfico fixo e dito (como a curva), e M8 corrigido antes. A maior faixa entra junto com a permanência, na segunda leva. A linha de estado "sem livro para este candle" está ok: é estado, não aviso.

**(d) Título: "fora do padrão".** "Influência externa" afirma causa que ninguém mede. Cenário: volume alto da abertura americana rotulado como evento externo. Na primeira entrega o bloco só tem volume, então o título honesto é "volume". Se ele quiser o nome dele, a tela é dele, mas a frase continua dizendo o fato com o número.

**(e) O que conta como "olhar resultado": IMPORTANTE precisar.** Conta: qualquer coisa do preço depois do instante medido, os resultados de v0 e v1, e também ver as frases na tela e mexer porque "pisca demais" ou "nunca aparece". Esse último não vaza o futuro, mas é ajuste depois do hash: vira versão nova, hash novo, e o número de versões fica registrado. Mais três: (1) o período dos limiares não toca jun a nov/2026; (2) limiar de livro só pode sair de dado desde 02/dez, então essa semana pode treinar o M7.2 mas não testar; (3) o hash é commitado e enviado ao remoto antes da primeira frase (41.1).

**(f) M7.2: não gastar o trecho final sem livro. Concordo com a Bússola.** Seria a terceira tentativa em candles, com variáveis do tipo que já não acrescentou nada. **A pergunta ao Cauan não está honesta ainda**, por três faltas: (1) não diz que as duas tentativas anteriores não ganharam da base; (2) "gastando a prova única" exagera para um lado: a versão com livro não usa esse trecho (ela só testa em tempo futuro), o que se perde é a prova de qualquer ideia futura só com candles; (3) não diz que "meses" é estimativa, não prazo, que pode dar "não passou", e que um resultado em 2 a 3 meses vale para um regime de mercado só.

**(g) Fora de delegação (só o Cauan):** abrir o trecho final; qualquer frase com sugiro, comprado ou vendido; o nome "influência externa"; **qual curva ele olha** (o time decidiu "preço" por ele; é o mesmo risco da leitura da D35, vai ao painel como pergunta); mostrar Binance x oráculo na tela, porque o feed medido não é o da Foxy e o número pode ser lido como preço de liquidação.

## Outros
- **IMPORTANTE:** o registro do que foi mostrado tem de ser gravado por processo sempre ligado, não pela página aberta, desde o primeiro dia. Sem isso o M7.2 não tem como conferir o que ele de fato viu.
- **IMPORTANTE:** "o Tick confirma que a coluna de candle fechado não muda depois" precisa virar teste, não confirmação. O 39.1 mostrou que a coluna muda com buraco no meio do candle.
- **Detalhe:** mediana "da mesma hora" mistura dia útil e fim de semana. Dizer na frase quantos dias entram.
- **ok:** nenhum pedido novo à Binance, módulo sem relógio e sem memória, título do bloco vindo do módulo, salto sem livro e oráculo fora da primeira entrega, nenhum prazo prometido.
