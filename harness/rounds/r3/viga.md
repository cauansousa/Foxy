# Rodada 3 (M6, liquidez no gráfico): posição da Viga (arquitetura)
Recomendo três entregas nesta ordem: (a) coletor local gravando desde já, (b) zonas de liquidez no gráfico, (c) a % ligada só quando houver medição fora da amostra. O motivo da ordem: o histórico do livro só existe se nós gravarmos, e cada dia sem gravar é dado de calibração perdido.

## Onde roda a coleta: processo local, não o navegador
- **Fato:** hoje todo dado do gráfico vive na memória da aba e some ao recarregar; `web/` não grava nada.
- **Fato:** já existe precedente de ferramenta local com dados fora do git (`harness/tools/oracle-gap`) e a tarefa F2 sobe processos sozinhos pelo launchd.
- **Suposição (Tick confirma):** a Binance não entrega histórico de livro de graça; liquidações só existem no mercado futuro, que é outro produto e outro endereço que o spot do gráfico.
- Proposta: um coletor em Node 22/TypeScript, pasta nova versionada (por exemplo `collector/`), sem tocar em `engine/` nem `contracts/`. Ele mantém o livro, grava e serve o gráfico em `127.0.0.1`. O navegador não abre conexão própria de livro; fala só com o coletor, por um proxy do servidor de dev (mesma origem, funciona pelo acesso remoto que já existe).
- Coletor parado: o gráfico de candles segue igual e a parte de liquidez mostra "coletor parado". Tempo sem coleta vira buraco marcado, nunca interpolado, e a calibração pula janelas com buraco.
- Alternativa mais simples: livro só no navegador, sem gravar. Mostra a liquidez de agora, mas torna a % impossível de calibrar. Só serve como primeiro degrau de tela.

## Armazenamento para calibrar
- Não gravar o fluxo bruto. Gravar fotos do livro agregadas em faixas de preço (largura fixa em % do preço, alcance limitado em torno do preço), uma a cada intervalo fixo, com a hora da corretora.
- Arquivo por dia, só acréscimo, comprimido na virada; fora do repositório (ao lado de `Foxy-dados`), com teto de retenção. **Estimativa minha, não medida:** poucos MB por dia com foto por minuto e algumas centenas de faixas. Banco de dados só se a consulta ficar lenta.
- Guardar também quanto tempo cada parede ficou no livro: é o que permite ao Pavio separar ordem que fica de ordem que some antes do preço chegar.

## Como a % fica honesta (o que a arquitetura garante)
- O evento é definido antes de olhar o dado: "o preço toca a zona dentro de um prazo, antes de se afastar a mesma distância". Zona, prazo e regra têm versão; mudar qualquer um zera o histórico de acerto.
- A % é calculada no coletor, que é quem tem o histórico, com divisão por tempo: aprende no passado mais antigo e é medida no mais recente.
- **Registro de previsões:** toda % mostrada é gravada na hora (zona, %, horário) em arquivo só de acréscimo e resolvida depois. Daí sai a tabela "quando eu disse X%, aconteceu Y%". Ela é a prova contínua, e não pode ser reescrita.
- Cada % chega à tela com o número de casos e o acerto medido. Abaixo de um mínimo de casos, a tela mostra "—" com o número de casos, não um percentual. **Suposição:** juntar casos suficientes leva semanas; não sei quantas.

## Contrato do overlay e desenho
- Estender `web/src/overlay/contract.ts` com um campo opcional `zones`: faixa de preço (de, até), validade no tempo, intensidade de 0 a 1, lado, rótulo e, opcional, `chance` (percentual, número de casos, acerto medido). Continua genérico: a web não sabe como nada disso é calculado.
- O coletor vira um segundo provedor do mesmo contrato, por HTTP local; a web junta a saída dele com a do indicador atual.
- **Fato:** a lightweight-charts não tem heatmap pronto; a versão em uso aceita desenho próprio sobre a série. **Suposição a medir numa tarefa zero:** poucas dezenas de retângulos de zona custam quase nada; um heatmap completo (centenas de candles por centenas de faixas) exige imagem pré-renderizada e só redesenhar a coluna nova.
- Recomendo começar por zonas (as maiores faixas) mais um perfil lateral do livro de agora. Heatmap completo fica para depois, se ele sentir falta.

## Versionado x privado
- Versionado: coletor, formato de gravação, contrato, desenho, registro de previsões, testes com dado falso.
- Nunca versionado: dados gravados e o registro de previsões (tamanho; termos da Binance não lidos, uso só local pela D3).
- **Decisão do Cauan:** a regra que escolhe as zonas e calcula a % fica pública no repositório ou privada como a fórmula dos indicadores (D18)? Enquanto ele não responder, trato como privada, em `indicators/`.

## Esforço relativo e riscos
- Coletor e gravação: médio. Zonas na tela: pequeno a médio. Registro de previsões e calibração: médio, mais a espera por dados. Heatmap completo: grande.
- Riscos: o coletor precisa ficar ligado (o Mac dormindo vira buraco); mais conexões à Binance no mesmo IP, então o coletor respeita a mesma pausa do adaptador; liquidações vêm do futuro e o gráfico é spot, e a tela precisa nomear a origem; livro spot aceita ordem falsa; disco cresce sem teto de retenção.
