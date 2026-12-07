# M7.3 (#74): mapa estimado de liquidações — resumo (sem fórmula e sem números do método, D36)

Pavio, 04/12/2026. Método completo, parâmetros e código ficam fora do git (`indicators/liqmap-metodo.md`). Hash dos parâmetros em `harness/rounds/m7-3-mapa.sha256`.

## Estado
- Método escrito, parâmetros fixados antes de qualquer dado e travados com hash, função pura com testes em dado inventado.
- **Nenhum dado real passou pelo mapa. Nada na tela.**

## O que é
- Entrada, fato: contratos em aberto e preço dos futuros BTCUSDT da Binance.
- Saída, estimativa: onde posições alavancadas seriam liquidadas, por faixa de preço, dos dois lados.
- A Binance não publica posição nem alavancagem. O mapa depende de suposições que não podem ser conferidas diretamente; é o mesmo tipo de estimativa dos sites que mostram esse mapa.

## Rótulo
Sempre "estimado" e "futuros", com a fração dos contratos em aberto que o mapa explica (no começo, perto de zero). O preço é o dos futuros, não o do gráfico.

## Como será julgado, antes de ir para a tela
1. Conferência própria, só em dado futuro: onde o mapa marcava, as liquidações observadas (amostra que a Binance publica) aparecem mais do que onde ele não marcava? Se não, o mapa não vai para a tela.
2. Mesma régua das outras zonas: entra no modo sombra e ganha ou não da base.
3. As suposições não são ajustadas para o mapa parecer bom; mudar é versão nova, com hash novo e conferência recomeçada.

## Depende de
Gravação do Tick (#73), critério da Lupa para a conferência, e só então a tela (Viga).

## Limite
O mapa tende a exagerar (trata toda posição como alavancada), cobre só a Binance e não conhece posições abertas antes de começar a acompanhar. Não sei se o método se parece com o do site que o Cauan usa.

## Depois da revisão da Lupa (04/12)
- O hash agora cobre também o código que transforma as suposições em mapa (74.1).
- O critério da conferência é o da Lupa, em `harness/rounds/r4/revisao-lupa-2.md`, seção 2: faixa marcada contra não marcada à mesma distância e do mesmo lado, pontos fixos, nunca com menos de 30 dias; passar só dá direito a entrar na sombra como variável, e o rótulo "estimado" não sai nunca.
- A conferência ainda não está implementada; nenhum dado real passou pelo mapa.

## Versão 2 (07/12/2026, rodada 6): o mapa virou prioridade
- **Comparação com o método pedido na rodada 6:** é o mesmo do que estava travado em 04/dez. O núcleo (suposições e método) não mudou; os dois arquivos mantêm o hash de 04/dez. A escolha foi feita por argumento, sem dado real.
- **O que a versão 2 acrescenta:** a série de colunas para a tela (cada coluna é escrita uma vez, só com o que tinha chegado até ali, e não é refeita); uma definição única de zona intensa, usada pelo painel e pela conferência, independente da janela e do piso da tela; e o gerador dos arquivos que a tela lê. As janelas só escolhem quanto do passado se mostra: o mapa é um só.
- **Critério que vale:** `harness/rounds/r6/criterio-lupa.md` (substitui a seção 2 de `r4/revisao-lupa-2.md`). O mapa pode ir para a tela como dado estimado e rotulado; frase, %, "sugiro" e uso como variável continuam presos à conferência.
- **Conferência (#91):** definições e hash próprios, antes do primeiro congelamento contado. Depende de uma medida de encanamento do gravador que ainda não existe.
- **Estado:** nenhum dado real passou pelo mapa; chave desligada até o hash da versão 2 estar commitado e no remoto.
- **Limites a dizer ao Cauan:** não vai se parecer com o do site (uma bolsa, sem posições antigas, outro modelo); nos primeiros dias é ralo; pode não ganhar de zonas ao acaso, e nesse caso isso aparece na própria tela.
