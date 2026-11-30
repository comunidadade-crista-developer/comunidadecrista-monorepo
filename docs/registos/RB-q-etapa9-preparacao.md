# RB-q — Etapa 9: preparação do go/no-go e da revisão

- **Lista de _go_** em `deploy-backend.md` (Etapa 9): Etapa 8 fechada, conteúdo real dos cards, versões e
  segurança, privacidade e termos, recuperação de conta, decisão sobre ligações e plano de moderação.
- **Documento de revisão** `revisao-pos-lancamento.md`: métricas e onde ler, 10 pontos de revisão da lógica (limites
  por IP em redes móveis, _worker_ e CU-horas, reutilização do refresh, `/sync` offline, falsos positivos do filtro,
  moderação com um só admin, recuperação por perguntas, purga de contas, `/health/deep` e esquema, riscos do plano
  gratuito) e a análise das ligações nas partilhas (opções A a D; recomendação: manter a recusa no arranque e decidir
  às 7 dias com dados).
- **Sem alterações de código.** Qualquer mudança (por exemplo à política de ligações ou aos limites) precisa de
  autorização e de testes.
