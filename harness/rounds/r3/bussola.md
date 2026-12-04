# Rodada 3: posição da Bússola (produto) — M6 liquidez e % de busca

A % existe e serve para decidir long ou short: pedido do Cauan, não discuto. Minha posição é sobre a ordem de entrega e sobre o que faz o número ser honesto.

## O problema de produto
- **Fato:** "liquidez" no pedido pode ser três coisas, com dados e esforços diferentes: (A) ordens paradas no livro de ofertas; (B) topos e fundos onde ficam stops (máxima e mínima do dia anterior, topos iguais, fundos iguais); (C) níveis de liquidação de posições alavancadas nos futuros.
- **Fato:** uma % honesta precisa de histórico de "nível existia → preço buscou ou não". Para (B) esse histórico já existe: sai dos candles que o M1 carrega. Para (A) e (C) não tenho histórico.
- **Suposição (Tick confirma):** a Binance entrega o livro ao vivo de graça, mas não o livro do passado; para ter histórico de (A) a Foxy teria que gravar por semanas, com um processo ligado mesmo com a aba fechada. (C) de graça só por estimativa a partir de dados públicos dos futuros; mapa pronto de liquidação é serviço pago (bate na D16).
- **Consequência:** dá para mostrar (A) rápido, mas a % de (A) só fica honesta depois de semanas gravando. A % de (B) pode ser medida já.

## Fatiamento proposto
**M6a Ver a liquidez do livro (ao vivo).** O Cauan abre o gráfico e vê, como faixas no eixo de preço, onde estão as maiores concentrações de ordens de compra e de venda perto do preço. Sem %.
- Pronto: as faixas batem com o livro da Binance no mesmo instante (conferência manual em 3 momentos); atualizam sozinhas; livro dessincronizado ou atrasado some da tela em vez de mostrar faixa velha; gráfico e indicador atuais seguem iguais com a liquidez desligada.
- Já começa a gravar o livro (resumo por faixa de preço, não o livro inteiro) para o M6c. Onde e como gravar é da Viga.

**M6b Níveis de liquidez pelos candles + % medida.** O Cauan vê os níveis tipo (B) marcados e, em cada um, a % de vezes em que níveis parecidos foram buscados dentro de um prazo. É a primeira % na tela e a mais barata de fazer certa.
- "Buscou" tem definição escrita e única: o preço tocou o nível dentro de H (proponho H em candles do timeframe aberto, como parâmetro).
- Pronto: (1) a % é frequência medida, não opinião: "níveis assim foram buscados em X de N casos"; (2) o N aparece junto do número; abaixo de um N mínimo não mostra %; (3) medida fora da amostra: calcula num período, confere em outro que não foi usado; (4) calibração conferida: quando diz perto de 70%, aconteceu perto de 70% no período de conferência, com a tolerância definida antes de olhar o resultado; (5) comparada com a conta ingênua (só distância até o nível): se não for melhor, a tela mostra a ingênua e o relatório diz isso; (6) mesmo conjunto de candles, mesma %, ao vivo e recarregando.
- Placar ao vivo: cada % mostrada fica registrada com o que aconteceu depois. É a única prova que não dá para ajustar olhando o passado; vira a tela "acertos da %" quando houver casos.

**M6c % para a liquidez do livro.** Só depois de semanas de gravação do M6a. Mesmos critérios do M6b. Se a gravação mostrar que as ordens grandes somem antes do preço chegar, isso é resultado e vai para o Cauan como está.

**M6d Liquidações dos futuros (C).** Só proposta; entra se o Cauan disser que é isso que ele lê, e só com dado gratuito.

## Fora do M6
- Enviar ordem ou ligar o gráfico à negociação (M5 segue adiado).
- Qualquer dado pago (D16) e qualquer uso fora da máquina dele (D3).
- Modelo que não se explica em uma frase. Começa por contagem; modelo mais elaborado só se ganhar da contagem fora da amostra.
- Outros ativos, alertas, texto de aviso na tela (ele pediu sem). O N ao lado da % não é aviso, é parte do número.

## Riscos de produto
- **Suposição:** ele quer dizer (A), pelo "posição das ordens". Se for (B) ou (C), a ordem das fatias muda; por isso é pergunta.
- Ordem grande no livro pode ser retirada antes de o preço chegar. A % do livro pode sair perto do acaso; só a gravação responde.
- Uma % por nível, vista muitas vezes ao dia, convida a ajustar até "ficar boa". Trava: definição de "buscou", H e tolerância escritos antes da medição.
- Não sei: quanto histórico de candles a Binance entrega de graça (define o N do M6b); custo de gravar o livro sem parar; se o Mac ligado direto (F2) basta para a gravação.

## Perguntas de negócio para o Cauan (máximo 2)
1. **Qual liquidez você lê hoje:** ordens paradas no livro, topos e fundos onde ficam os stops, ou liquidações dos alavancados? Pode marcar mais de uma, em ordem de importância. Define por onde começar.
2. **Em quanto tempo "buscar" precisa acontecer para servir à sua operação:** no mesmo dia, em algumas horas, em poucos candles? Se ele não responder, o time segue com H como parâmetro e mostra dois prazos.

O resto (fonte, onde gravar, forma da conta, desenho) o time decide.
