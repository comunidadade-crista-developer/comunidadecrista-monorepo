# **Gate E11.6 complementar — Análise dos resultados e correcção**

Os resultados do backend são muito positivos. A autorização transaccional com `FOR NO KEY UPDATE` passou nos cinco cenários de concorrência determinística e em todas as regressões.

Temos também bons resultados no benchmark. Já no frontend, identifiquei a causa do erro: utilizei incorrectamente a estrutura de dados da API de cobertura JavaScript do Playwright.

Devemos corrigir o teste sem enfraquecer as suas asserções de segurança.

## **1. Backend — Validação concluída**

Suite integral

## **745/745**

59 ficheiros de testes

Regressões específicas

## **94/94**

5 ficheiros de testes

Execução inicial

5/5

Primeira repetição

5/5

Segunda repetição

5/5

Terceira repetição

5/5

Execuções dos novos cenários de concorrência

## **20/20**

Ficaram validadas as duas ordens possíveis entre uma decisão administrativa e uma despromoção, bem como entre uma decisão e um pedido de apagamento da conta.

O quinto cenário é especialmente relevante: confirma que uma denúncia submetida pelo próprio administrador e uma decisão administrativa concorrente conseguem terminar sem o ciclo de bloqueios que identificámos.

**Não recomendo novas alterações aos bloqueios do backend neste momento.** Temos evidência concreta de que a correcção funciona nos cenários investigados.

Isso não equivale a uma garantia absoluta de inexistência de deadlocks em todas as combinações possíveis de operações.

## **2. Benchmark — Análise dos 195 planos SQL**

Analisei o ficheiro `benchmark-E11.6.json` completo, incluindo os planos de execução, os buffers, as estratégias de agregação e os tempos individuais.

Confirmei também que os mínimos, medianas e máximos apresentados no resumo correspondem exactamente aos tempos registados nos respectivos planos.

Combinações avaliadas

## **39**

Filtros, volumes e páginas

Medições analisadas

## **195**

5 amostras por combinação

### **Resultados consolidados**

| Cenário          | Denúncias | Intervalo das medianas | Máximo    |
| ---------------- | --------- | ---------------------- | --------- |
| Pequeno          | 1 000     | 1,03–2,58 ms           | 2,87 ms   |
| Médio            | 10 000    | 7,98–10,94 ms          | 11,15 ms  |
| Elevado          | 100 000   | 101,67–154,90 ms       | 249,96 ms |
| Elevado desigual | 100 000   | 94,03–135,76 ms        | 163,94 ms |

**Maior mediana por cenário**

Pequeno

2.58 ms

Médio

10.94 ms

Elevado

154.90 ms

Elevado desigual

135.76 ms

0 ms125 ms250 ms — orçamento

### **Comparação com os critérios definidos**

Maior mediana observada

## **154,90 ms**

/ 250 ms

38% abaixo do orçamento proposto.Maior tempo individual observado

## **249,96 ms**

/ 500 ms

50% abaixo do orçamento proposto.

**39/39 combinações dentro dos limites**

Os resultados satisfazem os dois critérios preliminares que estabelecemos, mesmo com 100 000 denúncias.

## **3. Análise dos planos PostgreSQL**

O aspecto mais interessante não são apenas os tempos obtidos, mas a estratégia que o PostgreSQL escolheu para executar a consulta.

Todos os 195 planos analisados seguem essencialmente esta estrutura:

**posts**

Sequential Scan

**reports**

Sequential Scan

**Hash Join**

Relaciona denúncias e publicações

**Hash Aggregate**

Calcula as contagens completas por publicação

**Sort**

Ordena os grupos em memória

**Limit**

Devolve a página e verifica a existência de cursor

O SQL capturado confirma que a agregação utiliza contagens condicionais e aplica o filtro através de `HAVING`, preservando os totais históricos.&#x20;

benchmark-E11.6.json



### **Indicadores técnicos**

| Indicador                                  | Resultado      |
| ------------------------------------------ | -------------- |
| Estratégia de junção                       | Hash Join      |
| Estratégia de agregação                    | Hash Aggregate |
| Ordenação                                  | Em memória     |
| Maior memória reportada por nó hash        | 3 217 kB       |
| Escrita em ficheiros temporários por spill | Zero           |
| Leitura de ficheiros temporários por spill | Zero           |
| Maior tempo de planeamento                 | 1,547 ms       |
| Utilização de Index Scan nos planos        | Nenhuma        |

A configuração utilizada foi PostgreSQL 17.12, com `work_mem` de 4 MB, `temp_buffers` de 8 MB e `shared_buffers` de 128 MB.&#x20;

benchmark-E11.6.json



### **A ausência de Index Scan constitui um problema?**

Não, neste caso.

A consulta precisa de analisar uma parte considerável das denúncias para calcular os totais completos por publicação. A leitura sequencial combinada com hash join e agregação hash é uma escolha razoável para os volumes e distribuições testados.

Acrescentar um índice apenas porque o PostgreSQL escolheu um `Sequential Scan` não seria uma optimização fundamentada.

## **4. Comportamento dos filtros com 100 000 denúncias**

Distribuição equilibrada

Distribuição desigual

0 ms45 ms90 ms135 ms180 msTodasAbertasMantidasRemovidasRetiradas

Medianas da primeira página, em milissegundos.

O caso mais exigente foi o filtro `open`, na primeira página do cenário elevado com distribuição equilibrada.

A distribuição desigual não provocou uma degradação significativa. Nenhuma das suas combinações ultrapassou os limites definidos.

### **Decisão técnica proposta**

**Manter a consulta SQL e os índices actuais para o MVP.**

Não encontro nos resultados uma necessidade demonstrada de:

- Novos índices.
- Tabelas de agregação materializadas.
- Contadores históricos adicionais.
- Cache Redis das consultas administrativas.
- Alterações ao `work_mem`.

Introduzir essas optimizações agora aumentaria a complexidade sem um benefício suficientemente demonstrado.

O benchmark deverá servir como referência para futuras avaliações, especialmente quando tivermos dados reais de utilização.

### **Limitações da avaliação**

O benchmark mede a consulta SQL isolada, utilizando tabelas temporárias e dados sintéticos.

Não mede a latência HTTP completa, a concorrência de vários administradores, a contenção com outros serviços, nem a fragmentação das tabelas em produção. Cinco amostras por combinação também não são suficientes para estabelecer percentis p95 ou p99 fiáveis.

Portanto, considero o desempenho **adequado para os critérios controlados do MVP**, não uma certificação de capacidade em produção.
