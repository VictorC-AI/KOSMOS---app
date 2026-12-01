# Decisões do KOSMOS

Registro das decisões do projeto. O planejamento completo da Fase 0 (MVP, arquitetura, modelo de dados, riscos e backlog) está no documento "KOSMOS — Fase 0: Planejamento", no Project "Kosmos - Meu App" do Claude.

Regra: uma decisão só entra em "Aprovadas" quando o Victor aprovar. Ao mudar algo, registre a data e o motivo, sem apagar o histórico.

## Aprovadas

| Data | Decisão |
| --- | --- |
| 16/10/2026 | Desenvolvimento em fases (0 a 6), validando cada uma antes de aumentar a complexidade (documento mestre). |
| 16/10/2026 | Só o Victor usa no início, mas com contas separadas desde o primeiro dia. Sem dados compartilhados entre pessoas no MVP. |
| 16/10/2026 | Primeiro módulo depois da base: calendário e tarefas. |
| 16/10/2026 | Escopo do MVP aprovado, incluindo o plano de estudo para provas. |
| 16/10/2026 | Login por e-mail e senha e também com Google. |
| 16/10/2026 | Stack: React + TypeScript + Vite no front; Supabase (Postgres, Auth, RLS, funções, Edge Functions, `pg_cron`) no back-end; publicação na Cloudflare; CI no GitHub Actions. |
| 16/10/2026 | Ferramentas da base: oxlint (lint, padrão do template atual do Vite), Vitest (testes), TypeScript em modo `strict`. |
| 16/10/2026 | Se uma integração for inviável, o cadastro manual cobre a mesma necessidade. |
| 16/10/2026 | Fontes e cores da marca: Archivo (variável) e JetBrains Mono, self-hosted; azul `#233DFF`, creme `#F4EFE6`, preto `#000000`. Substituem os valores de referência do documento mestre. |
| 16/10/2026 | Banco: Supabase CLI no projeto (versão fixa no `package.json`), migrações em `supabase/migrations`, tabelas com nomes em inglês como no planejamento. Testes de banco em Vitest + `pg` (em vez de pgTAP), para usar uma ferramenta só. Realtime, Storage e Analytics desligados no ambiente local. |
| 18/11/2026 | Projeto Supabase de produção: ainda não criado (a informação de 16/10 estava errada). Será criado numa organização separada só para o app, na conta atual do Victor, para poder ser transferido depois. As migrações só vão para ele depois de passar no CI e com aprovação. |
| 18/11/2026 | Projeto de produção é o "App - Org pessoal" (organização separada, ligado com `supabase link`). Migrações da 0.1 aplicadas e conferidas (tabelas recusam visitante). O projeto antigo "KOSMOS", pausado, não é usado. |
| 18/11/2026 | Mudança de foco: versão 0.1 usável o quanto antes (visual base, login, entregas, compromissos, hábitos, tela Hoje, calendário), melhorando com o uso. Moodle, notificações e Google Agenda ficam para depois da 0.1. |
| 18/11/2026 | Tailwind v4 adotado, com tokens no `@theme` (`src/index.css`). Fontes via Fontsource (arquivos empacotados no build, sem Google Fonts). Nome e slogan em `src/marca.ts`. |
| 18/11/2026 | Desenvolvimento da 0.1 contra o projeto Supabase na nuvem (sem Docker na máquina). Testes de banco rodam no CI. |
| 18/11/2026 | Calendário com FullCalendar v6 (MIT; mês, semana, dia, arrastar). A v7 exige `temporal-polyfill`, o que anteciparia a decisão de datas; migrar depois fica restrito a `src/agenda/Calendario.tsx`. Carregado sob demanda para não pesar a tela Hoje. |
| 18/11/2026 | Repositório limpo: ao fim de cada etapa, remover o que ficou sem uso (arquivos, CSS, dependências, scripts, trechos do README) e conferir `git status` antes de cada commit. |
| 18/11/2026 | Moodle: importação pelo link .ics no servidor (Edge Function `moodle-sync`, a cada 2 h, e "Sincronizar agora"). Link no Supabase Vault, só https da Unicamp. UID evita duplicar; LAST-MODIFIED detecta mudança; cancelada é marcada, nunca apagada. |
| 18/11/2026 | Conflito Moodle × edição: o que o Victor editou no KOSMOS prevalece, campo a campo (`user_edited`, preenchido pelo banco). O Moodle só atualiza os campos não editados; data alterada lá ainda gera aviso. |
| 18/11/2026 | Avisos: só mudanças relevantes (nova, data alterada, cancelada), um por disciplina; primeira importação vira um resumo. Lembretes configuráveis (padrão 3 dias, 1 dia e no dia), cada um enviado uma vez, às 7h locais. |
| 18/11/2026 | Canal: Web Push (PWA) + caixa de avisos no app, reaproveitando o código do LAEG/BeaCreative (webpush.ts conferido contra a RFC 8291). E-mail fica para depois, se precisar. Ícone provisório em `public/icons`. |
| 18/11/2026 | `@supabase/supabase-js` fixado em 2.119.0: versão com menos de 24 h de publicada não entra (política do Deno contra pacote adulterado). |
| 19/11/2026 | Prioridades: 1. Saudação na tela Hoje; 2. Notificações + Moodle; 3. Protótipo visual (depois). Assistente de IA adiado: não implementar. |
| 19/11/2026 | A integração GitHub do Supabase aplica as migrações em produção a cada push na `main` (verificação "Supabase Preview" no commit 46ee266, 01:55 UTC de 19/11), sem esperar o CI. Logo, push na `main` equivale a `db push`: só com pergunta ao Victor. |
| 19/11/2026 | Lembrete de hábito: horário por hábito, um por dia, só se ainda não feito e meta semanal não batida. Lembretes rodam a cada 15 min. Horário silencioso: nada vai ao celular; lembretes esperam o fim; avisos do Moodle ficam só na caixa. Tipo desligado não gera aviso (nem caixa nem celular), exceto "Moodle desconectado". |
| 19/11/2026 | Integração GitHub do Supabase: "Deploy to production" desligado pelo Victor e conferido no painel. Ela não aplica mais migrações sozinha; migração em produção só por `db push`, depois do CI verde e com aprovação. |
| 19/11/2026 | Só chaves novas: o front usa a publishable (`sb_publishable_`) e as Edge Functions usam a secreta via `SUPABASE_SECRET_KEYS`, sem depender da anon/service_role legacy, que serão desativadas (a service_role vazou na saída de um comando em 19/11). |
| 01/12/2026 | Migrações do Moodle, push e avisos aplicadas em produção por `db push`, depois do CI verde. |
| 01/12/2026 | Par VAPID novo em produção: a privada anterior não estava guardada. A privada fica só nos secrets do Supabase; a pública em `src/push/push.ts`. `VAPID_SUBJECT` é o e-mail do Victor. |
| 01/12/2026 | Edge Functions `moodle-sync` e `lembretes` publicadas; Vault com `functions_url` e `cron_secret`; pg_cron ativo (2 h e 15 min). Chamada de teste pelo banco respondeu 200. |
| 01/12/2026 | App publicado na Cloudflare como Worker só de arquivos estáticos (`wrangler.jsonc`, modo SPA), ligado ao GitHub: `https://kosmos---app.victordevv-ui.workers.dev`. As `VITE_*` ficam nas variáveis de **build** do Worker. Site URL e Redirect URLs do Supabase Auth apontam para esse endereço. |
| 01/12/2026 | Direção visual muda de "minimalista sem decoração" para **galáxia**: fundo 3D de estrelas em movimento lento (React Three Fiber) e, por seção, a câmera foca num planeta (Hoje = Terra, Calendário = Saturno, Hábitos = Lua, Avisos = Júpiter). Conteúdo sobre superfícies sólidas, contraste ≥ 4,5:1. Texturas de domínio público (NASA) ou geradas por código, com origem registrada. 3D lazy, com fallback estático (movimento reduzido, economia de bateria, aparelho fraco). Primeiro um protótipo em `/prototipo`, sem mexer nas telas atuais; aplicar no app só depois de o Victor ver publicado. Regras na skill kosmos-design-system, seção 9. |
| 01/12/2026 | Cadastro de novos usuários continua aberto, por escolha do Victor. O RLS isola os dados por conta; se aparecer conta estranha, desligar em Authentication → Sign In / Providers. |
| 01/12/2026 | Correção: as chaves legacy (anon/service_role) **não** estavam desativadas (o Auth ainda aceitava a anon legacy, conferido em 01/12). Nada do app depende delas (front com publishable, Edge Functions com `SUPABASE_SECRET_KEYS`, cron com o segredo do Vault); desativadas pelo Victor no mesmo dia e conferidas: a anon legacy agora recebe 401 "Legacy API keys are disabled"; publishable e Edge Functions (chamada do cron) seguem respondendo 200. |
| 01/12/2026 | Protótipo galáxia aprovado: conteúdo no centro, espaço ao fundo, planeta como cenário. As telas novas já seguem esse visual. |
| 01/12/2026 | Calendário próprio (grade de mês, semana e dia, visão do dia, filtro por tipo) substitui o FullCalendar. Remarcar passa a ser pela edição do item, sem arrastar. |
| 01/12/2026 | Ordem de trabalho: 1. horário real no protótipo; 2. editar/apagar (Moodle vira "oculto"); 3. botão "Instalar app"; 4. calendário próprio; 5. status de sincronização e push na aba Avisos; 6. login com Google; 7. script de backup. Google Agenda e o novo do Moodle ficam para depois. |
| 01/12/2026 | Metas de desempenho: tela Hoje em até ~2 s no celular em 4G; resposta a clique e troca de tela < 1 s (ideal < 200 ms, com atualização otimista). O 3D carrega depois do conteúdo, pausa com a aba em segundo plano e reduz qualidade em aparelho fraco. Lighthouse e tamanho do build medidos antes e depois de cada etapa. |
| 01/12/2026 | 3D real só no desktop, iniciado com o navegador ocioso. Motivo: no Lighthouse de celular a cena levava a nota de ~96 para ~58 (TBT ~2 s). No celular/tablet (e como fallback em qualquer aparelho) fica o "céu leve": estrelas em canvas 2D e planetas em imagem renderizada da própria cena, com zoom + fade na troca de seção. Vídeo em loop avaliado e descartado (sem transparência e um loop sem emenda precisaria de ~5 min). Meta: celular ~95 e TBT < 200 ms. |

## Pendentes (não presumir)

- **Notas do Moodle:** experimento separado (token do app móvel, fluxo de SSO da Unicamp, só leitura). Não implementar antes de validar.

- **Nome e identidade visual são provisórios (18/11/2026).** O Victor pretende fazer um rebranding depois que a primeira versão estiver em uso: o nome "KOSMOS" e a aparência devem mudar. Até lá, seguem o nome e o visual atuais. Consequência para o código: o nome do produto, a logo e as cores ficam centralizados (uma constante de marca e os tokens de tema), nunca espalhados pelo código, para a troca ser simples.

- Logo do KOSMOS: proposta em PNG (estrela de quatro pontas com órbita e ponto azul, no Project do Claude). Falta uma versão vetorial (SVG) sem brilho e sem degradê para ícone pequeno, e decidir o azul: a logo usa cerca de `#0852FD` a `#1D74FD`, diferente do `#233DFF` da marca. O `#1D74FD` tem contraste de 4,66:1 sobre o fundo quase preto e pode servir como o azul de texto no tema escuro.
- Proposta visual completa (paleta final, variante clara do azul para o tema escuro, cores de estado, tipografia, navegação e dashboard), a ser validada antes de construir telas.
- Biblioteca de datas com fuso: `Temporal` com polyfill ou `date-fns-tz`, a decidir com um teste na Fase 1.
- Adoção de React Router, TanStack Query e Zod: recomendados na Fase 0, instalados só quando o item do backlog precisar deles.
- Estrutura de pastas por módulo do produto, a definir quando surgir o primeiro módulo.

## Dependem de pesquisa

Moodle da Unicamp: **resolvido em 16/10/2026.** A exportação de calendário funciona (link .ics com token pessoal, Moodle 4.5). O feed testado trouxe 30 eventos entre 14/10 e 14/12/2026, com `UID`, `SUMMARY`, `DESCRIPTION`, `CATEGORIES`, `LAST-MODIFIED`, `DTSTART` e `DTEND` em UTC. Consequências para a importação:

- Deduplicar pelo `UID` e só atualizar quando `LAST-MODIFIED` mudar.
- O feed cobre uma janela de tempo (`recentupcoming`): evento que some de dentro da janela foi cancelado; evento que saiu da janela, não.
- Prazos chegam como 03:00 UTC (meia-noite em Brasília): exibir no fuso do usuário e tratar meia-noite como "até o fim do dia anterior" quando for prazo de entrega.
- O link equivale a uma senha: guardar só no servidor, criptografado, nunca em log nem no repositório.


- Google Classroom e Google Calendar: verificação do app no Google e permissões da conta institucional.
- Open Finance: custo e contrato do agregador.
