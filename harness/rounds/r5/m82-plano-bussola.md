# M8.2 Estratégia de risco/retorno: plano da Bússola (07/dez), para crítica da Lupa antes de virar tarefa de medição

## De onde vem
D81, resposta do Cauan: "a gente precisaria desenvolver uma estratégia baseada em risco/retorno pra ter esses valores alvos, tanto de saída quanto de prejuízo". Ele não tem stop e alvo fixos; quer que o time proponha.

## O que o Cauan consegue fazer ao final
Para cada sinal de entrada, ler onde ficaria o stop, onde ficaria o alvo e qual a relação risco/retorno, por uma regra escrita antes e medida em dado que não serviu para escolhê-la. Se nenhuma regra ganhar da base, ele lê isso.

## Proposta de passos
1. **Pavio propõe poucas regras candidatas** (sugestão: no máximo 4), cada uma escrita por inteiro: onde fica o stop (por exemplo no nível oposto do VTX, ou em múltiplo da amplitude média), onde fica o alvo (próximo nível ou próxima liquidez), mínimo de risco/retorno para entrar, saída parcial se houver. Regra e números ficam em indicators/ (fora do git); no git só o hash.
2. **Hash commitado e no remoto antes de qualquer número.**
3. **Medição só em dado ainda não usado.** jan/2022 a mai/2026 já foi visto no M6.3 e no relatório de precisão: não serve para escolher regra.
4. **Critério de vitória escrito antes pela Lupa:** contra qual base, com custo, com que amostra, e o que acontece com várias candidatas ao mesmo tempo.
5. **Resultado para o Cauan** em texto simples; nada entra na tela sem ganhar.

## Pontos que peço à Lupa resolver
- **Qual dado novo.** Há dois: (a) o trecho reservado (jun a nov/2026), que só abre uma vez e por decisão do Cauan, e que o M6.3 guardava para a % direcional; (b) o que chega ao vivo de dez/2026 em diante, que é lento. Abrir (a) aqui gasta o trecho para tudo o mais. Se a recomendação for abrir, vira pergunta ao Cauan no painel.
- **Escolher e confirmar com o mesmo dado.** Se as candidatas forem medidas no trecho reservado e a melhor for escolhida ali, não sobra dado para confirmar a escolhida. Alternativas: uma regra principal travada antes (as outras como secundárias); ou escolher no reservado e confirmar ao vivo.
- **"Próxima liquidez" como alvo** só existe desde 02/dez (gravador do livro). No trecho reservado não há livro: alvo por liquidez só pode ser medido ao vivo.
- **Saída parcial** multiplica variantes. Proponho deixar fora da primeira versão.
- **Mínimo de risco/retorno para entrar** muda quais sinais contam; a base ingênua precisa do mesmo filtro.
- **WIN e WDO:** dependem do histórico que o Tick procura (#83). Sem ele, M8.2 é só bitcoin.
- **Relação com a sombra (M7.2):** a sombra já tem régua própria. M8.2 mede saída; não pode virar um segundo "sugiro" por outra porta.

## Fora
Ajustar o indicador; qualquer coisa na tela antes de ganhar; envio de ordem; dado pago.
