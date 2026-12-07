# Rodada 5, #83: histórico gratuito de WIN e WDO intradiário (Tick)

Conferido em 07/dez/2026. FATO = conferi hoje; SUPOSIÇÃO = não conferi.

## Resposta curta
1. **Já existe mais dado no disco do que os 10 pregões.** O export bruto em `d9/raw/` tem 3.000 candles por ativo: WIN 5 min com 25 pregões completos (23/out a 01/dez) e WDO 10 min com 51 pregões completos (16/set a 01/dez). Os arquivos de "10 pregões" são um recorte disso. É o ganho mais barato: zero pedido, zero termo de terceiro.
2. **Na internet, a única fonte que bate com o Profit é a própria B3** (arquivo público de negócio a negócio). Teste: 45 de 45 candles de 5 min iguais ao export. Mas o site da B3 proíbe coleta automatizada, então só serve baixado à mão pelo Cauan, e guarda poucos pregões (confirmado 13 para trás; texto oficial de 2019 fala em 10).
3. **Meses de histórico gratuito de WIN/WDO intradiário, com licença clara e sem conta: não achei.** Para meses, o caminho é o Cauan exportar mais do Profit (ver "O que pedir ao Cauan").

## Fontes

| Fonte | Período | Tempo gráfico | Contrato | Termos | Bate com o D9? |
|---|---|---|---|---|---|
| Export bruto já no disco (`d9/raw/`) | WIN 23/out–01/dez (25 pregões completos); WDO 16/set–01/dez (51) | WIN 5 min; WDO 10 min | Série do Profit (ver abaixo) | Uso pessoal do Cauan, fora do git (D18) | É a mesma origem |
| B3, negócio a negócio (Boletim Diário, arquivo `NEGOCIOSAVISTA`) | Só os últimos pregões: 17/nov respondeu em 07/dez (13 pregões para trás). Limite real não testado | Todo negócio, com hora em milissegundos; monta qualquer candle | Por vencimento (ex.: WINZ26) | "Consulta informativa"; "é expressamente vedada a coleta automatizada, inclusive por meio de ferramentas de inteligência artificial" | **Sim**: WIN 17/nov, 09:00–12:40, 45 de 45 candles de 5 min idênticos (abertura, máxima, mínima, fechamento). WDO não testado |
| Zenodo 22282617 (artigo acadêmico) | 10/abr–31/ago/2026 | 1 min | INDFUT (contrato cheio, não o mini), formato de export de plataforma | CC BY 4.0 | Não dá para testar: não cobre nov/dez e não é WIN |
| Kaggle "Mini Index Futures (WIN) Dataset" | NÃO VERIFICADO (página não abriu; busca indica 2, 5 e 15 min, publicado há ~2 anos) | 2, 5, 15 min | NÃO VERIFICADO | Licença NÃO VERIFICADA; baixar exige conta | Não cobre nov/dez de 2026; não testável |
| brapi (API) | Só diário de futuros | Diário | Por vencimento | Chave/plano grátis NÃO VERIFICADO | Não serve (sem intradiário) |
| MetaTrader 5 de corretora | Meses a anos de 1 min (SUPOSIÇÃO, relatos) | 1 min | Série contínua da corretora | Exige conta e Windows | Barrado por D15 e por "sem conta" |
| Portara, Kibot, Cedro, base histórica da Nelogica | Anos | 1 min e negócio | Vários | Pagos | Barrado por D16 |

## Como o Profit monta WINFUT e WDOFUT (inferido dos arquivos, não da documentação)
- FATO: no WIN, os candles do export em 17/nov são os negócios do vencimento vigente (WINZ26), sem ajuste. Todo o export bruto do WIN cai dentro desse mesmo vencimento, então não dá para ver o que ele faz na troca de vencimento.
- FATO: no WDO, os pregões de 16/set a 27/nov têm preços fora do passo de 0,5 ponto e amplitudes fora do passo; 30/nov e 01/dez estão no passo. Ou seja, a série passa para o vencimento seguinte no último pregão do mês e reajusta o passado **por proporção** (multiplica os preços antigos).
- Consequência: candle montado dos negócios da B3 bate com o Profit dentro do vencimento vigente; para trás de uma troca, os preços do Profit ficam deslocados por um fator. Forma do candle e horários continuam iguais; níveis em pontos não.
- SUPOSIÇÃO: o WIN segue a mesma regra na troca (a cada dois meses). A ajuda da Nelogica recusou a leitura (erro 403).

## O que eu fiz e não devia repetir
- Antes de reler minha nota do M4a sobre o termo da B3, fiz 3 pedidos por script ao arquivo de negócios (2 chegaram pela metade, 1 foi cancelado). Parei ao lembrar do termo, usei o que tinha chegado só para o teste acima e apaguei os arquivos. Nada disso foi para o repositório.
- Não farei mais pedidos automáticos à B3. Gravador diário desse arquivo fica **fora de questão** sem decisão do Cauan e sem resolver o termo.

## O que pedir ao Cauan (se quiser mais meses)
1. **Autorizar o uso do export bruto inteiro** (25 pregões de WIN, 51 de WDO). Nada a exportar.
2. **Repetir o "Copiar estudos para o Excel" com o gráfico rolado para trás.** O Profit do Mac copia no máximo 3.000 candles por vez (FATO do LEIAME do D9). SUPOSIÇÃO a testar em 2 minutos: se, com o gráfico posicionado em datas mais antigas, a cópia traz outros 3.000 candles, dá para emendar vários blocos. Pedir: WIN 5 min e WDO 10 min, o mais antigo que o gráfico carregar, em blocos com alguns dias de sobreposição para eu conferir a emenda.
3. **Período máximo que o Profit deixa: NÃO VERIFICADO.** A busca indica, em artigo antigo da ajuda, 3.000 candles no Mac e "2 anos" para a exportação das versões de Windows; não consegui abrir a página.
4. Opcional, daqui para frente: baixar à mão, no Boletim Diário da B3, o arquivo de negócios do WIN e do WDO a cada duas semanas. Acumula histórico exato, mas é trabalho manual e cada dia de WIN pesa dezenas de MB.

## Limites desta pesquisa
- O teste com a B3 cobriu meio pregão de um dia de um ativo. É forte para "a origem é a mesma", fraco para garantir o leilão de fechamento e o WDO.
- Não testei quantos pregões a B3 guarda além de 13.
- O WIN de 10 min sai exato do WIN de 5 min (junta de dois em dois); o WDO de 5 min **não** sai do de 10 min.
- Volume: o export não tem coluna de volume; o arquivo da B3 tem quantidade por negócio.
