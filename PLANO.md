# Plano — Organizador Pessoal PWA (v5, só celular, sem Google)

Rascunho revisado em 07/12/2026 após a conversa. Nada será construído antes da sua aprovação.

## O problema real
Alimentar várias ferramentas (Trello, Evernote, Google Agenda) cansa e, mesmo assim, não dá uma visão simples do que há para fazer.

## O que o app precisa ser
**Um só lugar para anotar e uma só tela para ver a semana.**
- Anotar rápido como no Google Keep, em uma linha, sem formulário.
- Ver a semana inteira em uma tela.
- Olhar o app todos os dias (sem lembretes externos).

## Decisões já tomadas
- Contextos: `atualizacao_ingles` e `saude_caminhada` (nomes da especificação).
- **Só celular Android** (sem versão para computador). Layout pensado para uma mão. Hospedagem no GitHub Pages (necessária para instalar o app).
- **Sem Google Agenda** (08/12): o app é consultado todo dia, então não precisa de lembretes nem de vínculo com a Agenda.

## Mudanças em relação à v1
1. **Tela inicial = "Minha Semana":** Atrasados no topo, depois hoje e os próximos 6 dias, e uma seção "Sem data". O Inbox deixa de ser uma etapa obrigatória.
2. **Captura com data em português:** digitar "pagar DAS sexta 10h" já cria o item na sexta às 10h. O contexto é opcional (etiqueta colorida), e pode ser escrito com # (ex.: "#faculdade").
5. **Recorrência simples:** "todo dia 20", "toda segunda".
6. **Compartilhar para o app e atalho no ícone** (Android).
7. **Fechamento do Dia** mantido, com "3 prioridades de amanhã".

## Plano (4 passos)

### 1. Base e captura rápida offline
- Vite + React + TypeScript (strict) + Tailwind + lucide-react; especificação vira `CLAUDE.md`.
- Banco local Dexie; campo de captura com leitura de datas em pt-BR.
- PWA instalável, compartilhar para o app e atalho no ícone.
- **Pronto quando:** dá para instalar no Android e anotar itens com data, offline.

### 2. Tela "Minha Semana" e Fechamento do Dia ✓ (08/12)
- Semana com atrasados, dias e "Sem data"; concluir com um toque; editar; etiquetas de contexto; recorrência.
- Fechamento do Dia: vence hoje/amanhã, Aguardando, 3 prioridades de amanhã.
- **Pronto quando:** você consegue usar no dia a dia só com o celular (ainda sem Google).

### Ajustes feitos antes do passo 2 (08/12) ✓
- Editar a nota depois de criada (título, status, data, hora, repetição, etiquetas, anotações), com Excluir.
- Checklist de ações dentro da nota (progresso aparece no cartão, ex.: 1/2).
- Etiquetas editáveis em Ajustes (criar, renomear, mudar cor, excluir). Os antigos contextos viraram etiquetas; #palavra nova cria etiqueta.
- Pesquisa no topo (título, anotações e checklist) e botão Filtrar (status, data, etiquetas).
- Tema claro, escuro ou do sistema.

### 3. Painel de etiquetas e backup no aparelho ✓ (09/12)
- Tela inicial com até 9 cartões de etiquetas (grade 3×3) (contagem de notas pendentes, atrasadas e de hoje), ordem automática por quantidade ou personalizada arrastando, e barra "Ver todas" fixa acima da caixa de anotação. Tocar num cartão mostra só as notas da etiqueta.
- **Google Drive descartado** (09/12): backup automático no próprio aparelho, de madrugada (na primeira abertura após 3h), semanal por padrão, com opção diária ou manual. 2 arquivos por tipo, substituindo o mais antigo. Restaurar, restaurar de arquivo e "Salvar cópia" (Compartilhar/Downloads).
- Aviso semanal (09/12): se ficar 7 dias sem backup, faixa no app e notificação do Android (no máximo 1 por semana).
- Ajustes de 10/12: painel 3×3 (9 cartões), dias da semana com borda, "Ver todas" azul, copiar/duplicar nota, etiquetas A–Z ou em ordem própria, tamanho do texto das notas.
- Limite conhecido: um app web não grava sozinho numa pasta visível do celular nem roda com o app fechado. Se isso for necessário, a saída é empacotar como APK (Capacitor).

### 4. Publicação e migração
- Publicar no GitHub Pages; instalar no Android.
- Trazer as pendências abertas do Trello para o app (posso ler seus quadros e importar).
- Uma semana de uso real e ajustes.

## Fica para depois
Projetos com várias etapas, Revisão Semanal completa, estatísticas.
