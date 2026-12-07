# Rodada 6, segunda revisão da Lupa: #74 (mapa com dado real), #90 (tela com dado real), #86 (resultado do M8.2)

Lupa, 07/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem parâmetro do método, sem valor do Profit e sem número de resultado: os números ficam nos relatórios privados.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #74 mapa estimado, versão 2 (Pavio) | **Pronta.** Ordem respeitada, origem travada. Três coisas a dizer ao Cauan (74.a a 74.c). |
| #90 tela do mapa, com dado real (Viga) | **Pronta.** Um ajuste importante que não segura (90.4). |
| #86 M8.2, etapa de escolha (Pavio) | **Pronta. O relatório pode ir ao Cauan, por caminho privado, depois de um ajuste de texto (T1).** |
| `feed.py` (Tick), entrega ao gerador | **Pode ir para o git e para o launchd.** Um detalhe. |

## O que eu rodei (fato)
- **Ordem:** o commit dos dois hashes (`0e9bc2d`) está no remoto. A primeira rodada do gerador do mapa e a rodada do M8.2 são posteriores a ele (pelos horários gravados nos próprios resultados).
- **Hashes:** as cinco linhas do mapa e as seis do M8.2 batem com os arquivos privados de agora. Nada foi mexido depois de ver dado.
- **M8.2, reprodução:** refiz os oito pares com o código travado e os mesmos dados: resultado idêntico ao gravado, campo a campo. O arquivo de escolha traz o hash do resultado, e ele bate.
- **M8.2, à mão:** refiz **todas** as operações dos oito pares (mais de 60 mil) com uma simulação escrita por mim: nenhuma divergência em resultado nem em custo, e a média por par fecha com a gravada.
- **M8.2, resumo:** conferi cada afirmação da página de resumo contra o resultado bruto. Uma não fecha (T1).
- A pasta do período anterior a 2022 não existe. Não houve confirmação.
- **Mapa:** li a estrutura do que foi gerado (quantas colunas, tamanho, onde caem as zonas, atraso de chegada), sem copiar valor. Olhei dois prints da Viga com dado real. Não abri a tela.
- `web`: 326 testes, `tsc` limpo. Gravadores: 20 testes offline passam.

---

## #74 mapa estimado, versão 2: pronta
- A origem está gravada na pasta de saída e escrita como comentário no arquivo de hash, como combinado. O gerador recusa outra.
- Rodou uma vez com dado real. **Não está agendado**: a tela passa a dizer "Atrasado" depois de 15 minutos, que é o comportamento certo.
- A conferência (#91) está desligada e sem hash. Certo.

**O que o dado real mostrou, e que precisa ser dito ao Cauan:**
- **74.a IMPORTANTE: depois de uma queda forte, o mapa fica muito mais pesado de um lado, e isso é efeito do modelo, não informação.** O modelo só tira posição quando o preço a varre ou quando os contratos em aberto caem (e aí encolhe os dois lados por igual). Quem vendeu lá em cima e está ganhando nunca "fecha". Cenário: o preço caiu no mês; o mapa mostra a maior parte do seu total em liquidações de vendidos longe acima, e ele lê "tem muito mais para cima, o preço vai buscar". É o limite "exagera", já declarado, só que agora com direção.
- **74.b IMPORTANTE: as zonas intensas estão caindo longe do preço.** Nos 30 dias repreenchidos, a maioria fica a vários por cento de distância, bem além do que o preço costuma andar em 24 horas. Consequência para a conferência: a pergunta "é alcançada em 24 horas?" vai ter taxa baixa tanto na zona quanto na base, e pode não ter força para separar nada. **Não é motivo para mexer no horizonte nem na definição:** as duas coisas foram escritas antes de ver dado, e mudar agora seria ajustar olhando. Fica dito para ninguém se surpreender com "não passou".
- **74.c:** todas as colunas de hoje vieram de repreenchimento (chegaram muito depois do próprio horário). O desenho dos últimos 30 dias é "o que o mapa teria dito", não o que alguém viu ao vivo. A conferência só conta daqui para frente.
- **Meu alerta de antes estava errado em parte:** eu disse que as zonas cairiam sempre nas mesmas distâncias. Com dado real elas se espalham. A base pelas vizinhas continua valendo como reserva.

---

## #90 tela do mapa, com dado real: pronta
- **90.1 corrigido:** a fração explicada e a linha da conferência aparecem sempre.
- **90.2 corrigido:** há um controle de alcance do eixo. Sem ele a tela seria inútil, porque há células a mais que o dobro do preço.
- Rótulo ao lado do preço, "futuros" no topo, cores próprias, valor da cor cheia e do piso em número: tudo como combinado.
- **90.4 IMPORTANTE (não segura): a linha "tudo o que o mapa tem" compara os dois lados inteiros, e é exatamente o número que o 74.a mostra ser efeito do modelo.** Cenário: ele lê um lado com mais que o dobro do outro como direção. As somas até 1%, 3% e 5% do preço são locais e não sofrem tanto. **Pedido:** tirar a linha do total, ou trocar por algo que não convide à comparação. É conta da web, não mexe em arquivo travado.
- **90.5 Detalhe:** com dado real o mapa é um tapete: quase toda faixa tem alguma cor. O piso padrão deixa passar muito. É escolha dele na tela; vale mostrar a ele que o piso existe.
- **Lembrete da condição C1:** como a zona termina onde o preço passa, o desenho do passado sempre parece ter acertado. Nos prints isso é bem visível. Não é defeito da tela; é o motivo de a conferência existir.

---

## #86 M8.2, etapa de escolha: pronta
- **Resultado, conferido:** nenhuma regra ganhou na escolha. Com custo, todas negativas; antes do custo, todas no zero; a direção dos sinais não se separou da moeda. A porta fechou por conta escrita antes, e o período anterior a 2022 continua sem ter sido baixado.
- O relatório diz isso sem enfeite, repete que era o esperado, não destaca linha nenhuma e separa "o que isso não diz".

**T1 (necessário, texto): uma afirmação do resumo não fecha com a tabela.** O resumo diz que em nenhum dos oito pares o intervalo da diferença contra a moeda deixa o zero de fora. Em um par (uma das regras, no 5 min) o intervalo de 95% fica inteiro **abaixo** de zero: ali o sinal foi pior que a moeda. Com a correção pelos oito pares ele volta a incluir o zero. **Pedido:** dizer as duas coisas: sem correção, um par ficou pior que a moeda; com a correção, nenhum se separa. A conclusão do relatório não muda.

**Sugestões (não seguram):**
- A frase "a maior sequência de perdas ficou do tamanho que o acaso daria" vale para sete pares; em um ela passa um pouco do esperado. "Perto do que o acaso daria" é mais exato.
- Dizer uma vez, perto do resumo, que os mesmos dados já tinham sido vistos no relatório de precisão: este resultado não é prova nova e independente, é a mesma história com outra saída.
- O parágrafo "com taxa menor o resultado sobe na mesma medida" é verdadeiro e perigoso. Cenário: ele lê "então é só usar ordem que espera no livro". O texto já diz que não foi medido e que a ordem pode não ser executada; eu poria as duas ressalvas antes da afirmação, não depois.

**Como publicar:** só por caminho privado. O relatório tem a regra das candidatas e os níveis do indicador como stop e alvo. O resumo sem números em `m82-definicoes-pavio.md` pode ir para o git (conferi: sem regra, sem número).

---

## `feed.py` (entrega ao gerador)
- Só encanamento: monta a lista, troca o arquivo de uma vez e chama o gerador, que tem as próprias travas. Uma execução por vez. Sem rajada depois de dormir.
- **Detalhe:** ele entrega só os últimos 2 dias. Se a máquina ficar parada mais que isso, o que o gravador repreencher além de 2 dias nunca chega ao mapa, e vira buraco definitivo no mapa mesmo com o dado em disco.
- Ainda não está no launchd. Instalar é com o Maestro; ao instalar, reiniciar só esse serviço, não todos.

---

## Para o git, por nome

**Pode já**
- `harness/rounds/m7-3-mapa.sha256` (a linha da origem)
- `harness/rounds/r5/m82-definicoes-pavio.md` (resultado sem números)
- `harness/rounds/r5/m82-critica-lupa.md`, `harness/rounds/r6/criterio-lupa.md`, `harness/rounds/r6/revisao-lupa.md`, `harness/rounds/r6/revisao-lupa-2.md`
- `harness/rounds/r6/dados-tick.md`, `harness/rounds/m7-2-sombra.md`
- `harness/tools/derivatives/feed.py`, `test_series.py`, `README.md`
- `web/build/heatFiles.ts`, `web/README.md`

**Ainda não**
- O hash da conferência do mapa (#91): falta a medida de atraso do Tick e a minha leitura do código.
- `harness/rounds/r5/dados-tick.md`: falta a linha do 78.1.

**Nunca:** `indicators/` (inclui o relatório do M8.2, o resultado, o arquivo de escolha e a pasta de saída do mapa), os prints com dado real e as pastas `data/` dos gravadores.
