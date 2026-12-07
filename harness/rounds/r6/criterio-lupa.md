# Rodada 6 (#88): critério de julgamento do mapa estimado de liquidações e crítica do plano

Lupa, 07/dez/2026. Escrito antes de qualquer dado real passar pelo mapa. Não rodei nem medi nada. Sem fórmula, sem parâmetro do método, sem valor do Profit. Só este arquivo foi escrito.

**Este critério substitui a seção 2 de `harness/rounds/r4/revisao-lupa-2.md`.** O arquivo de hash do mapa deve passar a citar este.

## 1. O conflito com a minha régua de 04/dez: **eu cedo. O mapa pode ir para a tela agora, com seis condições.**

Não há dois textos para registrar, a menos que alguma condição seja recusada.

**Por que mudo:** em 04/dez o mapa era ideia do time, e o risco era ele ler estimativa como fato. Agora ele disse que é este o dado que lê, e já o lê num site que também estima, sem conferência nenhuma. A tela é só dele. Segurar 30 dias não o protege de nada: ele continua olhando o do site. O que eu protegia continua protegido de outro jeito: nenhuma conclusão tirada do mapa, e o resultado da conferência à vista.

**O que eu não mudo:** o mapa é modelo. Parecer com o do site não confere nada. O rótulo "estimado" não sai nunca.

**Condições para ir à tela (cada uma com o cenário que evita):**

- **C1. BLOQUEIA sem isto: coluna desenhada não é redesenhada.** Cada coluna mostra o que o mapa dizia naquele instante, com o que se sabia naquele instante. Cenário: como a zona termina onde o preço a varre, o passado do mapa sempre parece ter acertado ("o preço foi buscar todas"). Isso é da construção do desenho, não mérito. Se, além disso, o passado for recalculado com dado posterior, a ilusão dobra. Vale também para o passado repreenchido.
- **C2. IMPORTANTE: intensidade com referência absoluta.** "Relativa à janela" sempre mostra uma zona forte, mesmo com mapa ralo. Cenário: no primeiro dia o mapa explica uma fração mínima dos contratos em aberto e a tela mostra zonas na cor máxima. Ao lado da escala: quanto vale a cor cheia e que fração dos contratos em aberto o mapa explica. São números, não aviso.
- **C3. IMPORTANTE: os "níveis mais fortes acima e abaixo com distância" só entram se forem exatamente as zonas que a conferência julga.** Uma definição só, travada com hash, usada pelo painel e pela conferência. Cenário: o painel destaca um nível por uma regra e a conferência mede outra coisa; o número da qualidade passa a não falar do que ele lê. Sem as palavras alvo, ímã, suporte, resistência, "vai buscar". Se a definição única não ficar pronta para a primeira entrega, o painel sai só com os dois acumulados, lado a lado.
- **C4. A linha da conferência está na tela desde o primeiro dia** (seção 2.6), e fica lá com resultado bom ou ruim.
- **C5. Versão travada antes do primeiro dado real, incluindo a escolha entre o método já travado e o do Claude Code.** Depois que alguém vir o mapa sobre o preço, qualquer mudança é versão nova, e a conferência recomeça do zero. Cenário: o mapa não se parece com o do site, ele reclama, o time ajusta até parecer. Isso é ajuste olhando resultado, e o site não é gabarito. **Ninguém raspa o site de referência** para calibrar ou comparar: o dado de lá é pago.
- **C6. Nunca na mesma cor nem no mesmo desenho do livro real**, e o preço dos futuros aparece como linha própria no mapa. Cenário: zona desenhada sobre o gráfico spot fica deslocada pela diferença entre os dois preços, e ele mede distância no preço errado.

**Continua preso até passar (seção 2):** frase, %, "sugiro", o leitor ou a sombra usando o mapa como variável, e zona do mapa como alvo de saída no M8.2.

## 2. Critério da conferência

### 2.1 O que se pergunta (duas perguntas, escritas antes)
- **P1, a que ele usa:** uma zona intensa é alcançada pelo preço com mais frequência do que uma zona ao acaso à mesma distância e do mesmo lado? Desfecho só com preço dos futuros. Não depende de liquidação gravada.
- **P2, se o mapa tem a ver com liquidação:** quando o preço atravessa uma zona intensa, aparece mais liquidação gravada, do lado esperado, do que ao atravessar faixa não marcada?
- **Fora deste critério:** o que o preço faz depois de chegar (reverte, acelera). Isso é trabalho da sombra, com a régua dela.

### 2.2 Unidade e independência
- **Um congelamento por dia, em hora fixa** escolhida antes. O mapa daquele instante usa só dado que já tinha chegado (pela hora de chegada gravada), e vale por 24 horas. Janelas não se sobrepõem.
- **Zona intensa:** definição única (C3), que não depende da janela escolhida na tela nem do piso que ele ajustar. Número máximo de zonas por lado por dia, fixo.
- N conta zonas; o intervalo reamostra **dias inteiros**.

### 2.3 Base
- **P1:** faixas não marcadas, do mesmo lado e na mesma classe de distância, tiradas dos outros dias de congelamento, na mesma classe de volatilidade recente. As classes são fixadas antes. Ao lado, como secundária: a faixa espelhada do outro lado no mesmo instante.
- **P2:** as faixas não marcadas atravessadas **no mesmo movimento**, do mesmo lado. Controla a pressa do mercado naquele dia.
- Sem a mesma distância o mapa ganha só por marcar perto do preço; com zonas demais, "o preço tocou uma zona" é certo. Por isso o máximo por lado.

### 2.4 Liquidações que a Binance publica só em parte
- A amostra traz no máximo uma liquidação por segundo. Somar volume subestima justamente as cascatas.
- **Medida de P2: fração dos segundos da travessia com liquidação do lado esperado**, não volume. O teto de uma por segundo joga contra o mapa, não a favor: se passar, passou com o viés contrário.
- Liquidação do lado errado não conta a favor.
- P2 julga só o mapa da Binance. Para outras bolsas o Tick diz antes se o fluxo é completo ou amostra.

### 2.5 Vitória, pontos fixos e parada
- **Pontos fixos: 200, 400 e 800 zonas intensas, nunca com menos de 30 dias.** Fora desses pontos ninguém calcula resultado, nem o time.
- **Vitória em cada pergunta:** intervalo de 99% da diferença acima de zero, com os dois lados (acima e abaixo) no mesmo sentido.
- **P1 vence:** o mapa pode entrar na sombra como variável, em versão nova da sombra. Frase, % e sugiro continuam pela régua da sombra.
- **P2 vence e P1 não:** o mapa indica onde há liquidação, mas o preço não vai lá mais do que iria. Fica na tela; nada se destrava.
- **Nenhuma vence aos 800:** "não passou". O mapa continuar na tela passa a ser decisão do Cauan, no painel, com o resultado na frente.
- **Exclusões:** dia com buraco no dado de entrada antes do congelamento, ou buraco do fluxo durante as 24 horas, sai e é contado. Mais de 20% de dias excluídos: sem veredito naquele ponto.
- Versão nova do mapa (inclusive a agregada com outras bolsas): contagem própria, do zero. Não herda a da anterior. O relatório diz quantas versões já houve.

### 2.6 O que a tela mostra sobre a própria qualidade
- Até o primeiro ponto: "conferência: N zonas em D dias · sem amostra".
- Em cada ponto fixo: os dois números com intervalo, zona intensa contra zona ao acaso, e "passou" ou "não passou". Atualiza só nos pontos.

### 2.7 Hash e minha conferência
Definições (hora do congelamento, zona intensa, classes, horizonte, exclusões) e código da conferência com hash no remoto **antes do primeiro congelamento contado**. Eu refaço à mão uma amostra de zonas em cada ponto.

## 3. Crítica do plano

- **IMPORTANTE: o histórico de 2022 a mai/2026 não é só "desenho".** Desenhar o passado com o preço por cima é ver resultado. Pode, mas só depois de C5, e sabendo que a partir daí esse período está gasto para escolher qualquer coisa do mapa. **Opção que eu aceito:** rodar a P1 uma vez nesse período, com a versão travada e este critério, como resultado secundário e rápido. Uma rodada por versão. Ela não substitui a conferência ao vivo nem destrava nada. Suposição: os arquivos em disco trazem contratos em aberto em passo curto; o Tick confirma.
- **IMPORTANTE: Mac dormindo.** Contratos em aberto de minuto e liquidações não têm repreenchimento. Cenário: três horas sem gravar no dia mais movimentado, como em 03/dez; o dia sai da conferência e o mapa da tela fica com posição que não viu abrir. Com 20% de dias excluídos não há veredito. Vale resolver antes de contar.
- **IMPORTANTE: outras bolsas (fatia B).** Termos de uso não lidos, limite por IP em cada uma, e três gravadores a mais para dormir junto com o Mac. Gravar já é razoável; entrar na tela só como versão nova, com a contagem dela.
- **Detalhe:** a escolha entre os dois métodos (o travado e o do Claude Code) tem de ser feita por argumento, com dado inventado. Não rodar os dois em dado real para ver qual fica melhor.
- **Detalhe:** janela de 30 dias só se cada coluna puder ser calculada com o que existia no instante dela (C1). Se não puder, não entra.
- **Dizer ao Cauan antes, em uma frase cada:** o nosso mapa não vai se parecer com o do site (uma bolsa, sem posições antigas, outro modelo); nos primeiros dias é ralo; e pode não ganhar de zonas ao acaso, caso em que ele verá isso na própria tela.

## Está bom para seguir
Rótulo "estimado · futuros · Binance" como nome do dado; lentes, caixa que soma, confluência e outras moedas fora; método e parâmetros fora do git; conferência só em dado futuro e desde o primeiro dia; nenhum prazo prometido; tela sem copiar marca nem visual da referência.

## O que eu não sei
Se o método do Claude Code difere do travado em 04/dez (não li a comparação; ela não existe ainda). Até onde cada bolsa deixa repreencher. Se 200 zonas em 30 dias é alcançável com o máximo por lado que o Pavio escolher: se não for, o primeiro ponto chega mais tarde, não se baixa a régua.

---

## Conferência das definições da versão 2 do mapa (#74), antes do hash (07/dez/2026)

**Veredito: ainda não. Três mudanças pequenas antes de gravar o hash (V1 a V3). O resto passa.**

**Conferido (fato):**
- Os dois arquivos do núcleo têm o mesmo hash de 04/dez: nada mudou neles. A comparação com o método pedido pelo Claude Code foi feita por argumento, sem dado real (C5).
- Li os três arquivos novos inteiros. Rodei os testes em dado inventado: 24 passam (16 da série, 8 do núcleo).
- Chave desligada, origem não fixada, pasta de saída inexistente: nenhum dado real passou.
- O gerador recusa rodar com a chave desligada, sem o hash commitado e no remoto, ou com arquivo travado diferente do hash.
- C1: a coluna de um instante usa só intervalos até aquele instante e não depende do que vem depois (há teste). Coluna escrita não é refeita; dado atrasado só serve às seguintes. Vale também para o passado repreenchido.
- C2: valor absoluto por célula e fração explicada em cada coluna. C3: uma definição só de zona intensa, com máximo por lado, independente da janela e do piso.

**As quatro escolhas dele:**
1. **Janela não recomeça a contagem: aceito, e é a escolha certa.** Recomeçar faria a mesma coluna mudar conforme a hora em que se olha.
2. **Dado atrasado nunca refaz coluna, e a repreenchida leva marca: aceito.**
3. **Zona intensa em grade relativa ao preço, máximo fixo por lado e piso em fração dos contratos em aberto: aceito.** Os números têm origem escrita e nenhum veio de dado.
4. **Varredura pelo preço negociado, não pelo de marcação: aceito**, declarado como limite.

**O que muda antes do hash:**
- **V1 (segura): a origem não está no hash nem tem trava.** O texto diz "mudar a origem é versão nova", mas ela mora no arquivo da chave, fora do hash. Cenário: depois de ver o mapa, alguém move a origem para pegar mais passado ou cortar um começo feio; todas as colunas mudam e nada registra. Pedido: o gerador grava a origem na primeira rodada e recusa rodar se ela mudar; e a origem entra como linha de comentário no arquivo de hash, no commit que liga a chave.
- **V2 (segura): a grade que vai para a tela não diz de quando é a última coluna.** Cenário: o gravador para por duas horas; os níveis mais fortes e a fração explicada de duas horas atrás continuam na tela como se fossem de agora. Pedido: a grade leva o instante da última coluna; a tela (Viga) esvazia o painel quando ele está velho, como já faz com o livro.
- **V3 (segura até o Tick dar um número): o limite que separa "ao vivo" de "atrasado" foi posto sem medir o atraso normal de chegada.** Cenário: o dado da bolsa chega normalmente perto desse limite; boa parte das colunas ao vivo sai marcada como atrasada, a conferência as exclui e nunca chega a veredito. É número de encanamento: pode ser medido agora nas horas de chegada já gravadas, sem ver mapa nenhum.

**Detalhes (não seguram o hash, mas ficam escritos):**
- Se a pasta de saída for apagada e refeita, as colunas saem diferentes onde houve dado atrasado. Regra: não se apaga; se acontecer, é evento declarado. A conferência (#91) guarda cópia própria das zonas no instante do congelamento e não relê depois.
- Buraco que nunca é repreenchido, com o preço indo e voltando dentro dele, deixa no mapa zona que já foi varrida. Declarar no método.
- A linha da conferência chega à tela como texto livre lido de um arquivo. No #91 o formato fica fixo e o código que escreve entra no hash, para não virar porta de frase.
- Duas execuções do gerador ao mesmo tempo escreveriam a mesma coluna duas vezes. Uma trava simples resolve.
- **Alerta para o #91:** por construção, as zonas intensas tendem a cair sempre nas mesmas distâncias do preço. Pode faltar faixa não marcada na mesma classe de distância para servir de base. Pensar a base com isso em mente antes de travar; a régua não se afrouxa.

**Testemunha (hashes dos arquivos que eu li; mudam com V1 a V3):** série-parâmetros `3332c86a…`, série `3aa3b2e8…`, gerador `bff31dfd…`.

### Registro (07/dez, depois): linhas reais vistas pelo Pavio e estado de V1 a V3
- O Pavio declarou que, ao conferir o formato da lista do Tick, viu na tela quatro linhas reais de entrada (ordem de grandeza dos contratos em aberto e do preço dos futuros), depois de ter escrito e me mandado os parâmetros. **Conferi:** o arquivo de parâmetros da série tem hoje o mesmo hash que eu anotei quando o li (`3332c86a…`), e o núcleo segue com o hash de 04/dez. Nenhum parâmetro mudou depois de ele ver. O piso da zona é fração dos contratos em aberto, não valor absoluto, então a ordem de grandeza vista não o informa. **Sem efeito; fica registrado.**
- **V1, V2 e V3 ainda não estão no código** (reli a grade e o gerador: mudaram só os nomes para a tela). O veredito continua "ainda não" até entrarem. O limite de atraso (V3) deve sair da medida do Tick, não das quatro linhas vistas.

### Reconferência da versão 2 do mapa (#74), 07/dez: **ok, pode gravar o hash**
- **V1 atendido:** o gerador grava a origem na primeira rodada e recusa rodar se a chave apontar outra origem ou outra versão. A origem entra como comentário no arquivo de hash no commit que liga a chave (isso eu confiro nesse commit).
- **V2 atendido:** a grade leva o instante de fechamento da última coluna; a tela (#90) já esvazia o painel quando ele fica velho.
- **V3 atendido de outro jeito, e melhor:** o limite saiu de dentro do mapa. A coluna guarda o atraso medido e não julga; o limite passa a morar nas definições da conferência, que só recebem hash depois da medida do Tick. O hash do mapa fica sem número não medido.
- Também entraram: trava contra duas execuções, o limite do buraco não repreenchido declarado, e a regra de não apagar a pasta de saída.
- Núcleo e parâmetros da série com os mesmos hashes de antes. 42 testes em dado inventado passam (mapa e M8.2 juntos).
- **Testemunha do que eu aprovei:** parâmetros `f920d57f…`, núcleo `51983b9b…`, série-parâmetros `3332c86a…`, série `0fa96781…`, gerador `04971d94…`.
- Continua valendo: chave desligada até o hash estar no remoto; nenhum dado real passou.

### Conferência do mapa (#91): leitura das definições, antes do hash (07/dez)
**Veredito: definições no caminho certo; duas mudanças antes do hash (F1 e F2). Não li ainda o código (`conferencia.ts`, `conferir.ts`); leio antes do hash, que de todo modo espera a medida do Tick.**

**As seis escolhas dele:**
1. **Buraco do fluxo tira o dia só da P2: aceito.** A P1 usa só preço, que se repreenche. Condição: F2.
2. **"Mesmo movimento" = mesmo dia e mesmo lado: aceito, com F1.**
3. **Liquidação atribuída à faixa pelo preço médio de execução: aceito.**
4. **Cada dia avaliado uma vez, congelamento copiado e não relido: aceito.** É o que eu pedi.
5. **Desfecho pelo candle negociado dos futuros: aceito.**
6. **Dia sem zona intensa é dia válido com zero zonas: aceito.**

**Base da P1 pela média das duas posições vizinhas quando não há faixa livre na mesma posição: aceito.** O argumento fecha: a chance de alcance cai cada vez mais devagar com a distância, então a média das duas vizinhas fica igual ou acima da taxa verdadeira, e o erro joga contra o mapa. Nunca uma vizinha só: certo.

**O que muda antes do hash:**
- **F1 (segura): a base da P2 tem o mesmo problema de distância que a P1 resolveu.** Hoje a base são todas as faixas não marcadas tocadas no dia, do mesmo lado. Quando uma zona é tocada, todas as faixas mais perto do preço também foram; as mais longe, só às vezes. A base fica feita quase só de faixas mais próximas do ponto de partida. Cenário: liquidação cresce quanto mais longe o preço vai no dia, com ou sem mapa; a zona "ganha" da base só por estar mais longe. **Pedido:** mesma regra da P1: base pelas vizinhas simétricas (uma de cada lado, as duas tocadas e não marcadas), nunca só as de mais perto. Zona sem as duas fica fora e é contada.
- **F2 (segura): a P2 precisa de amostra mínima própria.** Como ela conta menos dias que a P1, pode chegar a um ponto fixo com um punhado de zonas. **Régua, fixada agora:** a P2 só tem veredito num ponto se tiver pelo menos 30 dias com fluxo inteiro e 100 zonas tocadas com base. Abaixo disso, "P2: sem amostra" naquele ponto. Não muda os pontos, que continuam contados pela P1.

**Detalhes (ele decide antes do hash):**
- A exclusão por "coluna faltando ou atrasada nas 24 h anteriores" é mais dura do que o critério pede: dado que chegou atrasado, mas antes do congelamento, já está na coluna do congelamento. É o lado conservador, custa só amostra; se as exclusões encostarem em 20%, é o primeiro lugar a olhar, e mexer depois é versão nova.
- **O que a vitória da P1 prova:** que a zona intensa é alcançada mais do que uma faixa qualquer à mesma distância. Não prova o motivo. As zonas nascem de onde o preço esteve, então parte do efeito pode ser só "o preço andou nessa direção há pouco". A faixa espelhada, que ele já pôs como secundária, ajuda a ler isso. Dizer junto do resultado.
- O limite de atraso segue provisório; sem hash antes da medida, como ele escreveu.
