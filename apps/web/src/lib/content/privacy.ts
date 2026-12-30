export const PRIVACY_SECTIONS = [
  {
    number: "1",
    title: "Princípio",
    body: [
      "Recolhemos o mínimo necessário para a aplicação funcionar. Não usamos analytics, não vendemos dados, não rastreamos.",
    ],
  },
  {
    number: "2",
    title: "Dados que recolhemos",
    body: [
      "2.1. Nome de utilizador (escolhido por ti).",
      "2.2. Palavra-passe (armazenada como hash argon2id — nunca em claro).",
      "2.3. Respostas de segurança (hash argon2id).",
      "2.4. Código de recuperação (hash argon2id).",
      "2.5. Conteúdo que publicas (título, texto, categoria, datas e horas).",
      "2.6. Denúncias que fazes (categoria, motivo opcional).",
    ],
  },
  {
    number: "3",
    title: "Dados que NÃO recolhemos",
    body: [
      "3.1. Endereço de email.",
      "3.2. Nome real.",
      "3.3. Endereço IP em registos permanentes da aplicação. O IP é usado para limitar pedidos; os limitadores específicos guardam identificadores HMAC temporários, e o limite global usa memória do servidor.",
      "3.4. Agente do navegador (user-agent), geolocalização e dados de rastreio.",
      "3.5. Ferramentas de análise de terceiros.",
    ],
  },
  {
    number: "4",
    title: "Como usamos",
    body: [
      "Apenas para o funcionamento da aplicação: autenticação, publicação de conteúdo, moderação.",
    ],
  },
  {
    number: "5",
    title: "Cookies e armazenamento local",
    body: [
      "5.1. Cookies: nenhum de rastreio. A sessão da aplicação usa tokens, não cookies de autenticação.",
      "5.2. Armazenamento local do navegador (localStorage): preferências, tokens de sessão, identificação da sessão e dados básicos da conta para recuperar o acesso sem ligação à Internet.",
      "5.3. Base de dados local do navegador (IndexedDB): cópias de conteúdo, histórico privado de partilhas e denúncias, progresso de estudo e operações por sincronizar, mantidos no teu dispositivo.",
      "5.4. A aplicação separa os dados locais por conta, mas não os encripta separadamente. Quem tiver acesso ao armazenamento do navegador poderá consultá-los. Terminar sessão não apaga automaticamente os dados guardados no dispositivo.",
      "5.5. Podes limpar os dados deste site nas definições do navegador. Isto também elimina operações ainda não sincronizadas e progresso guardado apenas neste dispositivo.",
    ],
  },
  {
    number: "6",
    title: "Partilha com terceiros",
    body: [
      "6.1. Não partilhamos dados pessoais com terceiros.",
      "6.2. Infraestrutura: Cloudflare (edge/CDN), Render (hospedagem da API), Neon (PostgreSQL), Upstash (Redis). Todos com política própria. Nenhum recebe dados pessoais além do necessário para servir a aplicação.",
    ],
  },
  {
    number: "7",
    title: "Retenção",
    body: [
      "7.1. Enquanto a conta existe.",
      "7.2. Ao pedir o apagamento da conta, o acesso é bloqueado e inicia-se um prazo de recuperação de 30 dias. Após esse prazo, a manutenção do servidor processa a purga definitiva.",
      "7.3. Conforme a opção escolhida, as partilhas são apagadas ou conservadas sem associação à conta após a purga.",
      "7.4. O apagamento no servidor não elimina automaticamente cópias locais de todos os dispositivos. Para as remover, limpa os dados do site em cada navegador utilizado.",
    ],
  },
  {
    number: "8",
    title: "Os teus direitos",
    body: [
      "8.1. Acesso: podes consultar os dados disponíveis no perfil e contactar-nos para outros pedidos de acesso.",
      "8.2. Rectificação: podes alterar nome de utilizador.",
      "8.3. Apagamento: podes apagar a conta no perfil.",
      "8.4. Reclamação: contacta-nos por email.",
    ],
  },
  {
    number: "9",
    title: "Segurança",
    body: [
      "As palavras-passe são protegidas com Argon2id. As sessões usam tokens JWT assinados com EdDSA e renovação rotativa, com detecção de reutilização. Limitamos o número de pedidos por endereço IP e por conta. A autenticação de dois factores ainda não está disponível; está prevista para uma versão futura.",
    ],
  },
  {
    number: "10",
    title: "Crianças",
    body: [
      "Idade mínima: 13 anos. O uso continuado implica cumprimento deste requisito.",
    ],
  },
  {
    number: "11",
    title: "Alterações",
    body: [
      "Alterações materiais serão anunciadas na aplicação com 15 dias de antecedência.",
    ],
  },
  {
    number: "12",
    title: "Contacto",
    body: ["contacto.comunidadecrista@protonmail.com"],
  },
] as const;
