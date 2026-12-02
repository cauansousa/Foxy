# Rodada 2: consolidado (Bússola, 02/dez)
Regra do Cauan: consenso + concordância da Lupa = aprovado por delegação. O que a Lupa marcou "fora de delegação" vai ao painel. Detalhe e critério de pronto na nota `Roadmap`.

## Aprovado por delegação
- M2b e M3 viram um milestone só: "M2b+M3 Indicador e leitura no gráfico ao vivo (só local)", em BTCUSDT, 5min e 60min.
- `web/` conhece só um contrato genérico (linhas com rótulo, marcas por candle, frases prontas); cola, parâmetros e frases ficam em `indicators/`, fora do git. Testes versionados usam um indicador falso.
- Proteção da fórmula (Lupa 1a a 1e): build falha se `indicators/` entrar; check-dist como segunda camada; tarefa zero na máquina do Cauan com a pasta presente; dev recusa `--host` com o indicador ligado; nenhum snapshot em `web/` vindo do módulo real; cortar os exemplos de frase do `pavio.md` antes de commitar esta pasta.
- Sai sem "confirmado": a tela diz "confirmação desligada nesta versão".
- Corte do dia 00:00 UTC como padrão provisório, parâmetro escrito ao lado dos níveis.
- Só candle fechado gera sinal e texto; buraco na série suspende sinais; "aquecendo" sem histórico mínimo.
- Teste de reprodução com históricos de tamanhos diferentes (página antiga x recém-carregada) dando o mesmo estado.
- M3 por frases fixas, sem LLM: só candle fechado, com a hora do candle, posição em termos neutros, teste local que gera todas as frases e reprova as proibidas. Nome original de nível só como rótulo, entre aspas.
- Relógio: deixa de ser pré-requisito; vira teste com relógio ±10 min provando que os candles fechados não mudam.
- M4b bloqueado (D15 e D16), com o gatilho de Windows corrigido: Windows mais custo confirmado dentro do teto.
- M5 adiado, pelo motivo do Tick (gráfico e oráculo são preços diferentes) e com os gatilhos da Lupa.

## Ficou com o Cauan (painel)
- Régua de confirmação no BTCUSDT: manter desligada, proporcional à amplitude (calibrada) ou percentual fixo.
- Corte do dia do VTX: 00:00 UTC ou 00:00 de São Paulo.
- Estatística do dia nas frases do M3: quer ou não.
- Sempre dele, mesmo com consenso: publicar gráfico ou indicador fora da máquina dele, e qualquer gasto.

## Recusado
- Atalho de link entre negociação e gráfico: exige o gráfico no build publicado (contra a D3; termos da Binance não lidos).
- LLM no M3, frase sobre candle em formação, rótulos de lado comprador/vendedor nas frases, 10min. Divergências resolvidas: Pavio x Tick sobre frase provisória (ficou o Tick); achado do relógio do Tick contestado pela Lupa (Tick e Viga fecham pelo teste). Nenhum prazo prometido.
