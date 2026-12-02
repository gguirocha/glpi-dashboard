# Documento do Projeto — Quadro de Projetos v2 + API de projetos

> **Situação atual**
> Saúde: 🟢 (1 dia útil adiantado)
> Fase: **Encerrado** (02/12/2026) · Próximo passo: revisão de benefícios em 04/01/2027 09:00 (agendada) · Bloqueios: nenhum · Atualizado: 2026-12-02

## 1. Identificação
| Campo | Valor |
|---|---|
| Código / GLPI Dash | PRJ-2026-092 / id 92 |
| Organização / banco | Mundo dos Ferros / Supabase GLPI Dash (`jddpcoybfacjaepodhyf`) |
| Origem | Iniciativa da TI (novo modelo de gestão de projetos, ADR-0007) |
| Patrocinador (aprova e decide) | Gestor de Projetos da TI |
| Solicitante (valida e homologa) | Gestor de Projetos da TI; consumidores: diretoria (report geral) |
| Gestor do projeto | Guilherme Rocha |
| Responsável técnico | Guilherme Rocha (execução com Claude + agentes ECC) |
| Tamanho / prioridade | M / Alta (valor 5 × esforço 3) |
| Início / prazo baseline / prazo atual | 2026-11-27 / 2026-12-04 / 2026-12-04 |
| Repositório / branch | `gguirocha/glpi-dashboard` · `feat/prj-2026-092-quadro-v2` |

## 2. Justificativa e objetivo
O quadro atual só tem três estados (a fazer, em andamento, concluído) e o status report depende de texto escrito à
mão. Em 27/11/2026, 71 de 72 projetos estavam concluídos e nenhum tinha solicitante, etapas, linha de base ou
indicador; a diretoria não tem visão de atrasos nem bloqueios. Além disso, registrar projetos pelo Claude exigiria
distribuir a chave mestra do banco.
**Objetivo:** até 04/12/2026, o gestor e a diretoria veem o portfólio por fase, com saúde, avanço e prazo prometido ×
previsto, atualizado sozinho pelos portões do fluxo de projetos, e o registro passa a usar chave pessoal restrita a projetos.

## 3. Partes interessadas (RACI)
| Pessoa / área | Papel | R | A | C | I |
|---|---|---|---|---|---|
| Gestor de Projetos (TI) | Patrocinador, solicitante e homologador | | ✔ | | |
| Claude + agentes ECC | Execução técnica, testes, revisão | ✔ | | | |
| Diretoria | Recebe o report geral novo | | | ✔ | ✔ |
| Solicitantes dos demais projetos | Recebem o report individual novo | | | | ✔ |
| Colaboradores da TI | Futuros usuários da API (v2 só o gestor) | | | | ✔ |

## 4. Escopo
**Entra:** API `/api/projetos` com chave pessoal (abrir, atualizar/portão, concluir, consultar); script de chaves
(criar/listar/revogar, rodado no servidor); tabela de eventos (linha do tempo); campos novos de projeto (código, fase,
saúde, etapas, início, prazo prometido, solicitante/área, patrocinador, chamado, links, próximo passo, decisão pedida);
quadro em colunas por fase com etiqueta de situação, saúde, barra de etapas, desvio e linha do tempo; indicadores do
mês e alerta de WIP; report individual com fase/saúde/avanço/próximo passo/prazos; report geral com exceções +
entregas; modo prévia do report; `projeto.mjs` falando só com a API.
**Não entra:** tela admin de chaves (v3); chaves para outros colaboradores; fila priorizada valor × esforço (R11);
evento automático quando a situação muda pela tela; integração com o módulo Projetos do GLPI; medição automática de
benefícios; mudanças no sync de chamados; reescrita dos 72 projetos antigos além de código e fase; rotação da
service_role; testes E2E automatizados.
**Premissas:** cada escrita em produção (migration, backfill, deploy, chave) tem OK por ação; uma instância do PM2;
id 5 = "Bloqueado" no catálogo de situações (conferir em E1).
**Restrições:** produção sem staging; egress do Supabase sensível; deploy faz `git reset --hard origin/main`
(push antes); `deploy.sh --validate` proibido neste projeto (envia e-mails reais).

## 5. Entregas (etapas)
| # | Resultado entregue | Critério de pronto | Status |
|---|---|---|---|
| E1 | Banco pronto, nada quebra: 72 projetos com código e fase; tela e script atuais funcionando igual | contagem por fase bate com `status`; migration roda 2× sem diferença; anon recebe 401 nas tabelas novas; tela antiga move/edita normal | ✔ aprovada (G2 27/11, commit `2beb289`) |
| E2 | API no ar com chave pessoal | A1, A2, A7 provados por curl; testes unitários, lint e build verdes | ✔ aprovada (G2 27/11, PR #1 / commit `1b1768a`) |
| E3 | Skill registra sem chave mestra (`projeto.mjs` só pela API) | fluxo abrir → G1 → G2 → concluir no projeto de teste; nenhuma `SERVICE_KEY` no script nem no `.ti-mdf.env` | ✔ aprovada (G2 27/11, kit ti-mdf v1.3.1) |
| E4 | Quadro v2 por fase com saúde, barra, desvio, linha do tempo, indicadores e WIP | A3, A4, A6 provados; 1 consulta com colunas fixas no carregamento; eventos só ao abrir o card | ✔ 27/11 (G2) |
| E5 | Reports novos (individual e geral de exceções + entregas) | prévia revisada pelo gestor sem envio real; A5 real na segunda 07/12 | ✔ 27/11 (G2) |
| E6 | Homologação, segurança e encerramento | A1–A7 marcados; revisão de segurança sem CRITICAL/HIGH; vault atualizado; projeto de teste removido | ✔ 02/12 (G4) |

## 6. Cronograma (previsto × realizado)
| Marco / etapa | Previsto | Realizado | Desvio |
|---|---|---|---|
| G1 Escopo aprovado | 27/11 | 27/11 | 0 |
| E1 Banco (0,75 d) | 27/11–30/11 | 27/11 | −1 dia útil (adiantada) |
| E2 API (1,25 d) | 30/11–01/12 | 27/11 | −2 dias úteis (adiantada) |
| E3 Skill pela API (0,5 d) | 02/12 | 27/11 | −3 dias úteis (adiantada) |
| E4 Quadro v2 (1,25 d) | 02/12–03/12 | 27/11 | −4 dias úteis (adiantada) |
| E5 Reports (0,75 d) | 04/12 | 27/11 | −5 dias úteis (adiantada) |
| G3 Liberação / E6 | 04/12 | 27/11 (G3) · segurança final 27/11 | −5 dias úteis |
| G4 Aceite (A5 real) | 07/12 | 02/12 (A5 real em 30/11) | −3 dias úteis |

## 7. Riscos
| Risco | Prob. | Impacto | Resposta | Dono | Situação |
|---|---|---|---|---|---|
| Tabelas novas herdam grants padrão e a de chaves vaza | M | A | `REVOKE ALL` + RLS sem policies + `REVOKE EXECUTE FROM PUBLIC`; prova com anon e com usuário comum em E1 | Claude | aberto |
| Teste de report envia e-mail real e apaga o andamento | M | A | modo prévia em E5 (padrão da rota manual; envio só com send=1); `--validate` proibido | Claude | mitigado 27/11 |
| Trigger fase↔status diverge do que a tela antiga grava | M | M | trigger nas duas direções + `completed_at`; testar os 3 caminhos legados em E1 | Claude | aberto |
| Baseline do banco diferente do assumido | B | M | E1 começa só lendo o esquema real e versionando | Claude | aberto |
| Egress do Supabase volta a subir | B | A | colunas fixas, eventos por card com limite, sem polling; conferir egress 48 h após E4 | Claude | aberto |
| Chave pessoal vaza | B | M | escopo só de projetos, revogação imediata, `last_used_at`, limite de requisições | Gestor | aberto |
| E4 estoura o prazo | M | M | indicadores (R8) e WIP (R10) podem sair para depois de 04/12 sem travar E5 | Gestor | aberto |
| A5 só comprovável em 07/12 | A | B | aceite em 04/12 pela prévia; envio real conferido em 07/12 | Gestor | aceito |
| Deploy sobe código diferente do build | M | M | push em `main` antes de todo deploy | Claude | aberto |

## 8. Indicadores e benefícios
| Indicador | Linha de base | Meta | Resultado (encerramento) | Revisão 30 dias |
|---|---|---|---|---|
| Projetos ativos com fase e saúde atualizadas sem edição manual | 0% | 100% dos abertos pelo fluxo | **80%** (4 de 5 abertos desde 27/11: 092, 106, 107, 108 pela API; o 093 sem nenhum evento pela API) | 04/01/2027 |
| Tempo do gestor com o status report | ~2 h/semana | ≤ 15 min/semana | report de 30/11 saiu sozinho (6 individuais + geral), sem montagem manual | 04/01/2027 (relato do gestor) |
| Projetos cadastrados só no encerramento | 71 de 72 | 0 nos próximos 60 dias | **0** desde 27/11 | 04/01/2027 |
| Chaves mestras fora do servidor para registrar projetos | 1 (máquina do gestor) | 0 | **0** (kit só usa chave pessoal; o instalador remove chave mestra antiga) | 04/01/2027 |

---
*Seções 1–8 aprovadas no G1 = Termo de Abertura. Daqui para baixo, preenchido durante a execução.*

## 9. Solução (resumo técnico)
- **Banco:** migration baseline (esquema real versionado) + migration v5 aditiva: colunas novas com default/CHECK,
  `dashboard_project_events`, `dashboard_api_keys` (RLS ligado, sem grants, só hash sha256), trigger de coerência
  fase ↔ `status`/`completed_at`, código PRJ gerado na inserção, função `api_apply_project_change` (projeto + evento na
  mesma transação, executável só pela service_role).
- **Fase ↔ status:** abertura/escopo → `todo`; execução/segurança/homologação → `in_progress`; encerrado → `done`.
- **Prazos:** `due_date` atual = previsto; `baseline_date` nova = prometido (backfill = `due_date`).
- **Saúde exibida:** pior entre a informada e "amarelo se previsto > prometido".
- **API:** `POST /api/projetos`, `GET|PATCH /api/projetos/[id]`; autor sempre vem da chave; lista branca de campos;
  corpo ≤ 16 KB; 60 req/min por chave; 401 genérico.
- **Chaves:** `scripts/api-keys.mjs create|list|revoke` rodado na EC2; a chave aparece uma vez.
- Detalhe técnico fica no repo e no vault ([[GLPI Dash]], [[glpi-dashboard]]).

## 10. Qualidade — evidências (ECC)
| Etapa | Testes (verification-loop / e2e) | Revisão (code + linguagem + banco) | Achados CRITICAL/HIGH corrigidos |
|---|---|---|---|
| E1 | Ensaio em produção dentro de transação desfeita: 32/32 testes (idempotência 2×, coerência fase×status, 7 caminhos legados da trigger, guardas de código/prazo prometido, RESTRICT, permissões de anon/authenticated, realtime) | ecc:database-reviewer (0 CRITICAL, 2 HIGH, 7 MEDIUM, 5 LOW) + ecc:security-reviewer (0 CRITICAL/HIGH, 3 MEDIUM) | 2 HIGH (código truncado ≥ id 1000; backfill não idempotente após go-live) e todos os MEDIUM corrigidos; LOW aplicados exceto L4 (saúde dos antigos fica verde) |
| E2 | vitest 137 testes (100% nas funções puras; tdd-guide, teste primeiro), tsc, eslint dos arquivos do projeto, build de produção; ensaio da função SQL em transação desfeita 24/24 | ecc:security-reviewer (2 passes: 1 HIGH, 4 MEDIUM; reconferência: resolvidos, 1 MEDIUM novo corrigido), ecc:typescript-reviewer (2 HIGH, 6 MEDIUM; 1 alarme falso: coerência fase×status já garantida pela trigger da E1), ecc:database-reviewer (1 HIGH, 4 MEDIUM) | todos os HIGH/MEDIUM corrigidos; aceitos: IDOR (só o gestor tem chave na v2), sem expiração/rotação de chave (v3) |
| E3 | node:test 133 testes do CLI (tdd-guide, teste primeiro; respostas simuladas no formato real da API); fluxo real contra a API: abrir → G1 → G2 → link mesclado → prometido sem mudança recusado com dica → concluir (PRJ-2026-103); instalador rodado 2× | ecc:security-reviewer (0 CRITICAL/HIGH, 5 MEDIUM) + ecc:code-reviewer (2 HIGH: G1 da skill quebrado e código PRJ calculado errado em 2027; 4 MEDIUM) | todos os HIGH/MEDIUM corrigidos; a mesclagem de links no cliente tem corrida conhecida → mover para o servidor na E4 (registrado em Controle de mudanças) |
| E4 | vitest 181 testes (board.ts 100% linhas; tdd-guide), tsc, eslint, build; tela conferida na pré-visualização local /dev/quadro (colunas, card, painel, linha do tempo, mover, foco/Esc, sem erros de console); ensaio v5_2 12/12; CLI 129 testes | ecc:react-reviewer (3 HIGH, 6 MEDIUM) + ecc:database-reviewer v5_2 (2 MEDIUM) | todos corrigidos; trava de concorrência e modal real só testáveis com Supabase → conferir na homologação |
| E5 | vitest 250 testes (report.ts 100% linhas/98% ramos pelo tdd-guide; ciclo com dependências falsas: prévia não envia/marca/limpa/alerta, falhas de envio, IA fora, limpeza protegida, links da IA removidos), tsc, eslint, build; amostra visual dos 2 e-mails com dados fictícios; leitura (só leitura) da config real: disparo segunda 07:00, geral com 3 destinatários, 5 encerrados elegíveis (iguais à regra antiga); fuso do servidor America/Sao_Paulo | ecc:typescript-reviewer (2 HIGH, 6 MEDIUM) + ecc:security-reviewer (0 CRITICAL/HIGH, 2 MEDIUM) + ecc:silent-failure-hunter (3 ALTA, 6 MÉDIA) | corrigidos: leitura falha antes do envio devolve o marcador e tenta de novo (alerta à TI se esgotar); alerta por e-mail à TI em qualquer falha/aviso; rota manual é prévia por padrão (envio só com send=1), segredo em tempo constante, CSP; destinatários validados no envio; texto do projeto delimitado como dado no prompt e links removidos da saída da IA; eventos mais recentes primeiro; limpeza do andamento só se o texto não mudou; timeouts de IA e SMTP; retry nas marcações. Aceitos: janela fixa de 7 dias; IA em série |
| E6 (segurança/qualidade) | vitest 393 testes (+143: autenticação da API, limite de requisições, rotas POST/GET/PATCH, gravarProjeto, rota do cron só envia com send=1, agendador extraído e testado, janela de disparo); cobertura das camadas de integração 96–100%; CLI 130 testes; tsc, build; npm audit produção 0 vulnerabilidades; hook do vault testado com nome acentuado | ecc:security-reviewer no projeto inteiro (0 CRITICAL, 2 HIGH, 5 MEDIUM, 5 LOW) + ecc:pr-test-analyzer + quality gate (audit, lint, build) | corrigidos: hook anti-segredo do vault ignorava arquivo com acento (fail-open) → quotepath=false e falha fechada (kit 1.4.1); Next 16.1.6→16.4.6 e nodemailer 8→10 (CVEs crítico/altos) + audit fix; cabeçalhos HSTS/X-Frame/nosniff/Referrer/Permissions e sem X-Powered-By; deploy.sh com StrictHostKeyChecking=accept-new; CLI limpa caracteres de controle do texto da API; tsc_out.txt fora do git. Riscos aceitos (a confirmar no G4): edição ampla de e-mails/destinatários por qualquer usuário logado, chave da API com acesso a todos os projetos, ECC sem versão fixa; lint antigo fora do escopo |

**Segurança (G3):** —
**Quality gate / cobertura:** —

## 11. Controle de mudanças
| # | Data | Mudança | Impacto (prazo/escopo) | Aprovado por |
|---|---|---|---|---|
| 1 | 27/11 | Mesclagem de `links` passa para o servidor (função `api_write_project`) na E4, junto com o deploy do quadro; até lá o CLI mescla no cliente (corrida conhecida, risco baixo: 1 usuário com chave) | sem impacto de prazo; escopo E4 + pequeno ajuste de SQL | Claude (decisão técnica; informada ao gestor no G2 da E3) |
| 2 | 02/12 | **Chave da API limitada aos projetos do dono:** com chaves entregues a 3 analistas (ids 5–7), cada chave só altera projeto em que o dono (`owner`) é o dono da chave; abrir projeto continua livre (o dono do card = dono da chave); a chave do gestor mantém acesso total. Leitura (`ver`) segue aberta a todas as chaves | escopo: API + função `api_write_project`/migration + testes; prazo: previsto mantido em 04/12 se publicado até lá; G4 depois da mudança | Gestor (02/12, revisão das sugestões do kit) — **desenvolvida 02/12**: migration v5_3 + `api-keys.mjs --acesso-total` + dica do 403 na CLI (kit 1.7.0); ensaio em transação desfeita 22/22; ecc:database-reviewer (0 CRITICAL/HIGH; 2 MEDIUM corrigidos: chave sem nome, projeto sem dono; gestor não pode ficar sem acesso total); **aplicada em produção 02/12** com OK do gestor (PR #5, deploy BUILD_ID TglHVzCoBOLzO_E3Ig26F); chave do gestor com acesso total, analistas limitados; nome da chave 6 corrigido para "João Antônio" (igual aos cards antigos) |

## 12. Implantação e volta atrás
**E1 (27/11):** cópia CSV de `dashboard_projects` (74 linhas) no OneDrive do projeto → migration v5 (COMMIT).
**E2 (27/11):** migration v5_1 (função `api_write_project`, EXECUTE só service_role) → PR [gguirocha/glpi-dashboard#1](https://github.com/gguirocha/glpi-dashboard/pull/1) mergeado → nginx: backup `/etc/nginx/conf.d/glpi-dashboard.conf.bak_20261127_112703_prj092`, config de `docs/infra/nginx-glpi-dashboard.conf`, `nginx -t` ok, reload → `deploy.sh` (sem `--validate`), BUILD_ID blVdjJlz0uOAXULYMFHpp, health 200 → chave do gestor (id 3) gravada direto no `.ti-mdf.env` (ACL só do usuário), nunca exibida.
**E4 (27/11):** migration v5_2 (links mesclados no servidor) → PR [gguirocha/glpi-dashboard#2](https://github.com/gguirocha/glpi-dashboard/pull/2) mergeado → `deploy.sh` (BUILD_ID 5N_LCYEJUpPjipbc5AO9y, health 200) → kit ti-mdf v1.4.0 (CLI envia delta de links) publicado depois da v5_2. Conferido: `/` 200, `/dev/quadro` 404, API sem chave 401, delta de links em produção ok (projeto de teste 103).
Volta atrás: app `.next.bak` + `pm2 restart`; nginx: restaurar o backup e `systemctl reload nginx`; banco: `DROP FUNCTION api_write_project` (a tela não depende dela).

Ordem: migration (aditiva, idempotente) → push + deploy de API → `projeto.mjs` → UI → reports. Volta atrás do app:
`.next.bak` do `deploy.sh`. Banco: mudanças aditivas, a tela antiga funciona com as colunas novas (sem DOWN); cópia
CSV de `dashboard_projects` antes do backfill.

## 13. Aceite
| Portão | Quem | Data | Ressalvas |
|---|---|---|---|
| G1 Escopo (patrocinador + solicitante) | Gestor de Projetos (Guilherme Rocha) | 27/11/2026 | sem ressalvas; inclui as decisões de desenho da seção 9 |
| G3 Liberação técnica (gestor) | Guilherme Rocha | 27/11/2026 | mudança nº 2 liberada em 02/12 |
| G4 Homologação (solicitante) | Guilherme Rocha | 02/12/2026 | A1–A7 ok; report de 30/11 recebido; riscos aceitos: edição ampla de e-mails/destinatários por usuário logado, ECC sem versão fixa, lint antigo fora do escopo |
| Encerramento (patrocinador) | Guilherme Rocha | 02/12/2026 | revisão de benefícios em 04/01/2027 |

## 14. Encerramento e lições aprendidas
**Realizado × previsto:** escopo R1–R10 entregue (R11 fila priorizada ficou para uma v3, como previsto); prazo prometido 04/12 → entregue 27/11 e aceito 02/12, com uma mudança de escopo (nº 2) incluída. 6 etapas, 4 PRs (#1, #2, #3, #4) + PR #5 da mudança nº 2.

**Revisão de benefícios (30 dias):** data 04/01/2027 09:00 (01/01 é feriado) · tarefa `revisao-beneficios-prj092` (confirmada na lista) · evento na agenda da TI `4kpsgmc14hm6ldghro9vrinf10` + cópia por e-mail · medição: `C:\claude\orgs\mundo-dos-ferros\scripts\glpi-dash-indicadores\indicadores_prj092.js` (só leitura)

**O que funcionou**
- Portões com evidência (ensaio de migration em transação desfeita, prévia do report sem envio, conferência agendada do 1º uso real) — nenhum incidente em produção.
- Revisões ECC acharam problemas reais antes de produção (CVE crítico do Next, hook do vault com acento, report sem alerta, chave sem nome abrindo brecha).
- O próprio projeto validou o kit: o que faltou na skill virou o kit 1.5.0–1.7.0.

**O que evitar / repetir diferente**
- Documento do Projeto dividido entre branches (quase perdeu registros) → regra de branch única no kit 1.5.0.
- Situação do card esquecida no G3 → comando do G3 passou a levar a situação.
- Cobertura da camada de integração só no fim (0% até a E6) → pr-test-analyzer por etapa de integração.
- Prévias repetidas esgotaram a cota gratuita da IA → máximo 2–3 prévias por dia.
- O PRJ-2026-093 não passou pelo card: projeto conduzido fora do fluxo não aparece no quadro — reforçar com a equipe.

**Pendências entregues à operação:** restringir edição de e-mails de report a administradores (Próximos Passos do vault); ALTER DEFAULT PRIVILEGES no schema public do Supabase do Dash.

## Diário
| 2026-12-02 | **G4 aceito** pelo gestor (report de 30/11 recebido); indicadores medidos no banco (só leitura); projeto **encerrado**; documento final docx/pdf no OneDrive; revisão de benefícios agendada para 04/01/2027 (tarefa + agenda da TI + cópia por e-mail) |
| Data | Evento |
|---|---|
| 2026-11-27 | Projeto aberto (card 92); explorer mapeou o módulo de projetos; 4 decisões do gestor (fases, report de exceções, chave só do gestor, prazo 1 semana); planner montou 6 etapas (5 dias úteis) |
| 2026-11-27 | Explorer apontou "anon escreve em dashboard_projects": descartado, teste de 27/11 deu 401 (grants revogados em 24/11) |
| 2026-11-27 | **G1 aprovado** pelo gestor; card 92 → Em desenvolvimento, prazo 04/12; E1 iniciada |
| 2026-11-27 | Termo de abertura exportado (docx + pdf timbrados) em OneDrive\Trabalho\Projetos6\PRJ-2026-092 Quadro de Projetos v2 |
| 2026-11-27 | E1: esquema real lido (read-only) e versionado em migration_v5_0_baseline.sql; achado: tabelas/sequências novas nascem com grants para anon/authenticated (default privileges) |
| 2026-11-27 | E1: migration v5 revisada por database-reviewer e security-reviewer, corrigida e ensaiada em transação desfeita (32/32) |
| 2026-11-27 | Decisão: eventos com ON DELETE RESTRICT (trilha de auditoria não some por DELETE na tela); código PRJ e prazo prometido protegidos na trigger. Fora do escopo (follow-up): ALTER DEFAULT PRIVILEGES do schema public para objetos futuros |
| 2026-11-27 | E1 aplicada em produção com OK do gestor: cópia CSV (74 projetos) → migration (COMMIT) → conferência: 74 com código, fases abertura/todo=1 · encerrado/done=71 · execucao/in_progress=2; ensaio repetido no banco migrado 32/32; anon via REST 401 nas 3 tabelas; vault atualizado |
| 2026-11-27 | **G2 da E1 aprovado** pelo gestor; E2 (API) iniciada |
| 2026-11-27 | E2 construída e revisada (commit `1b1768a`); achados das revisões corrigidos; nginx sem X-Real-IP/limite (proposta em docs/infra) |
| 2026-11-27 | E2 publicada com OK do gestor (v5_1, PR #1, nginx, deploy, chave id 3). Aceite na API publicada 11/11: A1, A2 (chave descartável id 4 revogada), A7, G2 simulado, prometido sem evento recusado, campo desconhecido recusado; X-Real-IP chegando ao app. Projeto de teste PRJ-2026-102 criado (remover na E6) |
| 2026-11-27 | Card 92 atualizado pela própria API: fase execução, 1/6 etapas, prometido 04/12, eventos G1 e G2 da E1 (retroativos) |
| 2026-11-27 | **G2 da E2 aprovado** pelo gestor; card 92 → 2/6 com evento G2 pela API; E3 iniciada |
| 2026-11-27 | E3: projeto.mjs reescrito para a API (kit ti-mdf v1.3.0/1.3.1), chave mestra removida do .ti-mdf.env do gestor pelo instalador; projeto de teste PRJ-2026-103 criado e concluído (remover na E6) |
| 2026-11-27 | **G2 da E3 aprovado** pelo gestor; card 92 → 3/6 pela skill; E4 iniciada |
| 2026-11-27 | E4 construída (commit `8e0e204`): quadro por fases, painel acessível, cache do modo apresentação, junção de links no servidor (v5_2) e CLI com delta (kit local `2367d69`, publicar só após a v5_2) |
| 2026-11-27 | E4 publicada com OK do gestor (v5_2, PR #2, deploy, kit v1.4.0). Visual com dados reais depende de login do gestor (homologação) |
| 2026-11-27 | **G2 da E4 aprovado** pelo gestor; card 92 → 4/6 pela skill; E5 iniciada |
| 2026-11-27 | E5 construída e revisada (3 agentes ECC, achados altos corrigidos); prévia real depende de publicar (IA e banco só no servidor); próximo disparo automático = segunda 30/11 07:00 |
| 2026-11-27 | **G2 da E5 aprovado** pelo gestor com OK para publicar já (segunda 30/11 sai no formato novo se a prévia real for aprovada; senão, volta atrás antes); card 92 → 5/6 |
| 2026-11-27 | E5 publicada (PR #3, BUILD_ID PQ8uoGLsVUXDdrByZIJwF, health 200). Prévia real no servidor: 1 geral + 6 individuais, nada enviado/marcado/limpo (conferido no banco). Achado: projetos de teste 102/103 aparecem em Entregas — remover antes de segunda 30/11 07:00 (pede OK do gestor) |
| 2026-11-27 | Com OK do gestor, projetos de teste PRJ-2026-102/103 apagados em transação (9 eventos + 2 projetos; títulos conferidos antes). Nova prévia real: 1 exceção, 12 entregas, 6 individuais, sem testes. Segunda 30/11 07:00 sai no formato novo |
| 2026-11-27 | E6 iniciada a pedido do gestor: revisão de segurança final e quality gate; correções na branch feat/prj-2026-092-e6 e no kit 1.4.1 (não publicados); roteiro de homologação em docs/HOMOLOGACAO.md |
| 2026-11-27 | **G3 liberado** pelo gestor (publicar agora, antes de segunda); card 92 → Homologação |
| 2026-11-27 | Publicado: PR #4 (BUILD_ID s11pPDU-IqJVbWAHINr1p, health 200; cabeçalhos de segurança conferidos; /api sem chave 401; /dev/quadro 404; agendador iniciou; prévia igual: 6 individuais, 1 exceção, 12 entregas). Kit 1.4.1 publicado, instalado e hooks do vault reinstalados (check 366/0). Cota diária gratuita do Gemini esgotada pelas prévias (429) — e-mails saem com texto registrado; cota volta 05:00 BRT, antes do disparo |
| 2026-11-27 | Homologação com o gestor (navegador do app, gestor logado): A3, A4 e A6 aprovados; A1, A2, A7 por evidência automatizada. Situação do card 92 corrigida para Em homologação pela tela (faltou no G3). Pendente: A5 na segunda 30/11 |
