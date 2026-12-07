# M7.2 em modo sombra, versão 2: resumo (sem regra, sem variáveis e sem números do modelo, D36)

Pavio, 04/12/2026. Definições completas fora do git (`indicators/shadow/definicoes.md`). Régua da Lupa: `harness/rounds/r4/sombra-lupa.md`. Hash: `harness/rounds/m7-2-sombra.sha256`.

## Estado
- Definições, base e código de avaliação escritos e travados com hash. **Nenhum registro existe e o registro está desligado** até o hash estar commitado e no remoto.
- Nada da sombra vai para a tela. O placar não mostra episódio aberto nem o que a sombra "diria agora".

## O que está travado (os 6 itens da Lupa)
1. Um evento só, com prazo, decidido só por preço posterior; caso sem desfecho e caso ambíguo ficam fora da nota e são contados.
2. A sombra emite uma probabilidade ou se cala; a regra de calar está no arquivo.
3. A base (só distância e volatilidade) usa o mesmo código, foi medida só no passado e está congelada no mesmo hash.
4. Episódio: um chamado aberto por vez. N conta episódios.
5. Reajuste em hora fixa, uma vez por dia, só com casos já resolvidos e mais velhos que o prazo; antes da amostra mínima a sombra repete a base e fica calada.
6. Episódio que toca buraco de coleta sai por regra e é contado; só vale o que começa depois de o registro ser ligado.

## Como se garante que a previsão vem antes do desfecho
O processo sempre ligado grava, a cada candle fechado, só fatos daquele instante. Probabilidades, episódios e placar são função determinística dessas linhas; há teste de que o que foi dito até um instante não muda com o que veio depois. Mexer no código travado é versão nova, com placar zerado.

## Placar
Como a Lupa escreveu: visível só a partir de 100 episódios em 30 dias (antes, "N de 100"); vitória só nos pontos 300, 600 e 1.200, nunca com menos de 60 dias; cinco critérios; confirmação de mais 150 episódios; depois disso o time pergunta ao Cauan. Regras de parada implementadas.

## Limites
- Os primeiros dias são só coleta; estimativa, não prazo: meses até um veredito, num regime de mercado só, e pode dar "não passou".
- Ganhar da base em probabilidade não é lucro (sem custo, sem tamanho de posição).
- Depende do gravador do livro e do gravador de derivativos ligados sem buraco; buraco reduz a amostra.

## Falta para ligar
Commit e push do hash (Maestro); gancho de gravação no processo do registro (Viga); depois, ligar a chave.

## Versão 2 (04/12, depois da revisão da Lupa)
A versão 1 nunca foi commitada nem usada. O que mudou:
- **Hora de chegada (70.1):** um dado de derivativos só vale para um candle se já tinha chegado quando a linha daquele candle foi gravada. Ponto repreenchido depois de um buraco não vale para os candles do buraco; o caso sai pela regra e é contado.
- **Hash completo (70.2):** o arquivo de hash agora cobre tudo de que a sombra depende, inclusive a regra, os parâmetros e os limiares do leitor (cujos estados a sombra usa), a função que monta a linha gravada e o script do placar. Um teste local falha se qualquer arquivo travado mudar.
- O início do registro só pode ser depois de o gravador de derivativos anotar a hora de chegada.
- A dizer junto do placar: com este evento a base fica perto de metade; ganhar dela é ganhar de cara ou coroa ajustado. É a comparação honesta, não uma régua difícil.
- Nunca rodou com dado real; os primeiros dias devem ser lidos como teste do encanamento.

## Registro ligado (07/12/2026)
- Hash da versão 2 commitado e no remoto em afd3d44; revisão da Lupa em `harness/rounds/r6/revisao-lupa.md` (#70 pronta).
- Registro ligado em 07/12/2026; só contam episódios que começam a partir das 15:00 UTC desse dia. Placar zerado: 0 de 100.
- Nada da sombra aparece na tela. O placar só fica visível com 100 episódios em 30 dias, pela régua de `r4/sombra-lupa.md`.
- A dizer quando o placar aparecer: as variáveis da sombra vêm do livro e da curva; o mapa de liquidações só entra como versão nova, depois da conferência dele, com placar zerado.
