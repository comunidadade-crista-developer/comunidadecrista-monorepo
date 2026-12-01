export const PRIVACY_SECTIONS = [
  {
    number: '1',
    title: 'Princípio',
    body: [
      'Recolhemos o mínimo necessário para a aplicação funcionar. Não usamos analytics, não vendemos dados, não rastreamos.',
    ],
  },
  {
    number: '2',
    title: 'Dados que recolhemos',
    body: [
      '2.1. Nome de utilizador (escolhido por ti).',
      '2.2. Palavra-passe (armazenada como hash argon2id — nunca em claro).',
      '2.3. Respostas de segurança (hash argon2id).',
      '2.4. Código de recuperação (hash argon2id).',
      '2.5. Conteúdo que publicas (título, texto, categoria, timestamps).',
      '2.6. Denúncias que fazes (categoria, motivo opcional).',
    ],
  },
  {
    number: '3',
    title: 'Dados que NÃO recolhemos',
    body: [
      '3.1. Email.',
      '3.2. Nome real.',
      '3.3. Endereço IP persistido (usado apenas em memória para rate limiting; é transformado em HMAC antes de qualquer armazenamento temporário).',
      '3.4. User-agent, geolocalização, dados de rastreio.',
      '3.5. Analytics de terceiros.',
    ],
  },
  {
    number: '4',
    title: 'Como usamos',
    body: [
      'Apenas para o funcionamento da aplicação: autenticação, publicação de conteúdo, moderação.',
    ],
  },
  {
    number: '5',
    title: 'Cookies e armazenamento local',
    body: [
      '5.1. Cookies: nenhum de rastreio. Um cookie estritamente necessário pode existir para sessão.',
      '5.2. localStorage: preferência de tema (chave `cc:theme`) e marcador do vídeo introdutório (chave `cc:introSeen`).',
      '5.3. IndexedDB: tokens de sessão e cache offline de conteúdo publicado, mantidos no teu dispositivo.',
    ],
  },
  {
    number: '6',
    title: 'Partilha com terceiros',
    body: [
      '6.1. Não partilhamos dados pessoais com terceiros.',
      '6.2. Infraestrutura: Cloudflare (edge/CDN), Render (hospedagem da API), Neon (PostgreSQL), Upstash (Redis). Todos com política própria. Nenhum recebe dados pessoais além do necessário para servir a aplicação.',
    ],
  },
  {
    number: '7',
    title: 'Retenção',
    body: [
      '7.1. Enquanto a conta existe.',
      '7.2. Após apagar conta: soft-delete imediato, purga completa em 30 dias.',
      '7.3. Conteúdo publicado torna-se anónimo (autor removido) após purga, mantendo-se para contexto das conversas.',
    ],
  },
  {
    number: '8',
    title: 'Os teus direitos',
    body: [
      '8.1. Acesso: podes ver todos os teus dados no perfil.',
      '8.2. Rectificação: podes alterar nome de utilizador.',
      '8.3. Apagamento: podes apagar a conta no perfil.',
      '8.4. Reclamação: contacta-nos por email. Se residires na UE, podes também apresentar reclamação à autoridade de protecção de dados do teu país (em Portugal, a CNPD).',
    ],
  },
  {
    number: '9',
    title: 'Segurança',
    body: [
      'Palavras-passe com argon2id, tokens JWT com EdDSA, refresh rotativo com detecção de reuso, rate limiting por IP e por conta. Sem 2FA no MVP — está planeado para versão futura.',
    ],
  },
  {
    number: '10',
    title: 'Crianças',
    body: ['Idade mínima: 13 anos. O uso continuado implica cumprimento deste requisito.'],
  },
  {
    number: '11',
    title: 'Alterações',
    body: [
      'Alterações materiais serão anunciadas na aplicação com 15 dias de antecedência.',
    ],
  },
  {
    number: '12',
    title: 'Contacto',
    body: ['contacto.comunidadecrista@protonmail.com'],
  },
] as const;