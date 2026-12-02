# Revisão Lupa: #38 (M6.1, gravador do livro spot, Tick)

Lupa, 02/dez/2026. Só este arquivo foi escrito. Não parei nem reiniciei o gravador; ele estava ativo e escrevendo quando olhei.

## Veredito: **Não pronta, por um defeito só (M1). Correção pequena.**

Quase tudo passa, e passa bem. O que segura é que a renovação da foto pode deixar no livro local uma ordem que já não existe na bolsa, dentro do trecho que o arquivo declara "completo". É exatamente o tipo de erro que o gravador existe para não ter (meu I7), e o Tick já tinha avisado que esse caminho não foi testado.

O gravador pode continuar rodando enquanto a correção não entra: o que já foi gravado se salva (ver "O que fazer com os dados já gravados").

## O que eu conferi (fato)

- Li `book.py` inteiro e o `README.md`. Rodei o `summary` (lê só os arquivos locais).
- Serviço `com.foxy.orderbook` ativo, nunca saiu; o CSV cresceu entre duas olhadas.
- `harness/tools/orderbook/data/` está no `.gitignore`, confirmado com `git check-ignore`.
- A Binance devolve o cabeçalho de peso usado nesse endereço (um pedido de peso 1, meu). Então a consulta de orçamento antes da foto funciona de fato, não é enfeite.
- Simulação offline do defeito M1, com a classe do próprio arquivo, sem rede (resultado abaixo).

Não conferi: nada com o Mac dormindo, virada do dia, queda real de conexão. O Tick também não; ele diz isso na nota.

## Critérios

| Critério | Estado |
|---|---|
| Só leitura, gasto zero | **Cumprido.** Dois endereços públicos de dado de mercado; nenhuma escrita fora da pasta de dados. |
| Sem segredo | **Cumprido.** Sem chave, sem token, `User-Agent` genérico, TLS com verificação padrão. Nada pessoal no código, no README nem no diff do `autostart.sh`. |
| Dados fora do git | **Cumprido.** |
| Sem regra de zona | **Cumprido.** Só grava quantidade por faixa. Nenhum limiar de "parede", nenhuma conta. |
| I6 (janela estreita, intensidade relativa) | **Cumprido.** Quantidade absoluta em BTC; cada janela grava onde o trecho completo começa e termina; nada fora dele é gravado; futuros ficaram de fora. O resumo mostra a cobertura real (cerca de 2% para cada lado). |
| I7 (duração da parede) | **Cumprido no desenho, furado pelo M1.** Mínima e máxima por janela saem do fluxo de diferenças conferido por sequência, não de fotos. O README diz o limite de 1 segundo. |
| I8 (faixa em preço absoluto, tamanho medido) | **Cumprido.** Faixa fixa em USDT, bem mais fina que qualquer zona; tamanho medido pelo próprio resumo (cerca de 14 MB por dia sem compactar, no ritmo de 9 minutos). |
| I9 (laço de ressincronização, bloqueio por IP) | **Cumprido.** Teto de 6 fotos por hora, 2 minutos entre fotos, espera crescente até 30 minutos, respeito ao tempo pedido em 429/418/403, e leitura do peso já gasto pelo IP antes de cada foto. Tentativa que falha também conta no teto. Segui os caminhos de falha: nenhum repete foto mais rápido que isso. |
| 33.3 (rajada depois de pausa) | **Cumprido.** Não há fila para alcançar: depois de dormir o fluxo cai ou fica mudo, vira buraco, reconecta com espera crescente e pede uma foto dentro do orçamento. |
| 33.4 (buraco invisível no resumo) | **Cumprido.** O resumo conta buracos marcados e também os sem marca (processo morto, Mac dormindo). |
| Pronto para repo público | **Depois do M1.** Fora isso, sim. |

## M1 IMPORTANTE (segura a entrega): renovação da foto perde eventos e deixa ordem fantasma no trecho "completo"

- **Onde:** quando o preço chega perto da borda do trecho completo, o gravador tira foto nova e mantém o trecho antigo como completo. Depois disso o laço principal descarta todo evento cujo número final é menor ou igual ao da foto.
- **O furo:** enquanto a foto é pedida (o pedido bloqueia), eventos do fluxo ficam na fila. Os que a bolsa emitiu antes do instante da foto são descartados. Para os preços dentro da foto nova isso está certo. Para os preços **fora da foto nova mas dentro do trecho antigo**, a mudança se perde.
- **Cenário:** uma parede de compra longe do preço é cancelada naquele segundo. O livro local continua com ela. Ela só some se alguém mexer exatamente naquele preço, ou se uma foto futura cobrir aquela região. O preço pode voltar até lá sem que nenhuma foto seja pedida, porque a renovação olha a borda do trecho unido, não a região velha. O arquivo registra uma parede firme, com mínima alta, que não existia.
- **Simulação (fato):** foto inicial com parede; foto de renovação mais acima; evento da fila cancelando a parede. Resultado: evento descartado, parede ainda no livro local, trecho declarado completo cobrindo o preço dela.
- **Frequência (suposição):** a cada renovação há boa chance de ao menos um evento cair nessa janela, porque o fluxo manda um por segundo e o pedido da foto leva uma fração disso. Renovações devem ser poucas por dia. O erro é raro por dia e persistente quando acontece, e não se corrige sozinho.
- **Correção sugerida:** na renovação, os eventos mais velhos que a foto continuam valendo para os preços fora do alcance dela (as quantidades do fluxo são absolutas, então aplicar é seguro). Alternativa mais simples: ao renovar, declarar completo só o alcance da foto nova, como já é feito depois de um buraco.
- **Para fechar:** um teste offline desse caso (o Tick listou "renovação de foto na borda" como não testada) e, de preferência, uma conferência periódica dentro do orçamento, gravando quantos níveis divergiram de uma foto nova. Assim o arquivo carrega a prova da própria qualidade, em vez de depender de uma conferência de 6 minutos.

## Detalhes (não seguram)

**M2. Faixa que entra no trecho completo por uma renovação é gravada com mínima zero.** Parece "apareceu nesta janela" quando só passou a ser vista. Forçar uma janela completa depois de cada renovação resolve.

**M3. Até 20 segundos de janelas gravadas como válidas antes de um buraco.** O fluxo mudo só é declarado morto depois desse tempo; as janelas fechadas nesse intervalo repetem o último estado. Quem ler os dados deve descartar as duas janelas anteriores a cada buraco, ou o gravador marca o buraco a partir da última mensagem recebida.

**M4. Primeira janela depois de o Mac acordar pode sair antes de o buraco ser detectado**, com o livro de antes de dormir e a hora de depois. O resumo conta como buraco sem marca; o dado em si fica lá. Mesmo tratamento do M3.

**M5. Mínima e máxima são da faixa, não da ordem.** Uma ordem cancelada e outra posta na mesma faixa no mesmo segundo parecem uma parede só. É limite do formato; vale uma linha no README.

**M6. Sem teto de retenção.** No ritmo medido, alguns GB por ano antes de compactar. Não é problema hoje; a Viga tinha pedido teto.

**M7. O teto de peso depende de um cabeçalho da Binance.** Hoje ele vem. Se um dia não vier, o código lê zero e a checagem deixa de valer; continuam o teto por hora e o intervalo mínimo, que bastam.

## O que fazer com os dados já gravados

Cada foto fica registrada no arquivo com o alcance dela. Até a correção entrar, quem analisar usa, de cada trecho contínuo, só as faixas dentro do alcance da foto mais recente. Fora disso, tratar como suspeito. Nada precisa ser apagado.

## Continua valendo

Termos de uso da Binance não lidos; uso local, dado que não sai da máquina. Só uma bolsa, só spot. Semanas de gravação antes de qualquer % sobre o livro, e sem prazo prometido.

---

## Reconferência (02/dez/2026, depois da correção do Tick)

### Veredito novo: **Pronta.** O M1 está corrigido no código. Falta um passo operacional que não é meu: reiniciar o serviço.

**O que eu conferi (fato):**
- Reli a parte alterada de `book.py`. Na renovação, o livro agora continua na posição do fluxo; evento mais velho que a foto é aplicado só nos preços fora do alcance dela, e dentro do alcance a foto prevalece. Segui os três casos à mão: foto à frente do fluxo, foto atrás do fluxo, e evento que atravessa o número da foto. Os três fecham, e a conferência de sequência continua valendo sem buraco.
- `test_book.py`: 4 testes offline passam aqui. Um deles é exatamente o cenário do M1 (parede cancelada fora da foto nova, em evento que chega depois dela), e ele falharia com o código anterior.
- Continua só leitura, sem segredo, sem regra de zona. A conferência nova custa peso 50 por hora, dentro do orçamento.

**Atenção, operacional:** o processo do launchd é o mesmo de antes da correção (iniciado antes de o arquivo mudar). **O que está sendo gravado agora ainda sai do código antigo.** A correção só vale depois de reiniciar o serviço, o que abre um buraco curto e marcado. Não reiniciei porque a ordem é não parar; fica com o Tick ou com o Maestro. Até lá vale a regra da seção "O que fazer com os dados já gravados".

**Não exercitado por ninguém, ainda:** a renovação de foto ao vivo (o preço não chegou à borda), Mac dormindo, virada do dia. O teste offline cobre a lógica; o caminho real só a gravação vai mostrar. A linha de conferência no arquivo é o que vai dizer.

### Achados novos (não seguram)

**M8 IMPORTANTE para quem for confiar na conferência: ela não enxerga ordem fantasma.** A conferência percorre os níveis que vieram na foto e vê se o livro local tem a mesma quantidade. Um nível que existe no livro local e **não** está na foto (dentro do alcance de preço dela) não é contado. É justamente a cara do M1. Cenário: "divergentes = 0" todo dia com uma ordem fantasma parada no meio do alcance conferido. Correção de poucas linhas: contar também os níveis locais, entre o menor e o maior preço da foto, que a foto não traz e que nenhum evento posterior mexeu. Enquanto não entrar, "divergentes tem que ser 0" no README promete um pouco mais do que a conta entrega.

**M9 DETALHE (commit): há uma pasta `__pycache__` dentro de `harness/tools/orderbook/` e ela não está no `.gitignore`.** Cenário: `git add harness/tools/orderbook` leva os arquivos compilados para o repo público, e eles guardam o caminho local da máquina. Commitar por nome (`book.py`, `test_book.py`, `README.md`) ou ignorar `__pycache__/`.

**M2 a M7 da primeira revisão continuam como estavam** (detalhes). O M2 (faixa que entra no trecho completo sai com mínima zero) fica mais relevante agora que a renovação mantém o trecho antigo: vale resolver junto com o M8.

### Para commitar
`harness/tools/orderbook/book.py`, `test_book.py`, `README.md`, a linha nova do `.gitignore` e a mudança do `harness/autostart.sh`, por nome.
