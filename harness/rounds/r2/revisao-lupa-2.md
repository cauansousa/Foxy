# Revisão Lupa 2: M2b+M3, entregas #25 (Viga, `web/`) e #26 (Pavio, `indicators/`)

Lupa, 02/dez/2026. Só este arquivo foi escrito. Ele não traz fórmula, parâmetro do indicador nem valor do Profit.

## Vereditos

| Entrega | Veredito |
|---|---|
| #25 `web/` (Viga) | **Pode commitar.** Nenhum achado que segure. |
| #26 `indicators/` (Pavio) | **Pronta, e não se commita** (pasta ignorada pelo git, D18). Nada a corrigir antes. |
| `harness/rounds/r2/` | **Pode commitar.** Um corte opcional no `pavio.md` (achado R1). |

Não consegui provar vazamento. Tentei pelos caminhos abaixo.

## O que eu rodei (fato)

- `web`: 215 testes passam; `tsc --noEmit` limpo. `indicators`: `FOXY_REQUIRE_PARITY=1 npm test` = 203 passam e 2 falhas esperadas (os dois pontos cegos já conhecidos do M2a); `tsc --noEmit` limpo.
- **Build padrão:** `check-dist` aprova.
- **Build com `VITE_INDICATORS=1` e `VITE_CHART=1`, pasta presente, nesta máquina (a do Cauan):** conclui, e o `dist` não tem a frase-sentinela, o caminho da pasta, nomes de função ou de parâmetro do porte, rótulos de nível, nem trecho das frases do M3. Procurei por 19 termos tirados da cola e das frases; nenhum apareceu. A única menção a `indicators/` é o texto fixo "pasta não existe nesta máquina".
- **Build forçado em modo de desenvolvimento** (`NODE_ENV=development`, `--mode development`), que é o caso em que a carga do indicador fica ativa dentro de um build: **falha**, com a mensagem do plugin dizendo que o arquivo de entrada entrou no build. Nenhum `dist` é gerado.
- **`vite --host` e `vite --host 0.0.0.0` com `VITE_INDICATORS=1`:** recusam subir, com mensagem clara.
- **`vite --host` sem a chave:** sobe na rede, e pedir os arquivos de `indicators/` pelo servidor devolve 403. Com a chave e só em localhost, devolve 200, que é o desenho.
- Busca em tudo que o git enxerga (modificados e novos): nenhum valor de `d9/`, nenhum nome de parâmetro, nenhuma frase do M3, nenhum rótulo de nível. `indicators/`, `d9/`, `state.json` e o relatório do M2a seguem ignorados.
- `git status`: nada em `engine/` nem `contracts/`. Nada toca custódia, liquidação ou o `Exchange`.

Não rodei: a tela no navegador com o indicador ligado. Li o código da tela, não a vi.

## Critério de pronto e minhas condições

| Item | Estado |
|---|---|
| 1a plugin barra o build; check-dist como segunda camada, sem escape | **Cumprido**, conferido nos três builds acima. |
| 1b tarefa zero na máquina do Cauan, com a pasta presente | **Cumprido** (é esta máquina; eu mesmo repeti). |
| 1c recusa `--host` com a chave ligada | **Cumprido**, conferido. |
| 1d nenhum snapshot ou fixture do módulo real em `web/` | **Cumprido.** Não há arquivo de snapshot; os testes usam o indicador falso; nenhum teste de `web/` importa a pasta. |
| 1e exemplos de frase fora do `pavio.md` | **Cumprido.** |
| 2 "confirmação desligada", corte escrito, dia de origem | **Cumprido.** Os quatro avisos fixos estão em `web/`, fora do alcance do módulo. |
| 2 página antiga e página nova, mesmo estado | **Cumprido em teste local** (históricos de 7 tamanhos). Vale para os padrões de hoje; ver 26.1. |
| 2 buraco suspende, aquecendo, só candle fechado gera marca fixa | **Cumprido em duas camadas:** a tela recusa a série antes de chamar o módulo, e descarta marca fixa em candle aberto e frase de candle aberto mesmo que o módulo mande. |
| 2 nome original só como rótulo, entre aspas | **Cumprido para os níveis.** Para as marcas, ver 25.1. |
| 3a teste que gera todas as frases e reprova as proibidas | **Cumprido**, mais forte que o pedido: futuro por terminação verbal, imperativos, e um teste que confere que o que a cola emite está no catálogo. Só roda local, como combinado. |
| 3b só candle fechado, com a hora; nada de "agora" com atraso | **Cumprido.** A hora quem escreve é a tela; com atraso aparece o aviso de que a leitura vale para o candle indicado. |
| 3c posição em termos neutros, sem lado e sem estatística | **Cumprido.** |
| 4 relógio adiantado e atrasado em 10 min | **Cumprido**, com teste de sessão inteira. |

**Sobre o item 4, correção minha:** na rodada 2 eu disse que o achado do Tick estava desatualizado ou errado. Para os candles do gráfico eu estava certo; para o **diário** o Tick estava certo. A recarga do diário era marcada pelo relógio local, e um relógio adiantado deixaria os números de ontem na tela por um dia. A Viga trocou isso: agora quem decide é o candle mais novo que a fonte entregou.

## Achados da #25

**25.1 DETALHE (decisão do Cauan): as marcas do gráfico saem com o rótulo original do indicador e uma seta para cima ou para baixo, sem aspas.** O critério de pronto só fala de aspas nos níveis. Na máquina dele, com o aviso fixo ao lado, aceito. Se uma imagem dessa tela sair de lá, seta com esse rótulo é lida como chamada de operação. Sugestão: aspas também nas marcas, ou círculo no lugar da seta.

**25.2 DETALHE: o `check-dist` procura o nome curto de um dos indicadores como palavra solta.** Cenário: uma atualização de dependência gera, no código minificado, uma variável com essas três letras; o build público passa a falhar com "pode conter código privado", sem relação com o indicador. Como não há chave de escape, a saída fácil seria afrouxar a trava. Hoje passa. Se acontecer, restringir o padrão, não remover.

**25.3 DETALHE: a trava de `--host` cobre o servidor do Vite, não túneis.** Cenário: alguém expõe a porta local com um túnel ou encaminhamento de porta; o servidor continua "em localhost" e entrega o fonte. Não há como o plugin ver isso. Fica como regra de uso: com a chave ligada, nada de túnel.

**25.4 DETALHE:** o contrato existe em dois lugares (`web/` e uma cópia na cola). Se divergirem, a tela descarta o que não reconhece e mostra "falhou" ou menos coisa, nunca dado errado. Aceitável.

**Bom:** a tela não confia no módulo (valida tudo que recebe), o README diz que verde no CI não vale para o indicador real e avisa do `git clean -x`.

## Achados da #26

**26.1 IMPORTANTE para depois da D22, não para agora: "página antiga e página nova mostram o mesmo" só está garantido com a confirmação desligada.** Pelo relatório do M2a, a confirmação depende de histórico mais antigo do que o resto do cálculo. Cenário: o Cauan escolhe uma régua de confirmação; uma página aberta há horas guarda um histórico que a página recém-aberta nunca viu, e as duas mostram confirmações diferentes no mesmo candle. Quando a D22 for respondida, o teste de reprodução tem que rodar de novo com a confirmação ligada antes de a marca aparecer na tela.

**26.2 (13.9 resolvido):** há cópia de `indicators/` em `~/Documents/GitHub/Foxy-dados/`, e `src/` e `test/` estão idênticos aos da pasta de trabalho neste momento. A cópia é manual: fica velha na próxima alteração. Continua sem histórico (D19).

**26.3 DETALHE:** o aviso "níveis calculados com o dia DD/MM" usa o dia em UTC, enquanto o resto da tela está em horário de São Paulo. O aviso fixo do corte explica, mas a data sozinha pode ser lida como dia de São Paulo.

**Limite que continua:** nada disso pode ser conferido contra o Profit, porque lá não existe esse ativo. A tela diz. O que os testes provam é consistência interna (mesma entrada, mesma saída; frases dentro do catálogo), não que os níveis "estão certos".

## Arquivos da rodada

**R1 DETALHE (decisão do Cauan):** `harness/rounds/r2/pavio.md`, linha 6, diz entre parênteses que a alternativa de confirmação usaria "a mesma janela que o indicador já usa". É uma propriedade, sem número; dali não se reconstrói a conta. Cortar o parêntese custa nada e encerra a dúvida.

## Ao commitar

Só os caminhos de `web/` e `harness/rounds/r2/`, por nome. Nunca `git add .` nem `-A` a partir da raiz enquanto houver pasta privada no disco: o `.gitignore` segura hoje, mas é a única barreira nesse comando.
