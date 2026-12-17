// Conteúdo local: disponível sem pedidos à API, também na PWA instalada.
export const SUPPORT_FAQ = [
  {
    id: 'reports',
    question: 'Como funcionam as denúncias?',
    answer: [
      'Abre o menu de uma partilha de outro irmão, escolhe Denunciar e indica a categoria e o motivo, quando necessário. Denuncia apenas violações das regras da comunidade.',
      'A moderação pode manter ou remover a publicação. Em Perfil → As minhas denúncias podes acompanhar a decisão e retirar uma denúncia aberta. Depois de retirada, não podes denunciar novamente a mesma partilha.',
      'Se estiveres offline, o pedido fica na fila local até ser sincronizado. O estado confirmado depende sempre do servidor.',
    ],
  },
  {
    id: 'links',
    question: 'Porque não aceitam ligações externas?',
    answer: [
      'Nas partilhas dos irmãos não são permitidas ligações externas nem contactos pessoais, para reduzir spam, publicidade e riscos de segurança e privacidade.',
      'Podes indicar referências bíblicas no texto. A aplicação pode apresentar recursos externos seleccionados editorialmente; podes também partilhar uma ligação pública da Comunidade Cristã através do botão Partilhar.',
    ],
  },
  {
    id: 'recovery',
    question: 'Como recupero a minha conta?',
    answer: [
      'Na página de entrada, escolhe Esqueceste a palavra-passe? e segue os passos com o código de recuperação ou as respostas às perguntas de segurança.',
      'A recuperação por perguntas fica pendente durante o prazo indicado no ecrã. Durante esse prazo, o login com a palavra-passe actual permite cancelar o pedido.',
      'Não temos acesso à tua palavra-passe. Se perderes o código e as respostas de segurança, podes perder definitivamente o acesso à conta. Nunca envies essas credenciais por email.',
    ],
  },
  {
    id: 'privacy',
    question: 'Os meus dados estão seguros?',
    answer: [
      'A aplicação recolhe apenas os dados necessários ao seu funcionamento. Não exige email para o registo, não usa analytics de terceiros nem vende dados. As palavras-passe são guardadas no servidor como hashes Argon2id.',
      'O dispositivo guarda dados e operações offline. Protege o acesso ao teu dispositivo, termina a sessão quando o partilhares e guarda o código de recuperação num lugar seguro. Nenhum sistema pode garantir segurança absoluta.',
      'Se nos contactares por email, o endereço do remetente será conhecido pela equipa de suporte. Consulta a Política de Privacidade para conhecer as regras da aplicação.',
    ],
  },
] as const;
