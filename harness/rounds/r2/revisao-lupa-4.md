# Revisão Lupa 4: #32 (F3, toda confirmação contada aparece como marca)

Lupa, 02/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem parâmetro do indicador, sem valor do Profit.

## Veredito: **Pronta.**

Fecha o meu achado 28.1. Em `web/` pode commitar `src/overlay/contract.ts` e `src/overlay/run.test.ts`, por nome. O resto da tarefa está em `indicators/`, que não vai para o git.

## O que eu rodei (fato)

- `indicators`: `FOXY_REQUIRE_PARITY=1 npm test` = 426 passam e 2 falhas esperadas (as mesmas do M2a); `tsc --noEmit` limpo.
- `web`: 216 passam; `tsc --noEmit` limpo; build padrão conclui e o `check-dist` aprova.
- Cópia em `Foxy-dados`: `src/` e `test/` idênticos aos da pasta de trabalho agora.

Não rodei: a tela no navegador. O Pavio também não. Ver 32.1.

## Critérios

| Critério | Estado |
|---|---|
| Toda confirmação contada na frase do dia aparece como marca | **Cumprido.** Conferi no código, não só no teste: a frase de confirmações só sai quando todo candle do dia já pode levar marca e o sinal pendente é conhecido desde o começo do dia; nessas condições cada confirmação contada gera uma marca. O mesmo vale agora para a frase de saídas da faixa. O teste novo compara frase e marcas em centenas de instantes, com dois tamanhos de passo de preço, e exige que o caso de candle dividido apareça de fato. |
| Nada de régua nova | **Cumprido.** O arquivo da conta do SIGMA não é alterado desde a manhã. Mudou só a cola: quais etiquetas viram marca, não quando a confirmação acontece. |
| Paridade M2a intacta | **Cumprido.** O teste de paridade e a regra de etiqueta visível usada nele não foram tocados; mesmo resultado, mesmos dois pontos cegos. |
| Nada da fórmula em `web/` | **Cumprido.** O diff de `web/` é um comentário no contrato e um teste com rótulos inventados ("primeira", "segunda", "depois"). Nenhum nome, parâmetro ou saída do módulo real. |

## Achados

**32.1 DETALHE: o desenho de duas marcas no mesmo candle nunca foi visto na tela.** O teste da web prova que as duas chegam ao gráfico, na ordem; não prova que ficam legíveis. Cenário: confirmação e outra etiqueta do mesmo lado empilham e uma cobre a outra, e o Cauan volta a contar menos marcas do que a frase diz. Só ele (ou alguém com a tela aberta) confere. Não segura a entrega.

**32.2 DETALHE, para o Cauan saber: a tela agora mostra mais do que o Profit mostraria.** No Profit, pelo que o M2a inferiu dos prints, cada candle fica com uma etiqueta só. Aqui, quando a confirmação divide o candle com outra etiqueta, saem as duas. A regra do indicador é a mesma; a diferença é só de exibição, e foi escolhida para a contagem bater. Se ele preferir a tela igual à do Profit, a alternativa é a frase contar só o que está visível.

**32.3 DETALHE: a frase de saídas da faixa agora some em página com pouco histórico antes do começo do dia** (antes saía um pouco mais cedo). Com o histórico do M1 não muda nada na prática. Coerente com a regra já aceita: a página curta mostra menos, nunca diferente.

## Continua valendo

A D29 segue pendente: com o passo de preço da Binance quase toda saída confirma no candle seguinte, e esta tarefa torna isso mais visível, porque nenhuma confirmação fica mais escondida. Não é defeito desta entrega; é o motivo de a D29 existir.

Fora do escopo: `harness/tools/` aparece como não rastreado no `git status` (trabalho do Tick na #33). Não revisei.
