# Revisão Lupa 3: #27 (D22, confirmação ligada) e #28 (D24, estatística do dia)

Lupa, 02/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem parâmetro do indicador, sem valor do Profit.

## Vereditos

| Entrega | Veredito |
|---|---|
| #27 confirmação do SIGMA no BTCUSDT | **Pronta.** A regra é a do porte do M2a, sem mudança. O efeito na tela depende da D29, que é do Cauan. |
| #28 estatística do dia nas frases | **Pronta.** Um detalhe (28.1). |
| Commit | **Nada destas duas tarefas vai para o git.** `git status` está limpo; `indicators/` e o relatório do M2a seguem ignorados. Só o README da web está velho (W1). |

## O que eu rodei (fato)

- `indicators`: `FOXY_REQUIRE_PARITY=1 npm test` = 424 passam e 2 falhas esperadas (os mesmos dois pontos cegos do M2a); `tsc --noEmit` limpo. `web`: 215 passam; `tsc --noEmit` limpo.
- O arquivo da conta do SIGMA não foi tocado desde a manhã (data do arquivo anterior à D22). A tarefa mudou só a cola, as frases e o teste. Ou seja: nenhuma régua nova foi escrita.
- Sonda minha, fora do repo, com série inventada: 6.000 comparações entre página curta e página longa terminando no mesmo candle (10 tamanhos de 52 a 900 candles, 200 instantes, três tamanhos de passo de preço). **Nenhuma marca e nenhuma frase diferente.** A curta mostra o mesmo ou menos, nunca outra coisa.
- Cópia em `Foxy-dados`: `src/` e `test/` idênticos aos da pasta de trabalho agora.

Não rodei: a tela no navegador. Não reli o bytecode; sobre ele só tenho o relato do Pavio.

## #27: confirmação

**A regra é a do original? Sim, até onde dá para provar, e o limite está escrito.**
- Fato: a conta é a mesma que passou nas provas cegas do M2a; nada foi inventado nem calibrado para o bitcoin.
- Fato: o ramo da regra que o BTCUSDT usa é o que **nunca** teve evidência do Profit (ponto cego conhecido do M2a). O ramo provado em prova cega é o outro. O relatório diz isso sem enfeitar.
- Suposição que continua: a leitura das comparações foi "por eliminação" no bytecode. É melhor que analogia, mas é leitura de uma pessoa só, e nenhum caso de igualdade exata apareceu nos dados.

**26.1 (reprodução com confirmação ligada): resolvido.** O desenho é o certo: a página só mostra e só conta confirmação depois da primeira saída da faixa que ela viu inteira. Conferi a lógica linha a linha: dali em diante a memória da confirmação é igual em qualquer página. O caso montado (sinal pendente mais velho que a página curta) existe no teste e a curta omite, não inventa. Com o histórico do M1 (500 candles) a omissão não apareceu nenhuma vez em 960 páginas testadas.

**27.1 IMPORTANTE, já no painel (D29): no BTCUSDT a marca de confirmação quase não carrega informação.** Na minha sonda (série inventada, com o passo de preço da Binance), **todas** as 402 saídas da faixa confirmaram no candle seguinte na conta; 280 aparecem como marca, e as outras só não aparecem porque outra etiqueta ocupou o mesmo candle. Cenário: o Cauan lê "confirmado" com o peso que a palavra tem no Profit dele, onde a distância é relevante; aqui ela vale centavos. O Pavio perguntou certo e não escolheu por ele. Minha posição sobre as opções: "fica assim" e "desligar" são a regra dele; **"usar o passo do bitcoin do Profit" é régua nova** (o indicador passaria a ignorar o passo real do ativo) e só vale se ele escolher sabendo disso. Não entra por delegação.

**27.2 DETALHE:** página curta que omite confirmação não diz que omitiu. Com 500 candles não acontece na prática; não peço aviso.

## #28: estatística do dia

- **Só fatos passados em candles fechados: cumprido.** Li as seis frases: todas são contagem ("ficou", "saiu", "houve", "alcançou"), nenhuma diz o que a contagem indica. O candle em formação não muda nenhuma frase (teste existente, e conferi no código que a contagem percorre só os fechados).
- **Cobertas pelo teste de frases: cumprido.** O gerador inclui todas as variantes novas; o teste "tudo que a cola emite está no catálogo" passa, e na minha sonda as seis frases de estatística saíram de fato.
- Se a página não tem o dia desde o primeiro candle, a estatística some inteira; a de confirmações some também quando o sinal pendente do começo do dia é desconhecido. Duas páginas nunca mostram contagens diferentes (sonda acima).
- "confirmado" saiu da lista de proibidas: coerente com a D22 respondida. "hoje", "agora", futuro e imperativos continuam barrados.

**28.1 DETALHE: a contagem de confirmações do dia pode ser maior que o número de marcas de confirmação no gráfico.** O gráfico mostra uma etiqueta por candle (a última); a frase conta todas. Cenário: o Cauan conta as marcas do dia, vê menos do que a frase diz e conclui que há erro. Não é erro, mas as duas coisas deveriam contar igual ou o README dizer a diferença. Decisão dele.

**28.2 DETALHE (o mesmo 26.3):** "no dia" é o dia do corte (D23), que começa às 21h de São Paulo. A estatística zera nessa hora, não à meia-noite dele.

## Web

**W1 DETALHE:** `web/README.md` ainda descreve os avisos fixos da tela e "confirmação desligada". Os avisos saíram no d77eb84 e a confirmação está ligada. É o único arquivo versionado que ficou velho; corrigir é o único commit que estas tarefas justificam.

**W2 IMPORTANTE, fora do escopo das duas tarefas, mas mudou desde a revisão 2 (commit 61c7246):** o servidor de dev agora aceita ser acessado por nomes do Tailscale. É o caso do meu 25.3: a trava de `--host` não enxerga túnel. Com a chave dos indicadores ligada, quem alcança esse endereço baixa o fonte da fórmula.
- `tailscale serve` (só os aparelhos da rede dele): aceitável, é escolha do Cauan. Vale lembrar que aparelho ou pessoa convidada para a rede dele também alcança.
- **`tailscale funnel` no lugar de `serve`: publica na internet, com o mesmo nome de host que a configuração agora aceita.** Um comando trocado e a D18 cai. O código não tem como barrar; fica como regra de uso escrita: com a chave ligada, nunca `funnel`.

## Limites que continuam

Nada aqui é conferível contra o Profit (lá não existe esse ativo). Os testes provam consistência interna, não que a marca "está certa". `indicators/` segue sem histórico (D19); a cópia é manual.
