# CLAUDE.md — Organizador Pessoal PWA (Offline-First + Google Drive)

Este arquivo define a arquitetura, regras de negócio, convenções de código e diretrizes de UX para o desenvolvimento deste projeto no Claude Code.

---

## 1. Visão e Propósito do Produto
Aplicativo Progressive Web App (PWA) instalável em celular (Android/iOS) e desktop, projetado para **descarregar compromissos da mente ("tirar da cabeça")** e proporcionar **paz de espírito antes de dormir**.

- **Princípio Central:** Captura instantânea offline (zero atrito) + organização clara por contextos de vida + fechamento diário tranquilo.
- **Sem servidor backend próprio:** Toda a persistência ocorre localmente no navegador (IndexedDB) com sincronização assíncrona para um arquivo JSON no Google Drive do próprio usuário.

---

## 2. Stack Tecnológica Obrigatória
- **Framework:** React 18+ com TypeScript e Vite
- **Estilização:** Tailwind CSS (interface limpa, alto contraste, foco em legibilidade mobile e desktop)
- **Ícones:** `lucide-react`
- **PWA / Offline:** `vite-plugin-pwa` (Workbox configurado para cache completo do app shell e assets)
- **Banco Local (Fonte da Verdade na UI):** `Dexie.js` (IndexedDB)
- **Autenticação & Nuvem:** Google Identity Services (OAuth 2.0 client-side) + Google Drive REST API v3 (`fetch` nativo, sem SDKs pesados desnecessários)

---

## 3. Estrutura de Pastas Recomendada
```text
src/
├── components/
│   ├── QuickCapture.tsx       # Input rápido focado para jogar ideias/tarefas no Inbox
│   ├── ItemCard.tsx           # Cartão compacto de tarefa com ações rápidas
│   ├── TriageModal.tsx        # Modal/Drawer para classificar itens do Inbox
│   ├── DailyShutdown.tsx      # Visão "Fechamento do Dia" (paz mental noturna)
│   └── SyncBadge.tsx          # Indicador discreto do status de sincronização
├── db/
│   └── database.ts            # Configuração do Dexie.js e helpers de CRUD
├── services/
│   ├── googleAuth.ts          # Fluxo OAuth 2.0 (Google Identity Services)
│   ├── googleDrive.ts         # Busca/criação da pasta e leitura/escrita do database.json
│   └── syncEngine.ts          # Motor de merge bidirecional baseado em updatedAt
├── types/
│   └── organizer.ts           # Tipos TypeScript, enums de contextos e status
├── hooks/
│   ├── useItems.ts            # Queries reativas com dexie-react-hooks
│   └── useSync.ts             # Gatilhos automáticos de sync (online, foco, debounce)
├── App.tsx
└── main.tsx
```

---

## 4. Modelo de Dados (`src/types/organizer.ts`)

```typescript
export type LifeContext =
  | 'inbox'
  | 'clt_contabilidade'
  | 'empresa_1'
  | 'empresa_2'
  | 'faculdade'
  | 'atualizacao_ingles'
  | 'fe_igreja'
  | 'casamento_lazer'
  | 'saude_caminhada';

export type ItemStatus =
  | 'inbox'          // Recém-capturado, ainda não triado
  | 'proximo_passo'  // Ação concreta pronta para executar
  | 'aguardando'     // Depende de terceiro, cliente, órgão ou data futura
  | 'agendado'       // Tem data/prazo real definido
  | 'concluido';     // Finalizado

export interface OrganizerItem {
  id: string;              // UUID v4 (crypto.randomUUID())
  title: string;           // Descrição objetiva da pendência
  notes?: string;          // Detalhes adicionais opcionais
  context: LifeContext;
  status: ItemStatus;
  dueDate?: string;        // ISO date (YYYY-MM-DD) — usar apenas para prazos reais
  waitingFor?: string;     // Quem ou o que destrava o item (quando status === 'aguardando')
  createdAt: number;       // Timestamp UTC (ms)
  updatedAt: number;       // Timestamp UTC (ms) — usado para resolução de conflitos
  deleted: boolean;        // Soft delete obrigatório para sincronização segura
}

export interface DriveDatabasePayload {
  version: number;
  lastSyncedAt: number;
  items: OrganizerItem[];
}
```

### Rótulos de Exibição dos Contextos
- `inbox`: Caixa de Entrada
- `clt_contabilidade`: CLT & Contabilidade
- `empresa_1`: Empresa 1
- `empresa_2`: Empresa 2
- `faculdade`: Faculdade (3º Ano)
- `atualizacao_ingles`: Atualização & Inglês
- `fe_igreja`: Fé & Igreja
- `casamento_lazer`: Casamento & Lazer
- `saude_caminhada`: Saúde & Caminhada

---

## 5. Regras de Sincronização com Google Drive (`syncEngine.ts`)

1. **Escopo OAuth:** Utilizar exclusivamente `https://www.googleapis.com/auth/drive.file`.
2. **Localização Remota:**
   - Buscar ou criar a pasta `OrganizadorPessoal` na raiz do Drive (`mimeType = 'application/vnd.google-apps.folder'`).
   - Dentro dela, buscar ou criar o arquivo `database.json`.
3. **Estratégia de Merge (Nunca sobrescrever às cegas):**
   - Ao sincronizar, baixar o `database.json` remoto (se existir).
   - Criar um `Map<string, OrganizerItem>` unindo itens locais (incluindo `deleted: true`) e itens remotos.
   - Para cada `id` presente em ambos, **mantém-se o registro com o maior `updatedAt`**.
   - Salvar o resultado consolidado no IndexedDB local e fazer upload (`PATCH` multipart) para o `database.json` no Drive.
4. **Gatilhos de Sincronização:**
   - Ao abrir o aplicativo (se autenticado e online).
   - Ao detectar evento `window.addEventListener('online')` ou `visibilitychange` (voltar para o app).
   - Após qualquer criação/edição local com **debounce de 3 segundos**.
   - Botão manual de "Sincronizar agora" no `SyncBadge`.
5. **Tratamento de Token Expirado:**
   - Como tokens OAuth client-side expiram após ~1 hora, se a API retornar `401 Unauthorized`, tentar renovação silenciosa (`prompt: ''`) ou exibir aviso discreto para reconectar sem bloquear o uso offline.

---

## 6. Diretrizes de UX e Telas do MVP

1. **Mobile-First e Abertura Instantânea:**
   - A interface deve renderizar imediatamente a partir do IndexedDB sem esperar resposta de rede.
   - O campo de **Captura Rápida** deve estar sempre acessível no topo ou via botão flutuante inferior, salvando direto em `context: 'inbox'` e `status: 'inbox'` ao pressionar `Enter`.
   - Incluir suporte opcional a ditado por voz (`SpeechRecognition` / `webkitSpeechRecognition` em `pt-BR`) no botão de microfone ao lado do input para captura durante caminhadas.
2. **Triagem Sem Atrito:**
   - Badge mostrando quantos itens estão no `Inbox`.
   - Tela/Modal rápido para escolher Contexto + Status (`Próximo Passo`, `Aguardando` com campo "De quem?", ou `Agendado` com data).
3. **Visão por Contextos:**
   - Abas ou pílulas horizontais roláveis para filtrar por frente de vida, além de uma visão geral mostrando apenas o que exige atenção (`Próximos Passos` e `Prazos Próximos`).
4. **Tela "Fechamento do Dia" (Paz Mental):**
   - Tela dedicada para revisar antes de dormir:
     1. Itens vencendo hoje ou amanhã;
     2. Lista compacta de itens em `Aguardando` (reforçando que estão monitorados e não precisam ocupar memória);
     3. Confirmação visual do backup no Google Drive e mensagem de encerramento do dia.

---

## 7. Decisões de Produto (dez/2026) — prevalecem sobre as seções acima
Ver `PLANO.md` para o plano completo.
- **Só celular Android.** Sem versão desktop; layout para uma mão, captura fixa na parte de baixo.
- **Tela inicial "Minha Semana"**: Atrasados, Hoje, Amanhã, Próximos dias e Sem data. A triagem do Inbox é opcional.
- **Captura em linguagem natural (pt-BR)** em `src/lib/parseCapture.ts`: datas ("amanhã", "sexta", "dia 20", "20/12", "5 de janeiro"), horários ("10h", "14:30", "às 9", "meio-dia"), recorrência ("todo dia 20", "toda quarta", "todos os dias") e contexto com `#` (aliases em `CONTEXT_ALIASES`).
- Campos extras no item: `dueTime` (HH:mm), `recurrence`, `checklist`, `completedAt`. Concluir item recorrente avança para a próxima data.
- **Sem Google Agenda e sem lembretes**: o usuário abre o app todo dia. Não integrar Agenda.
- **Etiquetas editáveis** (tabela `tags` no Dexie v2) substituem os contextos fixos; `item.tags: string[]`. Os ids das etiquetas iniciais são os antigos contextos. `#palavra` desconhecida cria etiqueta.
- **Minha Semana** (`groupItems` em `hooks/useItems.ts`): Prioridades de hoje, Atrasados, um grupo por dia dos próximos 7 dias (com repetições projetadas como prévia tracejada), Mais adiante, Sem data. Faixa `WeekStrip` rola até o dia.
- **Fechamento do Dia** (`DailyShutdown.tsx`, botão da lua; convite a partir das 18h): resolver pendências de hoje (Feito/Amanhã), ver amanhã, escolher até 3 prioridades (`item.priorityDate` = amanhã), lista de Aguardando, "Encerrar o dia" grava a data em localStorage.
- Etiquetas: ordem alfabética por padrão ou "Minha ordem" (arrastar em Ajustes; `lib/tagOrder.ts`, campo `order`).
- Tamanho do texto só nas notas (cartões e editor): `--nota-fs` (1 / 1,15 / 1,3) via `hooks/useNoteFont.ts`.
- Nota pode ser copiada como texto ou duplicada (`duplicateItem`, copia também os anexos).
- **Recorrência personalizada (17/12/2026):** `{ kind: 'interval', every, unit: day|week|month|year, anchorDay? }`, "A cada X ..." no editor (Repetir → Personalizado) e na captura ("a cada 15 dias", "a cada 2 semanas a partir de sexta").
- **Anotações em tela cheia (`NotesEditor.tsx`):** tocar em Anotações abre a tela; anexos (tirar foto, imagem da galeria, gravar áudio) ficam na tabela `attachments` (Dexie v4, Blob). Fotos reduzidas para até 1600 px JPEG (`lib/media.ts`). Voltar do Android fecha uma camada por vez (`hooks/useBackClose.ts`).
- **Importar do Trello (18/12/2026):** Ajustes → Importar do Trello lê o JSON exportado do quadro (`lib/trelloImport.ts`), mostra as listas (sugere as do quadro/lista "Sociedade", sem listas de concluídos), importa só cartões abertos e sem prazo concluído, com descrição, checklist, prazo e links de anexos, e aplica uma etiqueta (padrão "Nydza", criada se não existir). `item.importedFrom = 'trello:<id>'` evita duplicar.
- Itens do checklist quebram linha (textarea que cresce) em vez de cortar o texto.
- Nota tem `checklist` (ações), edição completa em `ItemEditor`, pesquisa e filtros (`lib/filter.ts`), tema claro/escuro/sistema (`hooks/useTheme.ts`, classe `dark` no `<html>`).
- **Sem Google Drive.** Backup no aparelho (`lib/backup.ts`): arquivos JSON no Origin Private File System, pasta `backups/`, 1 arquivo por tipo (`backup-<tipo>.json`: diario, semanal, manual, `seguranca` antes de restaurar); o novo substitui o anterior. Inclui os anexos em base64. Agendado às 3h, executado na primeira abertura após o horário. Nunca faz backup automático com o banco vazio.
- **Aviso de backup**: 7+ dias sem backup → faixa no app e notificação (no máximo 1/semana). `meta` (Dexie v3) guarda `lastBackupAt`/`lastReminderAt`; o service worker próprio (`src/sw.ts`, injectManifest) também verifica via Periodic Background Sync quando o Chrome permitir.
- **Painel** (`TagDashboard.tsx`, `lib/dashboard.ts`): tela inicial com até 9 cartões de etiquetas (grade 3×3) (pendentes), ordem por quantidade ou personalizada (arrastar com @dnd-kit, salva em localStorage), barra "Ver todas". Cartão abre a lista filtrada; Voltar/"Painel" retorna.
- Hospedagem: GitHub Pages em `/organizador-pessoal/` (base do Vite), deploy por GitHub Actions.

## 8. Variáveis de Ambiente e Convenções
- Usar `VITE_GOOGLE_CLIENT_ID` no arquivo `.env` (incluir `.env.example` no repositório e manter `.env` no `.gitignore`).
- Código limpo, componentes pequenos e tipagem estrita (`strict: true` no `tsconfig.json`).
- Evitar bibliotecas pesadas de UI; priorizar componentes leves em Tailwind CSS com estados claros de foco, toque e feedback visual.
- Não adicionar recursos não solicitados (como gamificação complexa, gráficos pesados ou notificações invasivas) que aumentem a ansiedade do usuário.- **Ordem única (12/12/2026):** a ordem dos cartões da tela inicial e a lista "Minha ordem" (Ajustes) são a mesma (`tag.order`). Arrastar em um lugar atualiza o outro; as 9 primeiras da lista viram os cartões, mesmo sem notas. Sem ordem própria, o painel fica automático (mais notas primeiro).
- **Etiquetas iniciais (12/12/2026):** instalação nova cria só Trabalho, Estudos, Saúde, Família e Pessoal. Atalhos (#facul, #treino, #casa…) apontam para elas, e os ids/atalhos antigos continuam valendo para quem já tem as etiquetas anteriores (`LEGACY_TAGS`).
