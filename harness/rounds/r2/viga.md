# Rodada 2: posição da Viga (arquitetura)
Recomendo: M2b e M3 feitos juntos, por um contrato genérico; M5 adiado, com um atalho de link se quiserem algo já.

## M2b: ligar web/ a indicators/ sem versionar a fórmula (esforço médio, menor que o M1)
- **Contrato genérico em web/ (versionado):** web/ só conhece "linhas horizontais com rótulo", "marcadores por candle" e "frases de leitura". Nenhum nome de parâmetro, nível ou regra do indicador aparece em web/.
- **Cola dentro de indicators/ (ignorado pelo git):** um arquivo de entrada lá converte o candle da web (texto decimal) e devolve o contrato genérico. Resolve também o 13.8 (tipo `Candle` duplicado): a conversão fica num lugar só.
- **Carga:** `import.meta.glob` apontando para esse arquivo, dentro de `if (import.meta.env.DEV)` e de uma chave `VITE_INDICATORS=1`. Fato: glob sem arquivo devolve objeto vazio, então build e CI não quebram sem a pasta, e o `tsc` não segue glob (o typecheck da web não passa a depender de indicators/). Sem a pasta, a tela mostra "indicador não instalado".
- **Fato:** `web/vite.config.ts` hoje só deixa o servidor de dev ler `web/` e `shared/`; precisa liberar `indicators/` (só afeta dev).
- **Suposição a testar na tarefa zero do M2b:** que o build descarta o glob atrás do `DEV`. Se sobrar um pedaço no `dist`, troco por plugin do Vite que só existe em `serve`.
- **check-dist barra, sem chave de escape:** os nomes dos dois indicadores (sem diferenciar maiúsculas) e uma frase-sentinela exportada pela cola. Também falha se existir `.map` no `dist`. Isso protege o caso real de risco: build feito na máquina do Cauan, onde a pasta existe.
- **Testes versionados** usam um indicador falso e bobo (uma linha no último fechamento), para o CI cobrir desenho e carga sem a fórmula. A paridade continua em indicators/, só local.
- **Onde roda:** main thread. Recalcula quando um candle fecha; no candle em formação, no máximo uma vez por atualização (cerca de 2 s). Suposição: 500 candles custam pouco (não medi). Como a entrada é função pura, mover para worker depois não muda o contrato; só faço se a medição pedir.
- **Riscos:** (1) 13.10: distância de confirmação e corte do dia em 24h entram como parâmetros da cola; enquanto não houver decisão, a tela mostra níveis e estado, sem o rótulo "confirmado", e uma faixa fixa "não são os níveis do Profit". (2) 13.9: indicators/ segue sem cópia; `git clean -fdx` apaga tudo. (3) Histórico, respondido pelo Pavio: 500 candles + 3 diários bastam se o corte do dia for 00:00 UTC (o diário da Binance). Com corte em São Paulo, o diário teria que ser montado do intradiário e os 500 de 5min nem sempre cobrem o dia anterior; aí o M2b carrega mais histórico ou monta pelos de 60min.
- **Consenso com o Pavio:** ele aceita o contrato (função pura que recebe a série inteira, com o candle em formação marcado como provisório) e pede o mesmo que eu: build publicado nunca embute o módulo real, com teste que falhe se embutir. Os avisos fixos ("não é recomendação", "não são os níveis do Profit") ficam em web/, para não dependerem da pasta existir.

## M3: leitura assistida (esforço pequeno, se vier junto do M2b)
- Frases em português geradas por função pura a partir do estado do indicador, sem serviço e sem LLM. LLM custaria dinheiro (D16), mandaria dado para fora e não é testável; ninguém justificou.
- As frases moram em indicators/, porque o texto descreve a regra e vazaria a fórmula se ficasse em web/. A web só exibe a lista e a hora do candle a que ela se refere.
- Mesma trava do 13.10: nenhuma frase com "confirmado" até a decisão.

## M5: gráfico ligado à negociação (recomendo adiar)
- **Fato:** a spec liquida pelo preço do oráculo; o gráfico é Binance BTCUSDT em USDT e roda fora dos provedores de carteira. Não verifiquei qual fonte o oráculo do mercado de bitcoin usa.
- Linha de posição ou de liquidação sobre candle de outra fonte mostra um preço que não é o que liquida. Para fazer certo, o gráfico teria que desenhar o preço do oráculo, o que exige histórico do oráculo (não existe) e mexer em engine/. Esforço grande.
- **Alternativa mais simples (esforço mínimo):** só um link entre a tela de negociação e `/grafico`, abrindo em outra aba, sem estado compartilhado e sem nada de posição no gráfico. Só vale se o gráfico entrar no build, o que hoje a D3 não pede.
- Proposta: M5 formalmente adiado, com o motivo "falta série histórica do preço de liquidação".

## M4b (uma linha, não é minha parte)
Exige serviço próprio e fonte paga; pela D15/D16 fica bloqueado. O adaptador atual já aceita outra fonte sem refazer a tela.
