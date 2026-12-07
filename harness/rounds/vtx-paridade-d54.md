# #53: VTX conferido contra o Profit com o material da D54 (resumo, sem fórmula e sem números do Profit)

Pavio, 03/12/2026. Relatório completo, com números, fora do git: `indicators/paridade-d54.md`. Teste automático: `indicators/test/paridade-d54.test.ts` (roda com `FOXY_REQUIRE_PARITY=1 npm test`, lendo `d54/`, que é ignorado pelo git).

## Resultado
- **Índice e dólar: iguais.** Os 10 níveis e o valor de risco mostrados pelo Profit em 03/12 são iguais aos do nosso cálculo, a partir do dia anterior do diário do Profit. As distâncias de máxima e mínima do dia nas etiquetas também.
- **Níveis mais distantes (os dois últimos de cada lado), que antes vinham só da leitura do código do indicador: agora conferidos** contra o Profit, nos três ativos.
- **Bitcoin da B3: a estrutura é igual, mas o dia de referência não fechou ao número**: falta um trecho de candles (abaixo).
- Nenhuma linha do cálculo foi alterada.

## O que apareceu de novo
- **O indicador, no bitcoin do Profit, não usa o "dia" do diário do Profit** (o que vira no começo da noite). Duas evidências independentes nos prints indicam que ele vira o dia à meia-noite de Brasília, pela data do candle. É o mesmo corte que a nossa prova do M2a já usava.
- **Na Foxy, o dia do BTCUSDT vira às 00:00 UTC (D23), três horas antes disso.** Não é erro: foi escolha de produto feita quando não havia referência no Profit. Agora há, e a escolha volta ao Cauan (decisão no painel).

## Diferença de fonte x erro nosso
- Erro nosso: nenhum encontrado na função.
- Diferença de fonte: bitcoin da B3 e BTCUSDT da Binance são mercados diferentes (moeda, passo de preço, horário, rolagem); os níveis nunca terão os mesmos números. O que se prova é a função.
- Diferença de escolha: a hora da virada do dia no BTCUSDT (acima).

## O que continua aberto
- **Uma dúvida de arredondamento:** índice e dólar deste dia não separam as duas regras candidatas. O bitcoin pode separar, com o mesmo trecho de candles que falta.
- **Falta do Cauan:** os candles de 60 minutos do bitcoin da noite de 02/12 (pedido no painel). Com eles o dia de referência fecha ao número e, com sorte, a dúvida de arredondamento também.
- **Prévia do dia seguinte (achado 53.3 da Lupa):** o indicador do Cauan tem uma prévia que aparece no fim da tarde, e ela está ligada no gráfico dele. Não foi portada para a Foxy (já constava no M2a) e não sei como ela se comporta no bitcoin, que continua negociando à noite. Fato lido do código do indicador: a prévia tem rótulos próprios, diferentes dos níveis do dia. Não conferido: se os níveis do dia continuam na tela junto com ela até a meia-noite. O print pedido ao Cauan foi recusado (04/12): esse ponto fica só com a leitura do código, sem conferência em tela.
- **A #53 fica aberta** até os candles de 60 minutos chegarem (53.2).
- Cobertura: um dia, três ativos (mais um dia de índice e dólar no M2a).

## Fechamento (04/12/2026), com o que há
- Índice e dólar: **iguais**.
- Bitcoin da B3: **compatível, virada inferida.** A estrutura dos níveis é a mesma; a hora em que o indicador vira o dia (meia-noite de Brasília) foi deduzida de duas evidências dos prints, não conferida ao número. A decisão D55 (virada do dia na Foxy) se apoia nessa dedução.
- **Riscos abertos conhecidos:**
  1. O dia de referência do bitcoin não foi conferido ao número. Fecha com os candles de 60 minutos da noite de 02/12, que o Cauan aprovou mandar e ainda não chegaram. Se eles contrariarem a dedução, a D55 precisa ser revista.
  2. A dúvida de arredondamento continua sem decisão; o mesmo arquivo pode resolver.
  3. Prévia do dia seguinte (53.3): o indicador do Cauan tem uma prévia que liga no fim da tarde e está ativa no gráfico dele. Só foi lida no código do indicador, com confiança média; o print para conferir foi recusado. No bitcoin, que negocia à noite, o Profit mostra algo que a Foxy não tem. Não muda os níveis do dia.
  4. Cobertura: um dia no bitcoin.
- Se os candles chegarem, a tarefa reabre.
