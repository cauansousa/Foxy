# Revisão Lupa 5: #33 (F4, medição Binance x oráculo, Tick)

Lupa, 02/dez/2026. Só este arquivo foi escrito. Não parei nem reiniciei o coletor.

## Veredito: **Pronta.**

Pode ir para o repo público: `harness/tools/oracle-gap/gap.py`, `harness/rounds/f4-oraculo.md` e a mudança em `harness/autostart.sh`, por nome. Dois ajustes de texto e um de código ficam como detalhe, nenhum segura.

Registro corrigido: a D29 foi aprovada pelo Cauan ("fica assim"). Nas revisões 3 e 4 eu a tratei como pendente; não está mais.

## O que eu conferi (fato)

- **Só leitura e gasto zero.** O script faz uma consulta de preço na Binance e chamadas de leitura (`eth_call`, último bloco) em RPC público. Não assina, não envia transação, não lê `contracts/.env`, não usa biblioteca fora do Python. Ritmo: 6 pedidos a cada 30 s.
- **Nenhum segredo.** Sem chave, sem token, sem endereço de carteira. Os três endereços no código são contratos públicos da Chainlink. O `User-Agent` é genérico. Nada pessoal do Cauan no script, no relatório ou no diff do `autostart.sh` (caminhos saem de `$HOME` e da pasta do repo).
- **Dados fora do git.** `harness/tools/oracle-gap/data/` está no `.gitignore` e o `git check-ignore` confirma. O relatório traz só médias e extremos, nenhuma linha do CSV.
- **Os feeds são os que o relatório diz.** Perguntei direto à rede (leitura): os dois endereços de preço respondem "BTC / USD" com 8 casas, o terceiro "USDT / USD" com 8 casas, e o do sequenciador responde como feed de status. Bate com a tabela.
- **Conta da diferença: correta.** Diferença = Binance menos oráculo, em dólar e em pontos-base sobre o preço do oráculo; o sinal está explicado na saída.
- **Conversão do USDT: correta.** Preço em USDT vezes o feed USDT/USD dá preço em dólar, e é isso que o código faz. Refiz de cabeça com os números do relatório: bruto menos o desconto do USDT dá o convertido, a menos de arredondamento.
- **Idade do preço pelo relógio da rede**, não do Mac: confere no código.
- **Afirmações sobre a Foxy:** o repo de fato não fixa o endereço do feed (entra por variável no deploy, pelo `contracts/README.md`), e não achei registro de deploy. Li só arquivos versionados.
- **Coletor rodando:** o serviço está ativo, nunca saiu, e a última linha do CSV tinha 22 s quando olhei. O `summary` rodou e dá números da mesma ordem dos do relatório, agora com 22 amostras.

Não conferi: o diretório da Chainlink de onde vieram os limites de desvio e de tempo (o Tick marca um deles como não verificado; os outros eu também não vi). Os intervalos medidos até aqui são compatíveis com a tabela.

## Achados

**33.1 DETALHE (texto, vai a público): "O que sobra é o atraso do oráculo" está escrito como fato e é hipótese.** Cenário: alguém usa a frase para dimensionar o M5 só pelo atraso. O resíduo também pode vir de a Binance ser uma bolsa só enquanto o oráculo agrega várias, e do atraso do próprio feed USDT/USD (nas amostras ele chegou a alguns minutos de idade). Com 22 amostras não dá para separar. Trocar por "a hipótese principal para o que sobra é o atraso".

**33.2 DETALHE (texto): "A maior parte da diferença bruta é o USDT"** vale para estes minutos. O desconto do USDT muda com o tempo; a frase deveria dizer "nesta amostra". O resto do relatório já é cuidadoso: diz que é parcial, que não sustenta percentil nem pior caso, e que o último negócio não é a máxima nem a mínima do candle.

**33.3 DETALHE (código): depois de uma pausa longa o coletor dispara amostras em rajada.** Cenário: o Mac dorme 8 horas (tampa fechada na bateria; o `caffeinate` não segura isso). Ao acordar, o relógio interno do laço está 8 horas atrás e ele coleta uma amostra por segundo, cerca de mil seguidas, até alcançar. Resultado: o RPC público pode limitar e as leituras falham bem na volta, e as amostras ficam amontoadas num trecho só, pesando demais na média. Correção simples: se estiver atrasado mais que um intervalo, recomeçar a contagem do agora. Pode entrar na próxima vez que o Tick mexer; não precisa parar o coletor hoje.

**33.4 DETALHE: buraco na coleta não aparece no resumo.** O `summary` conta leituras falhas, mas não diz se houve horas sem amostra nenhuma (Mac dormindo, serviço parado). Cenário: três dias "de coleta" com uma noite inteira faltando, justamente a do movimento forte, e a conclusão do M5 sai como se cobrisse tudo. Mostrar o maior intervalo entre amostras resolve.

**33.5 Para o M5 e para o deploy, não para esta tarefa:** `docs/TESTNET.md` dá como exemplo de tolerância de preço velho um valor de cerca de uma hora. O relatório mostra o oráculo de teste andando de 2 em 2 minutos. Suposição minha: o exemplo foi escrito sem olhar o feed real. Quando houver dias de coleta, a tolerância do deploy deve sair da medição, e isso toca liquidação: passa por revisão antes.

## O que continua valendo

- M5 segue bloqueado, como o próprio Tick escreve. Esta entrega é a régua, não a medida.
- Termos de uso da Binance e do RPC público não foram lidos por ninguém. Uso local, de leitura, com dado que não sai da máquina: aceito. Publicar os CSVs seria outra conversa.
- Fora desta tarefa, já apontado na revisão 3: o `autostart.sh` mantém o gráfico no ar com a chave dos indicadores ligada, acessível pelo Tailscale. Só `serve`, nunca `funnel`.
