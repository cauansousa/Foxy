# Rodada 2: Lupa (crítica e risco)
Fato = li no código ou nos arquivos da rodada. Não rodei nada novo. Nada aqui toca `contracts/`, `engine/` ou o `Exchange`.

**Fora de delegação (só o Cauan decide, mesmo com consenso):** qualquer régua de confirmação que não seja a original, publicar gráfico ou indicador fora da máquina dele, e gasto. O resto abaixo pode seguir com as condições.

## 1. M2b sem vazar a fórmula: CONCORDO COM CONDIÇÃO (5)
- **a. O check-dist por nome e frase-sentinela não basta (IMPORTANTE).** Cenário: o build embute a conta, o minificador descarta a sentinela que ninguém usa e os nomes dos indicadores nem aparecem no pacote; o check passa e a fórmula vai no `dist`. Condição: barrar na origem, com um plugin que faz o `vite build` falhar se qualquer módulo de `indicators/` entrar no grafo. O check-dist fica como segunda camada.
- **b. Tarefa zero feita na máquina do Cauan, com a pasta presente.** No CI a pasta não existe e o teste passa sempre; só o build local prova que o glob some.
- **c. Servidor de dev só em localhost (IMPORTANTE).** Liberar `indicators/` no `vite.config` faz o servidor entregar o fonte da fórmula por HTTP. Cenário: `vite --host` numa rede de café e qualquer um na rede baixa o arquivo. Condição: recusar subir com `--host` quando `VITE_INDICATORS=1`.
- **d. Nenhum teste de snapshot nem fixture em `web/` gerado pelo módulo real.** Um snapshot grava a saída do indicador em arquivo versionável.
- **e. Antes de commitar `harness/rounds/r2/`:** o `pavio.md` descreve em frases de exemplo como o estado e a força são decididos. Não tem número, mas é o desenho da regra, e a D18 diz "deixa fora". Cortar os exemplos ou perguntar ao Cauan; sem resposta, cortar.
- Bom como está: contrato genérico em `web/`, cola e frases em `indicators/`, indicador falso nos testes, falha se houver `.map`, sem chave de escape, avisos fixos em `web/`.
## 2. Padrões que saem sem o Cauan escolher
- **Sem "confirmado" até ele decidir: CONCORDO COM CONDIÇÃO.** A tela diz "confirmação desligada nesta versão"; sem isso, a ausência é lida como "não confirmou". A opção de distância proporcional calibrada é um indicador novo, não o dele: não entra por delegação.
- **Corte 00:00 UTC: CONCORDO COM CONDIÇÃO.** Fica como parâmetro, com o horário do corte escrito ao lado dos níveis, e vai ao painel como decisão aberta. Em mercado 24h qualquer corte é arbitrário; este ao menos confere com a Binance.
- **5min e 60min: CONCORDO.**
- **Nomes de níveis que citam compra e venda: CONCORDO COM CONDIÇÃO.** Nome original só como rótulo da linha, entre aspas, vindo de `indicators/`. As frases do M3 usam posição neutra e não esses nomes. Vale enquanto a D3 valer: se uma tela ou print sair da máquina dele, vira sinal para terceiros, e o M4a mostra que isso muda até a classificação na B3.
- **Não levantado por ninguém (IMPORTANTE):** o estado do indicador depende de onde o histórico começa. Cenário: a página aberta há horas tem mais candles que uma recém-carregada, e as duas mostram estados diferentes no mesmo instante. O teste de reprodução do Tick (item 7) tem que comparar exatamente esse caso, e não "o mesmo conjunto de candles".
- **Buraco na série suspende sinais (Tick item 4): CONCORDO**, e vira critério de pronto.
## 3. M3 por frases fixas: CONCORDO COM CONDIÇÃO (3)
- Sem LLM: concordo, pelos três motivos da Viga.
- **a. Lista de palavras proibidas é fraca como única trava.** Condição: teste que gera todas as frases possíveis e reprova futuro, imperativo, "comprar", "vender", "sinal de", "confirmado" (até a decisão) e as da lista do Pavio. Esse teste só roda local, porque as frases ficam fora do git: verde no CI não diz nada sobre o M3.
- **b. Pavio e Tick divergem e eu fico com o Tick.** O Pavio propõe frase "se o candle fechasse agora"; o Tick diz que texto só muda no fechamento. Frase sobre candle aberto aparece e some. Padrão: o M3 fala só de candle fechado; o provisório fica no desenho.
- **c. Rótulos "comprador" e "vendedor" e a frase de "tocou o nível N vezes e fechou acima"** leem como chamada e como previsão implícita. Padrão: descrever posição; estatística do dia fica fora até o Cauan pedir.
- Toda frase leva a hora do candle; com dado atrasado, nada de "agora" (Tick item 5): concordo.
## 4. Relógio da máquina (Tick item 6): NÃO É PRÉ-REQUISITO como descrito
Fato, lido em `web/src/marketdata/binance.ts` no commit do M1: o histórico marca como "em formação" a última linha da resposta e como fechadas as anteriores; o relógio local não entra nessa decisão. O achado está desatualizado ou errado. O relógio só afeta a contagem regressiva, o aviso de "atrasado" e a escolha de quanto repreencher. **Condição:** trocar o pré-requisito por um teste com relógio adiantado e atrasado em 10 minutos provando que o conjunto de candles fechados não muda. Tick e Viga fecham isso entre eles antes de alguém gastar tempo "corrigindo".

## 5. M4b bloqueado e M5 adiado
- **M4b bloqueado: CONCORDO COM CONDIÇÃO.** Motivo certo (D15 e D16; a licença não é o bloqueio). Ajuste num gatilho: máquina Windows sozinha não reabre, porque o preço da rota Windows é desconhecido; o gatilho é Windows mais custo confirmado dentro do teto.
- **M5 adiado: CONCORDO.** O motivo completo é o do Tick (três diferenças entre gráfico e oráculo, medição antes de qualquer tela), não só "falta série histórica". Acrescento aos gatilhos os limites conhecidos: contratos sem auditoria externa, keeper que não atende saídas, tela nunca testada com carteira real.
- **Atalho do link entre negociação e gráfico: BLOQUEIO.** Exige o gráfico no build publicado: termos da Binance não lidos e contra a D3.

## Bom para seguir já
M2b e M3 juntos pelo contrato genérico, só local, com as condições 1a a 1e como critério de pronto. Nenhum prazo foi prometido e nenhum deve ser.
