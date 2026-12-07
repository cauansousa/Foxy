# Rodada 5 (#80): revisão do relatório de precisão antes de ir para o Cauan

Lupa, 04/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem parâmetro do indicador, sem valor do Profit e sem número de resultado: os números ficam no relatório privado.

## Veredito: **pode ir para o Cauan, com dois ajustes de texto (T1 e T2). Não peço versão 2 agora.**

## O que eu conferi (fato)
- **Ordem respeitada.** O hash foi commitado e enviado antes da rodada (o resultado bruto registra o commit e a hora, posterior). Os quatro arquivos travados continuam batendo com o hash: nada foi mexido depois de ver número. Houve uma rodada só.
- **Reproduzi um bloco inteiro.** Refiz as 24 linhas do bitcoin em 60 min com o código travado e os mesmos dados: resultado idêntico ao gravado, campo a campo.
- **Refiz operações à mão.** Para 400 operações de uma linha, recalculei com conta minha a condição do sinal, a distância do stop, a saída e o custo: nenhuma divergência.
- **As 96 linhas estão no resultado, na ordem da lista.** 48 medidas, 48 como "amostra insuficiente" sem número.
- **Cada afirmação do resumo confere com o resultado bruto:** quantas linhas incluem o zero antes do custo, quais ficam fora, que todas ficam negativas depois do custo e quais ainda incluem o zero, as faixas de taxa de acerto, de expectativa e de custo, e o máximo de operações em WIN e WDO.
- O script que monta as tabelas só formata.
- Nenhum arquivo versionável novo traz número, regra ou dado do Profit. O relatório e o resultado estão em `indicators/`.

## O defeito da base A: o Pavio está certo, e a falha é também minha
- **O que é:** a base "ao acaso" foi pareada por dia e faixa de hora. Isso inclui entradas anteriores ao sinal, e o sinal só existe porque o preço andou naquela faixa. A base sai favorecida nos eventos a favor do movimento e prejudicada nos eventos contra. Além disso o custo, medido em R, não se cancela na diferença, porque a volatilidade no instante do sinal é diferente da média da faixa.
- **Minha parte:** antes da rodada eu aceitei essa base e escrevi que era melhor que sorteio. Não vi o viés de seleção. Também escrevi que o custo se cancelaria na diferença; não se cancela.
- **O Pavio fez o certo:** viu depois de rodar, não mexeu em nada, declarou na frente e tirou a coluna das conclusões.
- **A coluna "diferente da base A" não vale como comparação com o acaso.** Ela fica no relatório porque era a regra travada, com o aviso que já tem.

## Por que a versão 1 basta
- A regra de saída principal é simétrica (stop e alvo à mesma distância). Com ela, uma entrada sem vantagem tem expectativa perto de zero antes do custo. As bases B e C, tomadas no mesmo instante do sinal e sem o defeito, confirmam: ficam perto de zero.
- Então comparar a expectativa de cada linha com zero, com o intervalo dela, é uma comparação válida com o acaso para esta regra. É o que o resumo faz.
- A conclusão não depende de sutileza: antes do custo nenhuma linha se separa do zero além do que a sorte explica em 48 comparações; depois do custo todas ficam negativas. Uma base corrigida não mudaria isso.
- Rodar uma versão 2 só para trocar a base seria uma segunda olhada no mesmo dado sem pergunta nova. **Versão 2 só se o Cauan responder à D81** (ainda pendente): aí entram a regra de saída dele e a base corrigida, com hash novo antes.

## Ajustes de texto antes de publicar

**T1 (necessário): a frase "depois do custo, todos ficam negativos" precisa dizer de quem é a culpa.** Cenário: o Cauan lê "o meu indicador perde dinheiro". O que a medição mostra é outra coisa: com esta regra de saída e esta taxa, **qualquer entrada perde, inclusive ao acaso**, porque no gráfico de 5 min o custo é quase do tamanho do stop. O achado sobre o sinal é o de antes do custo: não se separou do zero. Pôr as duas ideias na mesma frase, no resumo de uma página.

**T2 (necessário): como publicar.** O relatório tem detalhe da regra do indicador e material derivado do Profit. Vai para o Cauan por caminho privado. Nada de link aberto, nada no repositório, nenhum trecho com número em nota do painel.

**Sugestões (não seguram):**
- Na versão para ele, levar as colunas da base A para um apêndice, com o aviso no topo. Na tabela principal elas ocupam metade da largura e não devem ser lidas.
- A taxa usada no custo segue "não reconferida". O relatório já diz. Se o Tick conferir, troca-se a frase.
- Dizer uma vez, perto do resumo, que a regra de saída é convenção nossa e que a pergunta sobre a dele está aberta no painel (D81).

## O que o relatório faz bem
- Separa fato de não conferido em cada item da fidelidade, inclusive a virada do dia inferida e o ponto sem conferência.
- Não destaca linha, diz quantas pareceriam diferentes por sorte e diz que entrada e confirmação são quase o mesmo movimento.
- WIN e WDO sem número, como combinado, e diz o que seria preciso para medir.
- % direcional: "não passou", sem enfeite. Sombra: placar vazio, com a régua. Declara a frase que saiu com a marca bloqueada.
- A seção "o que esta medição não diz" está do tamanho certo.

## Limites desta revisão
- Reproduzi o bloco de 60 min, não o de 5 min (mesmo código; o de 5 min eu só conferi contra o resultado bruto).
- Não reli a prova de fidelidade da parte 1; ela já foi revista nas rodadas anteriores e o texto bate com o que consta lá.
- A parte de WIN e WDO usa o porte direto do indicador, não o código da tela. Como não saiu número, não pesa.
