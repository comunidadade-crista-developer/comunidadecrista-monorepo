# E8 — Plano + spec dos legais

## Âmbito do E8 — 4 sub-entregas

| Sub-entrega | Conteúdo                                                                                 | Ficheiros |
| ----------- | ---------------------------------------------------------------------------------------- | --------- |
| **E8a**     | Páginas legais (Termos, Privacidade, Sobre, Contribuir refinado) + `LegalLayout` + links | ~8        |
| **E8b**     | `useAuth` (Zustand) + `authService` + interceptor de refresh + secure storage            | ~6        |
| **E8c**     | Splash real + Login + Registo + Recovery code + Recuperação (2 fluxos)                   | ~8        |
| **E8d**     | Intro video (bundled) + Playwright (3 fluxos)                                            | ~5        |

**Ordem**: E8a primeiro (desbloqueia o checkbox "aceito os termos" no registo, que é E8c). Depois E8b → E8c → E8d.

---

# E8a — Páginas legais: spec

## 1. Estrutura de rotas

Páginas **públicas** (acessíveis sem auth). Layout próprio de leitura, sem Navbar nem Sidebar.

```
/terms        → Termos e Condições
/privacy      → Política de Privacidade
/about        → Sobre o Projeto
/contribute   → Contribuir (já existe stub, refinar)
```

Componente `LegalLayout`: header minimal (logo + voltar), conteúdo tipográfico, footer com links cruzados.

## 2. Conteúdo — Termos e Condições

Estrutura (rascunho para revisão):

```
1. Identificação
   Comunidade Cristã é um projeto de código aberto, sem fins lucrativos,
   desenvolvido por Gekko Dreamers. O código-fonte está disponível em
   [GitHub] sob a licença AGPL-3.0.

2. Aceitação
   Ao criar uma conta, aceitas estes Termos e a Política de Privacidade.
   Se não concordares, não uses a aplicação.

3. Elegibilidade
   Idade mínima: 13 anos. Se tiveres menos, precisas de autorização
   de um responsável legal.

4. A tua conta
   4.1. És responsável pela confidencialidade da palavra-passe e do
        código de recuperação.
   4.2. Não partilhes a conta com terceiros.
   4.3. Podes apagar a conta a qualquer momento no perfil. Os dados
        são purgados em 30 dias.
   4.4. Não temos acesso à tua palavra-passe. Se perderes o código
        de recuperação, podes perder o acesso à conta.

5. Conteúdo que publicas
   5.1. Mantéms a autoria do teu conteúdo.
   5.2. Concedes-nos licença para mostrar, armazenar e distribuir o
        conteúdo dentro da aplicação (obrigatório para funcionar).
   5.3. És responsável pelo que publicas.

6. Regras de conduta
   6.1. Proibido: spam, publicidade, links externos, contactos
        (emails, telefones), conteúdo ofensivo, conteúdo contrário
        à doutrina cristã historicamente partilhada pelas igrejas
        evangélicas.
   6.2. Reservamo-nos o direito de ocultar ou remover conteúdo que
        viole estas regras, com registo de auditoria.

7. Moderação
   7.1. Os utilizadores podem denunciar conteúdo.
   7.2. Ao atingir o limiar de denúncias por categoria, o conteúdo
        é ocultado e revisto por um moderador.
   7.3. O autor vê o motivo da rejeição no perfil.

8. Limitação de responsabilidade
   O projeto é fornecido "como está", sem garantias. Não somos
   responsáveis pelo conteúdo publicado por utilizadores nem por
   eventuais indisponibilidades.

9. Alterações
   Alterações materiais serão anunciadas na aplicação com 15 dias
   de antecedência. O uso continuado após essa data constitui
   aceitação.

10. Lei aplicável
    [A definir — ver §5]

11. Contacto
    [email de contacto]

Licença: AGPL-3.0
Última atualização: [data]
```

## 3. Conteúdo — Política de Privacidade

```
1. Princípio
   Recolhemos o mínimo necessário para a aplicação funcionar.
   Não usamos analytics, não vendemos dados, não rastreamos.

2. Dados que recolhemos
   2.1. Nome de utilizador (escolhido por ti)
   2.2. Palavra-passe (armazenada como hash argon2id — nunca em claro)
   2.3. Respostas de segurança (hash argon2id)
   2.4. Código de recuperação (hash argon2id)
   2.5. Conteúdo que publicas (título, texto, categoria, timestamps)
   2.6. Denúncias que fazes (categoria, motivo opcional)

3. Dados que NÃO recolhemos
   3.1. Email
   3.2. Nome real
   3.3. Endereço IP persistido (usado apenas em memória para rate limiting)
   3.4. User-agent, geolocalização, dados de rastreio
   3.5. Analytics de terceiros

4. Como usamos
   Apenas para o funcionamento da aplicação: autenticação,
   publicação, moderação.

5. Cookies e armazenamento local
   5.1. Cookies: nenhum de rastreio.
   5.2. localStorage: apenas preferência de tema (`cc:theme`).
   5.3. IndexedDB: tokens de sessão (cifrados) e cache offline
        de conteúdo.

6. Partilha com terceiros
   6.1. Não partilhamos dados com terceiros.
   6.2. Infraestrutura: Cloudflare (edge), Render (API),
        Neon (PostgreSQL), Upstash (Redis). Todos com política
        própria. Nenhum recebe dados pessoais além do necessário
        para servir a aplicação.

7. Retenção
   7.1. Enquanto a conta existe.
   7.2. Após apagar conta: soft-delete imediato, purga em 30 dias.
   7.3. Conteúdo publicado torna-se anónimo (`author_id = null`)
        após purga, mantendo-se para contexto das conversas.

8. Os teus direitos
   8.1. Acesso: podes ver todos os teus dados no perfil.
   8.2. Retificação: podes alterar nome de utilizador.
   8.3. Apagamento: podes apagar a conta no perfil.
   8.4. Reclamação: contacta-nos por email.

9. Segurança
   Passwords com argon2id, JWT com EdDSA, refresh rotativo,
   deteção de reuso, rate limiting. Sem 2FA no MVP (pós-MVP).

10. Crianças
    Idade mínima: 13 anos.

11. Alterações
    Alterações materiais serão anunciadas com 15 dias.

12. Contacto
    [email de privacidade]

Última atualização: [data]
```

## 4. Conteúdo — Sobre o Projeto

```
Comunidade Cristã

O que é
Uma aplicação móvel offline-first para estudo dos ensinamentos de
Cristo e partilha de entendimentos entre irmãos.

Porquê
Porque a comunhão digital pode ser um instrumento de edificação
quando é feita com sobriedade, sem ruído, sem publicidade, sem
recolha de dados. E porque as ferramentas existentes não são
pensadas para este propósito.

Para quem
Cristãos evangélicos de língua portuguesa. Foco no estudo dos
Evangelhos (Mateus, Marcos, Lucas e João).

Princípios
- Offline-first: funciona na maioria do tempo sem rede
- Privacidade: sem email, sem analytics, sem rastreio
- Sem fins lucrativos
- Código aberto (AGPL-3.0)

Como surgiu
[espaço para a tua história — 2-3 parágrafos]

Tecnologia
Frontend: React + Vite (PWA)
Backend: Fastify + TypeScript
Base de dados: PostgreSQL + Redis
Infraestrutura: Cloudflare, Render, Neon, Upstash
Código-fonte: [link GitHub]

Por Gekko Dreamers
[email de contacto]
```

## 5. Contribuir — refinar o stub actual

Manter a estrutura do wireframe (Contribuição Técnica, Não-Técnica, Sugestões, Financeira), mas:

- Acordeões todos fechados por defeito
- Link para GitHub no topo
- Email de sugestões/bugs
- **Superado pela ADR-016:** não disponibilizar dados bancários via env. Mostrar a política sem donativos directos e contacto para apoio em espécie ou manifestação de interesse.

---

# Perguntas para fechar E8a

**1. Lei aplicável — Portugal ou Moçambique?**

Tu estás em Moçambique. O projeto usa PT-PT e o público-alvo é português. Duas opções:

- **A) Portugal**: "Lei aplicável: Portugal" + cláusula de consumidor UE. Alinha com o público.
- **B) Moçambique**: "Lei aplicável: Moçambique". Alinha com a residência do operador.

**Recomendação**: **A** (Portugal), porque:

- O público é PT-PT
- O RGPD é a referência global
- Para litígio, um utilizador em PT aceita jurisdição PT

Se escolheres B, preciso de saber se queres cláusula de consumidor UE adicional (para utilizadores em PT continuarem protegidos).

**2. Email de contacto**

Qual? Vou usar `contacto@comunidade-crista.org` como placeholder até me dares o real. `security@...`, `privacy@...`, `conduct@...` ficam para o README/SECURITY.md — na app, um só endereço `contacto@`.

**3. Data de entrada em vigor**

"Última atualização: 30 de Novembro de 2026"? Ou preferes que use uma data dinâmica gerada do git commit? Recomendo **hardcoded** com a data em que publicares — atualiza manualmente quando mudar.

**4. Checkbox de aceitação no registo**

Obrigatório, com link para os termos e privacidade. Duas opções:

- **A) Checkbox única**: _"Aceito os [Termos] e a [Política de Privacidade]"_
- **B) Duas checkboxes**: uma para termos, uma para privacidade

**Recomendação**: **A** (única). É o padrão moderno e a UE aceita.

**5. Idade mínima**

13 anos (definido). No registo, checkbox adicional _"Confirmo que tenho pelo menos 13 anos"_ ou nota no formulário? Recomendo **nota** (sem checkbox) — o utilizador que não tem não pode alegar que não sabia.

**6. Termos de uso do conteúdo**

A cláusula actual (_"Mantém a autoria. Concede-nos licença para mostrar, armazenar e distribuir dentro da aplicação"_) é a canónica para redes sociais. Não permite uso fora da plataforma (não vendemos dados, não treinamos IA). Confirmas?

**7. Publicidade**

Declarar explicitamente _"Sem publicidade"_ nos Termos e Sobre? Recomendo **sim** — é parte do ADN do projeto e um ponto diferenciador claro.

---

# E8b/c/d — Arquitetura de auth (fecho)

Já esboçada no plano original. Resumo:

**E8b — Auth core**

- `useAuth` com Zustand:
  ```ts
  {
    user: UserPublic | null,
    accessToken: string | null,
    status: 'idle' | 'authenticated' | 'unauthenticated',
    login(username, password): Promise<void>,
    register(payload): Promise<RegisterResult>,
    logout(): Promise<void>,
    refresh(): Promise<void>,
  }
  ```
- `authService` em `lib/api/auth.ts`: `register`, `login`, `refresh`, `logout`, `me`, `recoverVerify`, `recoverReset`
- Interceptor no `apiRequest`:
  - Se 401 e existe refresh, tenta refresh 1x e retenta o pedido
  - Se refresh falha, chama `logout()` local e redireciona para login
- Tokens em **IndexedDB cifrado** (WebCrypto com chave derivada da password + salt local) ou, no MVP, apenas em memória com persistência em `sessionStorage` — mais simples mas perde sessão ao fechar aba. **Recomendação MVP**: `localStorage` com tokens em claro, mas **decidido contra isso no E2**. Precisa de IndexedDB cifrado.

  Simplificação razoável para MVP: guardar refresh token em `localStorage` com chave `cc:refresh`, e access token em memória. O refresh token é revogável no servidor, e a mitigação real é a deteção de reuso (que já existe). Aceitar este risco no MVP e documentar como pendência para E12. **Alternativa**: mover para E12 e usar `localStorage` agora.

  Vou propor **`localStorage` no MVP**, com nota no ADR. Se quiseres IndexedDB cifrado já, E8b cresce ~100 linhas.

- Guard de rotas: componente `<RequireAuth>` que redireciona para `/login` se `status === 'unauthenticated'`

**E8c — Auth UI**

- Splash: verifica auth em background, após 1.5s → `/home` (se auth) ou `/login`
- Login (já tens stub, substituir)
- Registo (novo): username, password, confirmação, 3 perguntas, **checkbox de termos**, nota de idade
- Recovery code display (após registo): bloco monoespaçado + botão copiar + checkbox "Guardei" + Continuar
- Recuperação:
  - Ecrã 1: username + escolha código/perguntas
  - Ecrã 2a: input código
  - Ecrã 2b: 3 perguntas
  - Ecrã 3: nova password
  - Ecrã 4: novo recovery code

**E8d — Intro + Tests**

- `<IntroVideo>` bundled (placeholder MP4 pequeno até teres o teu)
- Marcador `localStorage.cc:introSeen`
- Playwright: registo → recovery code → home; login; recovery por código
