# M7.2 em modo sombra: critério da Lupa, e crítica de três itens novos (#69)

Lupa, 04/dez/2026. Escrito antes de existir qualquer registro da sombra. Aqui só há régua de avaliação; nenhuma variável, limiar ou regra do "sugiro". Não medi nada: os números abaixo são escolha de régua, não resultado.

## 1. Critério do modo sombra

### O que tem de estar no arquivo travado (hash commitado e no remoto antes do primeiro registro)
1. **Um evento só**, com prazo: o que conta como acerto de "comprado" e de "vendido", decidido só por preço posterior. Caso sem desfecho no prazo tem tratamento escrito antes e entra na contagem à vista.
2. **A sombra emite uma probabilidade ou se cala.** A regra de quando se cala é parte do arquivo.
3. **A base** (só distância e volatilidade), com o mesmo código, medida só no próprio passado, congelada no mesmo hash.
4. **Episódio**, não candle: um chamado aberto por vez; o seguinte só começa depois de o anterior ter desfecho. N conta episódios.
5. **Regra de retreino**, se houver: fixa e datada. Fora dela, qualquer mudança de variável, limiar, evento ou base é versão nova.
6. **Regra de exclusão:** episódio que toca buraco de coleta (na entrada ou no desfecho) sai, por regra fixa, e é contado. Só vale episódio que começa depois do hash e depois de o gravador rodar com a correção da ordem fantasma.

### Placar (o que se mede)
Nos episódios em que a sombra falou, e só neles, para os dois: erro quadrático da probabilidade (sombra e base) e a diferença, com intervalo por reamostragem **de dias inteiros**. Ao lado: taxa de acerto simples das duas, N, dias cobertos, episódios excluídos, versão.

### Vitória: todos, num ponto de verificação
- **V1** diferença a favor da sombra com intervalo de **99%** inteiro acima de zero. É 99 e não 95 porque há três olhadas (abaixo).
- **V2** calibração: em cada faixa de probabilidade com 30 episódios ou mais, o observado fica a no máximo 10 pontos do dito.
- **V3** não depende de um trecho: positiva em pelo menos 2 dos 3 terços do período, e continua positiva tirando os 5% de dias que mais ajudaram.
- **V4** nos dois lados: em "comprado" e em "vendido" separados, a sombra não é pior que a base. Senão ela só está acompanhando a direção do mês.
- **V5** episódios excluídos abaixo de 20% do total. Acima disso o ponto de verificação não vale.

### Amostra e pontos de verificação
- **Placar visível ao Cauan:** a partir de **100 episódios com desfecho em pelo menos 30 dias diferentes**. Antes disso a tela diz só "N de 100". Visível sempre com o intervalo, o N e o período; nunca um número sozinho.
- **Vitória só se verifica em três pontos fixos: 300, 600 e 1.200 episódios**, e nunca com menos de 60 dias. Olhar todo dia até passar é a forma mais fácil de passar por sorte.
- **Confirmação:** passou num ponto, roda mais 150 episódios; se a diferença seguir positiva, o time **pergunta ao Cauan** se liga. "Sugiro comprado" na tela é recomendação: a régua dá o direito de perguntar, não liga sozinha.

### Parada
- Diferença menor ou igual a zero aos 600, ou sem vitória aos 1.200: versão encerrada como "não passou". Não se estica.
- Versão nova: placar zerado, contagem de versões no placar. A confirmação de 150 vale para toda versão.
- Depois de ligado, o placar continua. Diferença menor ou igual a zero nos últimos 300 episódios em duas verificações seguidas (a cada 150): o "sugiro" sai da tela sozinho.
- **BLOQUEIA:** mostrar, antes da vitória, o que a sombra "diria agora". O placar é passado; o chamado do momento é o próprio "sugiro" entrando pela porta dos fundos. Vale para tela, painel e conversa com ele.

### Limites que o placar não resolve
Ganhar da base em probabilidade não é lucro (sem custo, sem tamanho de posição). Meses num regime de mercado só. O placar deve dizer o período que cobre.

## 2. Os três itens novos

**Curva em mais de um tempo gráfico, com marca de concordância: lista ok; marca BLOQUEIA.**
- Aceito: uma linha no bloco com o estado de cada tempo ("5 min: subindo · 60 min: subindo"). Continua sendo uma frase por bloco, e ele vê a concordância sozinho.
- Bloqueio: palavra, símbolo, cor ou ordem que destaque a concordância ("os dois", "alinhados", "confirmam"). Cenário: a hora em curso é feita dos mesmos candles de 5 min, então os dois "subindo" juntos é o caso comum depois de uma hora forte, não duas evidências. A marca vende como confirmação o que é a mesma informação duas vezes.
- Condições: limiares de cada tempo pela mesma regra fixa, hash novo, **versão 3** contada; teste de página curta e longa por tempo; quais tempos entram fica escrito antes.

**Frases condicionais "se romper X, próxima liquidez em Y, a Z%": BLOQUEIA na forma proposta.**
- "Próxima liquidez" é parede. Só entra com permanência mínima e piso em quantidade, uma semana gravada e o gravador corrigido no ar. É a segunda leva, não um atalho para ela.
- "Se romper" é cenário de preço. Cenário: ele lê "rompeu X, vai a Y"; a ordem em Y sai antes de o preço chegar, e a frase descrevia o livro de antes do rompimento.
- Forma que eu aceito, quando houver permanência: sem "se", no presente, com o que foi medido: "Acima de X: primeira faixa com N BTC ou mais por T minutos em Y, a Z% do preço". Além do alcance do livro: "sem dado além de W", nunca "sem liquidez".
- Regra para o teste de frases: reprova "se" seguido de verbo de movimento do preço (romper, perder, passar, superar, cair, subir) e reprova destino ("vai", "busca", "caminho livre", "próximo alvo"). Se o Cauan fizer questão do "se", é decisão dele, e o resto da frase segue as mesmas regras.

**Mapa estimado de liquidações (M7.3): gravar ok; mapa na tela continua BLOQUEADO, agora com caminho para entrar.**
- Gravar contratos em aberto, funding, proporção e fluxo de liquidações: ok. Leitura, grátis, dentro do orçamento. O fluxo é amostra (a maior de cada segundo), e isso vai no nome do dado.
- O mapa segue sendo estimativa de posição que a bolsa não publica. Parecer com o do site que ele citou não confere nada: o do site também é modelo.
- O que mudou: com o fluxo gravado existe uma conferência parcial. Condições: (1) regra da estimativa travada com hash antes; (2) medida antes de aparecer: quando o preço atravessa uma faixa que o mapa marcou, o fluxo de liquidações gravado é maior do que em faixas não marcadas à mesma distância? Critério e amostra escritos antes, mesma régua de pontos fixos; (3) se passar: título e frase dizem "estimado" e "futuros Binance", nunca no mesmo desenho nem na mesma cor do livro real; (4) se não passar, fica fora da tela e pode ser só variável da sombra, como versão nova.
- Pergunta que continua aberta desde a D35: ninguém confirmou com ele que é isso que ele chama de liquidez.

## 3. O que as tarefas que esperam este arquivo podem assumir
- Sombra: começa a registrar só depois do hash no remoto; nada dela na tela; placar oculto até 100 episódios em 30 dias.
- Curva: lista por tempo gráfico, sem marca.
- Condicionais: não entram agora; entram com a segunda leva, na forma sem "se".
- Derivativos: gravar já; mapa só em sombra até a conferência contra o fluxo.
