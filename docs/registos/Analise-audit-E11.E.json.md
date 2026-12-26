# **1. Resultados da E11.E — primeira intervenção**

Backend

## **757/757**

62 ficheiros · 157,85 s

Frontend E2E

## **74/74**

7,7 minutos

Nova baseline funcional

## **831 testes aprovados**

| Verificação               | Resultado               |
| ------------------------- | ----------------------- |
| Formatação global         | Aprovada após correcção |
| Typecheck                 | Aprovado                |
| Typecheck E2E             | Aprovado                |
| Lint                      | Aprovado                |
| Build                     | Aprovado                |
| Drizzle check             | Aprovado                |
| Schema sem drift          | Aprovado                |
| Segurança PWA             | 1/1                     |
| Segurança PWA repetida    | 3/3                     |
| Rate limits               | 21/21                   |
| Suite integral backend    | 757/757                 |
| Suite integral frontend   | 74/74                   |
| Auditoria de dependências | 8 vulnerabilidades      |

A primeira intervenção da E11.E está funcionalmente validada. Contudo, **não devemos fechar o gate de segurança enquanto não tratarmos os resultados da auditoria.**

# **2. Análise do relatório&#x20;**`audit-E11.E.json`

Analisei o JSON completo. Os oito avisos correspondem a **quatro packages distintos**, todos alcançados através de dependências transitivas.

Crítica

# **1**

Alta

# **2**

Moderada

# **4**

Baixa

# **1**

Avisos em dependências de desenvolvimento

# **7/8**

Avisos que também afectam produção

# **1/8**

Fonte: relatório de auditoria fornecido.

## **Packages afectados**

| Package       | Versão instalada | Versão mínima que cobre os avisos apresentados | Avisos |
| ------------- | ---------------- | ---------------------------------------------- | ------ |
| `cross-spawn` | 7.0.6            | 7.1.1                                          | 3      |
| `minimatch`   | 10.2.6 e 11.0.9  | 11.0.10                                        | 3      |
| `glob`        | 11.1.0           | 14.0.0                                         | 1      |
| `semver`      | 7.8.5            | 7.8.6                                          | 1      |

Estas versões mínimas são as indicadas pelo relatório para corrigir o conjunto dos avisos encontrados. Não significam necessariamente que sejam as versões mais recentes disponíveis ou que sejam automaticamente compatíveis com todos os packages que delas dependem.

# **3. Investigação individual das vulnerabilidades**

## **3.1.&#x20;**`cross-spawn`**&#x20;— prioridade imediata**

Crítica

1 crítica + 2 altas

Os três avisos afectam a versão `7.0.6` e estão relacionados com a execução de comandos e interpretação de argumentos no Windows.

O relatório identifica 16 caminhos de dependências, principalmente através de:

- ESLint;
- TypeScript ESLint;
- Vite PWA → Workbox → Glob → Foreground Child.

No teu ambiente Linux, os mecanismos específicos de exploração no Windows não se aplicam directamente. Contudo, isso não justifica manter a dependência vulnerável, especialmente considerando futuros colaboradores que possam utilizar Windows.

Referências do relatório: [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m?utm_source=chatgpt.com), [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh?utm_source=chatgpt.com) e [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f?utm_source=chatgpt.com).

**Decisão proposta:** actualizar para uma versão corrigida da série 7, igual ou superior a `7.1.1`.

## **3.2.&#x20;**`semver`**&#x20;— dependência de produção**

Moderada

Prioridade elevada no projecto

Esta merece atenção especial porque é a única vulnerabilidade identificada no relatório que também afecta uma cadeia de dependências de produção.

**Comunidade Cristã — API**

&#x20;Fastify

&#x20;semver 7.8.5

ReDoS no processamento de intervalos de versões

Uma expressão regular com processamento excessivamente dispendioso pode provocar consumo de CPU quando recebe determinadas entradas.

O relatório não demonstra que os utilizadores da Comunidade Cristã consigam fornecer directamente essas entradas ao `semver`. Portanto, não considero demonstrada uma vulnerabilidade explorável através dos endpoints da aplicação.

Ainda assim, a correcção indicada é uma actualização de patch, de `7.8.5` para pelo menos `7.8.6`.

Referência: [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6?utm_source=chatgpt.com).

**Decisão proposta:** corrigir juntamente com o `cross-spawn`.

## **3.3.&#x20;**`minimatch`**&#x20;— três avisos**

O relatório identifica duas versões instaladas.

| Versão | Problema                                   | Gravidade |
| ------ | ------------------------------------------ | --------- |
| 10.2.6 | Amplificação do processamento de padrões   | Moderada  |
| 10.2.6 | Correspondência incorrecta após `escape()` | Moderada  |
| 11.0.9 | Contabilização incorrecta do peso da cache | Baixa     |

A versão `11.0.10` cobre os três avisos apresentados.

Contudo, devemos ter cuidado: actualizar `minimatch` da série 10 para a série 11 constitui uma alteração de versão principal.

Não quero impor essa mudança globalmente sem verificar a compatibilidade com o ESLint, TypeScript ESLint e Workbox.

Referências: [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249?utm_source=chatgpt.com), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4?utm_source=chatgpt.com) e [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w?utm_source=chatgpt.com).

## **3.4.&#x20;**`glob`**&#x20;— cadeia de compilação PWA**

**Comunidade Cristã — Web**

&#x20;vite-plugin-pwa

&#x20;workbox-build

&#x20;glob 11.1.0

Versão vulnerável

O aviso refere-se à possibilidade de uma pesquisa no sistema de ficheiros continuar depois de ter sido solicitada a sua interrupção através de `AbortSignal`.

A versão corrigida indicada é `14.0.0`.

Esta é a actualização que exige maior prudência, porque implica atravessar três versões principais e afecta directamente a cadeia de compilação da PWA.

Referência: [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4?utm_source=chatgpt.com).

**Não recomendo forçar imediatamente&#x20;**`glob@14`**&#x20;através de um override global.** Devemos primeiro investigar as versões e os requisitos dos packages que dependem dele.

# **4. Avaliação do risco para a Comunidade Cristã**

**cross-spawn**

Corrigir imediatamente

Crítica e altas; cadeia de desenvolvimento.

**semver**

Corrigir imediatamente

Presente na cadeia de produção da API.

**minimatch**

Actualizar com validação de compatibilidade

Três avisos; alteração de versão principal.

**glob**

Investigar a cadeia PWA antes de actualizar

Alteração entre versões principais.

Os oito avisos são resultados reais da auditoria de dependências. Contudo, não temos evidência de uma exploração efectiva da Comunidade Cristã.

A gravidade publicada de uma vulnerabilidade e a exposição concreta do nosso projecto são aspectos relacionados, mas diferentes.

# **5. Sobre a reformatação dos 270 ficheiros**

Não há necessidade de recuperar manualmente a lista original dos avisos do Prettier.

O Git permite-nos identificar os ficheiros modificados, desde que tenhamos uma referência anterior às alterações.

Executa:

```bash
git status --short
git diff --stat
git diff --numstat
git diff --check
```

Podemos também reduzir o ruído das alterações de espaços:

```bash
git diff -w --stat
git diff -w
```

Atenção: `git diff -w` não constitui uma prova de equivalência funcional. O Prettier também pode modificar aspas, pontos e vírgulas, parênteses e outras representações sintácticas.

O facto de termos typecheck, lint, build, migrações e os **831 testes aprovados depois da reformatação** fornece uma boa evidência de preservação do comportamento.

### **Guardar a lista actual**

```bash
git diff --name-only > /tmp/E11-format-files.txt
```

Este comando lista as alterações não preparadas no Git. Se algumas já estiverem no staging, podemos consultá-las adicionalmente com `git diff --cached --name-only`.

### **Estratégia de commits**

Recomendo preservar a baseline actual num commit próprio, depois de reveres o diff e confirmares que não estás a incluir ficheiros sensíveis ou alterações alheias ao projecto.

Mensagem sugerida:

```plaintext
chore: consolidate E11.E security checks and formatting
```

As actualizações de dependências deverão ficar num commit posterior, separado.

# **6. Resolver as permissões do utilizador**

O facto de teres precisado de executar o Prettier como `sudo` merece atenção. É provável que alguns ficheiros tenham sido criados por processos anteriormente executados como root.

Antes de continuar, verifica:

```bash
whoami
```

E lista os ficheiros pertencentes ao root dentro do projecto:

```bash
find . -xdev -user root -printf '%u %g %p\n' | head -50
```

Se confirmares que se trata de ficheiros que devem pertencer ao utilizador `gekko`, podes corrigir a propriedade desses ficheiros.

Executa a partir da raiz do monorepo:

```bash
sudo find . -xdev -user root \
  -exec chown -h gekko:"$(id -gn gekko)" {} +
```

Este comando altera exclusivamente a propriedade das entradas pertencentes ao root dentro da árvore percorrida.

Não o executes indiscriminadamente se existirem volumes de PostgreSQL, Redis ou outros serviços dentro dessa árvore que necessitem de proprietários específicos.

Depois, trabalha novamente como utilizador normal.

**Evitemos utilizar&#x20;**`sudo`**&#x20;com pnpm, Prettier, Vite e Playwright.** Além dos problemas de permissões, scripts de instalação de dependências não devem receber privilégios administrativos desnecessários.

Também não recomendo resolver isto com `chmod -R 777`.

**Gate de segurança permanece aberto**

8 avisos de dependências por resolver ou avaliar formalmente.

A auditoria cumpriu precisamente o seu propósito: identificar riscos antes da entrega do MVP. Vamos tratá-los com o mesmo rigor que aplicámos às condições de concorrência, evitando actualizações indiscriminadas que possam comprometer a estabilidade que conquistámos.
