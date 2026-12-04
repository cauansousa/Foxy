# M6.3 % direcional v0: relatório (sem fórmula e sem números do modelo, D36)

Pavio, 02/dez/2026. O relatório completo, com números, fica fora do git (`indicators/liq/relatorio-v0.md`).

## Resultado: não passou
A % com todas as variáveis disponíveis hoje (candles e o estado do VTX/SIGMA) **não ganhou da base** (o que só distância e volatilidade dão). A diferença é zero dentro da margem de erro, e em um dos anos de teste foi pior que a base. Pela regra B2, **nenhuma % vai para a tela**.

## O que foi feito (fato)
- Definições (zonas, prazo, desfecho, variáveis, critérios) escritas e travadas com hash **antes** de baixar os dados; hash em `harness/rounds/m6-3-definicoes.sha256` e no log do painel.
- Dados: candles de 5 minutos do BTCUSDT spot, arquivos públicos da Binance, jan/2022 a mai/2026. Gasto zero.
- Definição única (B1): qual das duas zonas, a de cima ou a de baixo, é tocada primeiro, dentro de um prazo fixo.
- Base medida no próprio passado, nas mesmas janelas (I1). Treino andando mês a mês, com intervalo do tamanho do prazo entre treino e teste (I3).
- N conta episódios independentes, não candles (I4); margem de erro por dia.
- Zonas montadas só com o que existia até cada candle; teste automático de "não usa o futuro" e de página curta igual à longa (I5). Duas zonas no mesmo candle: descartado e contado (fração muito pequena).
- Um código só para estudo e tela (I3).
- **Trecho final (jun–nov/2026) não foi aberto**: o resultado já era "não passou" sem ele; fica guardado para a próxima versão.
- Não mexi nas definições depois de ver o resultado.

## O que o resultado diz e não diz
- Diz: nestas zonas, qual é tocada primeiro depende quase só de qual está mais perto. A base é bem calibrada, mas é geometria, não vantagem.
- Não diz que VTX/SIGMA não servem para operar: mede só esta pergunta, com estas zonas.
- Limite: as zonas da v0 são tiradas de candles, não do livro de ordens (que é a liquidez da D35). O livro não tem histórico; o gravador começou em 02/dez.
- Desvio do B1, declarado antes: caso sem desfecho no prazo ficou fora da nota (com dois lados não há "não buscou" neutro); a fração é pequena e está no relatório completo.

## Próximo passo proposto (v1, nova trava antes de medir)
1. Variáveis com histórico longo ainda não usadas: profundidade agregada dos futuros, open interest e funding (fontes gratuitas levantadas pelo Tick; não baixei).
2. Zonas e variáveis do livro spot quando houver semanas gravadas.
3. O trecho final continua fechado para essa medição.

## Como conferir
`cd indicators && npm test` (testes do módulo em série inventada); `node liq/study.ts` refaz o estudo no trecho de desenvolvimento (precisa dos arquivos de candles em `indicators/liq/data/dev`, fora do git).

---

# M6.3 % direcional v1 (mais variáveis, D37): não passou

Pavio, 02/dez/2026. Relatório completo, com números, fora do git (`indicators/liq/relatorio-v1.md`).

## Resultado
Com as variáveis novas a % **não ganhou da base e ficou pior que ela**, com margem de erro que não inclui o zero. Nenhuma % vai para a tela (B2). O trecho final (jun–nov/2026) **continua fechado**.

## O que entrou (famílias, sem fórmula)
Fluxo agressor do spot e do perpétuo, volume, basis perpétuo x spot, funding, open interest e razão de comprados/vendidos, somados às variáveis da v0 (candles e estado do VTX/SIGMA). Liquidações ficaram de fora (amostra). Open interest entrou com histórico longo: os arquivos diários públicos cobrem o período todo, não só 30 dias.

## Como foi medido (fato)
- Definições e variáveis novas travadas com hash **antes** de baixar os dados novos (segunda linha de `harness/rounds/m6-3-definicoes.sha256` e log do painel). As colunas de fluxo que já estavam no disco não tinham sido lidas.
- Mesma régua da v0: definição única (B1), base medida nas mesmas janelas e nos mesmos casos (I1), N em episódios (I4), treino andando no tempo com intervalo (I3), mesmos critérios e mesma semente.
- Sem escolha depois de ver: nenhuma variável foi tirada nem parâmetro ajustado.
- Dados: só arquivos públicos do host de arquivos estáticos da Binance, um por vez com espera, parada prevista em bloqueio; não usa a API do gravador nem a do gráfico (I9). Nenhum bloqueio, nenhum arquivo faltando.
- Uma das colunas vem vazia em cerca de um quinto do período; pela regra travada esses casos saíram (quase todos do treino), e isso está contado no relatório completo.

## O que diz e não diz
- Diz: com dado público gratuito de histórico longo, em modelo simples, nada acrescenta à distância para prever qual zona é tocada primeiro; as variáveis novas mudam de comportamento de um ano para outro.
- Não diz que fluxo, funding ou open interest são inúteis para operar.
- São duas tentativas no mesmo trecho de desenvolvimento. Insistir com os mesmos dados aumenta a chance de acerto por acaso.

## Proposta
Não fazer outra versão com dado antigo. A informação ainda não testada é o livro spot (a liquidez da D35), gravado desde 02/dez: esperar semanas de gravação, travar definições novas com as zonas tiradas do livro e medir com a mesma régua, em tempo futuro.
