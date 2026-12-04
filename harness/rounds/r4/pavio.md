# Rodada 4 (M7): posição do Pavio — regra do leitor e medição do "sugiro"

**[F]** fato verificado, **[S]** suposição. Sem fórmula nem número do indicador.

## 1. Curva em 5 estados
- [S] "Curva" = o preço de fechamento suavizado, não o candle cru. Falta o Cauan dizer qual curva ele olha (preço, a faixa do indicador dele, outra).
- Duas medidas, só com candles fechados: inclinação (quanto a curva andou numa janela fixa) e mudança da inclinação. As duas divididas pela volatilidade recente, para o limiar valer em dia calmo e em dia agitado.
- [F] Os cinco nomes não se excluem ("subindo" e "perdendo força" acontecem juntos). Proposta: o estado é um só, mas a frase sempre diz a direção: de lado; subindo; caindo; subindo/caindo acelerando; subindo/caindo perdendo força.
- Limiares: tirados da distribuição das duas medidas num período antigo que não entra em nenhuma medição do M7.2, por regra fixa (faixas iguais), sem olhar o que o preço fez depois. Arquivo com hash antes.
- Sem memória entre candles na v1 (nada de "só troca de estado se..."): o estado depende só de uma janela fixa, então página curta e longa dão o mesmo. O custo é o estado piscar perto do limiar.
- Tempo gráfico: um só, o de 60 min, fixo, com o rótulo dizendo isso. [S] A D42 pede apoio para prazo maior; estado de 5 min troca demais para isso.
- [F] Na v0, variáveis desse tipo (movimento recente) não acrescentaram nada à base. O leitor descreve; não há evidência de que antecipe.

## 2. Liquidez acima x abaixo
- [F] O gravador guarda, por faixa de preço e a cada janela curta, a quantidade no fim, a mínima e a máxima. A **mínima** é a parte que ficou a janela toda: é ela que se soma.
- Comparar o mesmo alcance dos dois lados (o menor dos dois trechos completos), em quantidade absoluta: total acima, total abaixo e a razão. Alcance dito na frase.
- Parede: faixa cuja mínima ficou acima de um piso absoluto em **todas** as janelas de um tempo mínimo. [S] Tempo mínimo e piso travados depois de uma semana de gravação, olhando só quanto tempo as ordens grandes duram, nunca o que o preço fez.
- [F] Buraco ou livro velho: o bloco some. [F] Só cerca de 2% de alcance. Depende do defeito de ordem fantasma apontado pela Lupa no gravador estar corrigido.

## 3. "Influência externa" sem afirmar causa
- A etiqueta afirma causa que ninguém mede. Proposta: a frase diz o fato e a etiqueta vira "fora do padrão". Se o Cauan quiser o nome dele, é decisão dele.
- Volume: comparar com a mediana da **mesma hora do dia** nos últimos dias, não com a média simples. [F] O volume tem horário; contra a média, toda abertura americana seria "externa".
- Binance x oráculo: diferença contra a própria distribuição medida pela F4.
- "Salto sem livro por trás": só é mensurável como "o preço atravessou faixas onde havia ordens e o volume negociado foi menor que elas" (ordens retiradas, não consumidas). [S] É a parte mais frágil; fica para depois.

## 4. O que fica onde
- `indicators/` (fora do git): limiares, regra dos estados, regra de parede, textos das frases, registro do que foi mostrado. Público: gravadores e servidores de dado, contrato do painel, testes com módulo falso, hash do arquivo de limiares.

## 5. M7.2: dados e tempo
- [F] Gastos: candles, perpétuo, funding e métricas de jan/2022 a mai/2026 (duas tentativas). Fechado e ainda inteiro: jun–nov/2026, que abre uma vez. Não usados: tudo antes de 2022 e tudo de dez/2026 em diante.
- [F] Variável de livro só existe desde 02/dez. Qualquer versão com livro treina e testa só em tempo futuro; o trecho final de candles não serve para ela.
- [S] Pela margem de erro vista na v0, algumas semanas de livro só mostrariam uma vantagem enorme. Estimativa: 2 a 3 meses para treinar e mais 1 a 2 meses intocados para testar, num regime de mercado só. É "meses", não "semanas", e pode dar "não passou" de novo.
- Os estados do leitor (só candle) podem ser medidos antes, com o período anterior a 2022 para desenvolver e jun–nov/2026 para a prova única. Seria a terceira tentativa em candles.

## 6. O que cortar
- "Salto sem livro por trás" e Binance x oráculo saem da v1 (o segundo volta se a F4 ficar rodando sempre).
- A etiqueta de causa. Dois tempos gráficos. Qualquer memória de estado. Frase de parede antes de uma semana gravada.
