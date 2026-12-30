# Gate E11.D — integração funcional

**Estado:** validada localmente em 25/12/2026. Baseline E11.C validada em 24/12/2026: 757/757 API, 71/71 E2E (828 testes). Sem alterações de produção nesta intervenção.

## Revisão estática

- Perfil: rotas filhas protegidas por RequireAuth; cartões de gestão identificados por proprietário. Alterações de nome e palavra-passe indisponíveis offline, logout explica que a revogação offline é local. E11.B protege geração de sessão; E11.C correlaciona publicações confirmadas e locais sem apagar a outbox. Repetir testes existentes de nome, palavra-passe, recuperação, isolamento, perfil e sincronização. Não presumir validação de corridas adicionais só por inspecção.
- Partilhas: consulta privada no-store, cache por proprietário/filtro/pesquisa/cursor, validação isMine e vista Fila local sem ocultar operação por confirmação visual. Totais representam última consulta, não contagem optimista.
- Denúncias: consulta privada no-store, cache por proprietário/filtro/cursor, contadores globais independentes do filtro. Retirada entra na outbox; o repositório ordena por createdAt/id e conserva cursor. O cache local só reconcilia denúncias conhecidas, não inventa entradas em páginas não consultadas; uma mudança de estado não garante que todas as páginas offline fiquem completas. Não alterar política sem evidência de defeito. A UI conserva páginas já carregadas após erro e disponibiliza Ver mais; falta cobertura específica dessa fronteira.
- Suporte: rota pública, FAQ local, navegação para rotas protegidas sujeita ao mesmo RequireAuth. Contacto mailto fixo com assunto; não injecta dados da conta. Envio efectivo depende de cliente externo e ligação. Não testar envio real de email.
- Contribuição: rota pública, links GitHub e contacto fixos, acordeões locais. ADR-016 mantém ausência de donativos directos, proposta em espécie e manifestação de interesse. Não introduzir pagamentos, recolha de contactos, IBAN ou novos critérios financeiros. Não verificar gatilhos de abertura sem métricas reais.
- Não foram encontrados defeitos demonstrados que justifiquem modificar produção nesta revisão limitada. Revisão integral de dependências, caches/SW, autorização transversal e Preview remoto ficam na E11.E/entrega.

## Novos cenários

`apps/web/e2e/profile-integration.spec.ts` (dois testes):

1. Criar publicação e denúncia reais; suporte e contribuição anónimos, ligação do FAQ para histórico exige login. Comparar todos os mailto do conteúdo principal anónimo/autenticado/offline (só destinatário oficial e subject). Visitar histórico privado a partir do FAQ, carregar cache e reabrir offline com SW activo. Navegar suporte/contribuição sem exibir motivo privado, confirmar política sem donativos directos nem formulário financeiro, voltar ao histórico, verificar gestão da conta offline, logout local e nova conta. Histórico vazio da segunda conta online e após reload offline. Não enviar email, não efectuar pagamento. O teste verifica a interface e atributos dos links, não constitui auditoria exaustiva de tráfego externo.
2. Histórico com duas denúncias reais: limitar a página a 1 através da intercepção do pedido, sem fabricar dados do servidor; injectar 503 apenas na página com cursor, manter primeira página/total, retomar Ver mais com o mesmo cursor, verificar dois IDs distintos e filtro fechadas vazio com total global intacto. SW bloqueado só neste teste para garantir intercepção.

## Validação

Shared build; typecheck web e E2E; lint/build web. Executar `pnpm --filter @comunidade/web test:e2e profile-integration.spec.ts` (2/2), depois repetir com `--repeat-each=3 --workers=1` (6/6). Regressões: auth, profile, profile-username, profile-password, profile-posts, profile-reports, support, contribute, account-isolation, session-races, sync-recovery, contextual-communion, admin-access. Integral esperada 73/73 E2E; backend inalterado (757/757). E11.E deverá repetir suites integrais de ambos os lados e verificações transversais. Não executar suites que partilham a mesma BD em paralelo. Não usar DEV para testes.

O ambiente de preparação não tem pnpm, Docker ou dependências instaladas. Transpilação isolada e verificação Git não substituem typecheck real ou Playwright. A etapa permanece aberta até receber os resultados. Se forem encontrados defeitos, investigar antes de alterar produção. Não declarar Preview, entrega ou E12 iniciados.

### Correcção da comparação textual

Primeira execução comunicada: 1/2. O cenário de integração público/privado passou; o cenário de paginação confirmou o erro 503 e a conservação de um cartão, mas falhou ao comparar `innerText()` com `toHaveText()` (por omissão, `textContent`). Os textos observados diferiam apenas nos espaços entre elementos. A asserção passa a usar `useInnerText: true`, mantendo a comparação do texto completo e as restantes verificações, incluindo o mesmo cursor. Não se altera produção nem timeout. A recuperação do cursor e a suite integral ainda requerem execução local.

## Fecho local — 25/12/2026

Após o fix textual: 1/1 isolado (1,1 min), 2/2 integração (48,1 s), 6/6 repetidos (1,0 min), 17/17 específicos (1,3 min), 28/28 transversais (4,2 min), 73/73 integral (7,0 min). 127 execuções acumuladas, não testes distintos. API inalterada: 757/757. Baseline 830. CI remota e Preview não confirmados.
