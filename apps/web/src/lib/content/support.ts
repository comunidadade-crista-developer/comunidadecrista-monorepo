// Conteúdo local: disponível sem pedidos à API, também na PWA instalada.
export const SUPPORT_FAQ = [
  {
    id: "reports",
    question: "Como funcionam as denúncias?",
    answer: [
      "Se a partilha de outro irmão violar as regras da comunidade, abre o respectivo menu, escolhe Denunciar e indica a categoria e, se necessário, o motivo.",
      "A equipa de moderação pode manter ou remover a publicação. Em Perfil → As minhas denúncias podes acompanhar o estado e retirar uma denúncia aberta. Se a retirares, não poderás denunciar novamente a mesma partilha.",
      "Sem ligação à Internet, o pedido fica guardado neste dispositivo até ser enviado. Só o servidor confirma o resultado da denúncia.",
    ],
  },
  {
    id: "links",
    question: "Porque não aceitam ligações externas?",
    answer: [
      "As partilhas dos irmãos não podem conter ligações externas nem contactos pessoais. Isto ajuda a reduzir publicidade, spam e riscos de privacidade e segurança.",
      "Podes incluir referências bíblicas no texto. A aplicação pode apresentar recursos externos seleccionados pela equipa, como os vídeos da página inicial. Ao abrires uma ligação externa ou ao carregar uma imagem alojada fora da aplicação, aplicam-se as regras de privacidade desse serviço.",
      "Para partilhares um ensinamento ou uma publicação pública, utiliza o botão Partilhar.",
    ],
  },
  {
    id: "recovery",
    question: "Como recupero a minha conta?",
    answer: [
      "Na página de início de sessão, escolhe Esqueceste a palavra-passe? Usa de preferência o código de recuperação que guardaste, ou responde às perguntas de segurança se tiveres perdido o código.",
      "Se esqueceste o nome de utilizador, escolhe Esqueceste-te do nome de utilizador? e introduz o código de recuperação. Algumas contas antigas ainda necessitam do nome para recuperar o acesso.",
      "A recuperação por perguntas fica pendente durante o prazo indicado no ecrã. Se entrares com a palavra-passe actual durante esse prazo, podes cancelar o pedido.",
      "Não temos acesso à tua palavra-passe. Se perderes o código e as respostas, poderás perder definitivamente o acesso. Nunca envies palavras-passe, códigos ou respostas por email.",
    ],
  },
  {
    id: "privacy",
    question: "Os meus dados estão seguros?",
    answer: [
      "Recolhemos apenas os dados necessários ao funcionamento da aplicação. Não pedimos email no registo, não utilizamos analytics de terceiros nem vendemos dados. As palavras-passe não são guardadas em claro.",
      "Alguns dados e operações são guardados no teu dispositivo para poderes utilizar a aplicação sem Internet. São separados por conta, mas não encriptados separadamente. Terminar sessão não apaga automaticamente esses dados.",
      "Protege o acesso ao dispositivo e guarda o código de recuperação num lugar seguro. Se limpares os dados do site, podes perder partilhas ainda por enviar e progresso guardado apenas nesse dispositivo.",
      "Se nos escreveres por email, a equipa de suporte terá acesso ao endereço do remetente. Nenhum sistema garante segurança absoluta. Consulta a Política de Privacidade para mais informações.",
    ],
  },
] as const;
