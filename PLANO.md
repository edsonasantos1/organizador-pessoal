# Plano — Organizador Pessoal PWA (v3, só celular)

Rascunho revisado em 07/12/2026 após a conversa. Nada será construído antes da sua aprovação.

## O problema real
Alimentar várias ferramentas (Trello, Evernote, Google Agenda) cansa e, mesmo assim, não dá uma visão simples do que há para fazer.

## O que o app precisa ser
**Um só lugar para anotar e uma só tela para ver a semana.**
- Anotar rápido como no Google Keep, em uma linha, sem formulário.
- Ver a semana inteira em uma tela, junto com os compromissos que já estão no Google Agenda.
- Receber lembretes no celular no horário certo.

## Decisões já tomadas
- Contextos: `atualizacao_ingles` e `saude_caminhada` (nomes da especificação).
- **Só celular Android** (sem versão para computador). Layout pensado para uma mão. Hospedagem no GitHub Pages (necessária para instalar o app).
- Client ID OAuth: ainda não existe, será criado com guia no passo 3.

## Mudanças em relação à v1
1. **Tela inicial = "Minha Semana":** Atrasados no topo, depois hoje e os próximos 6 dias, e uma seção "Sem data". O Inbox deixa de ser uma etapa obrigatória.
2. **Captura com data em português:** digitar "pagar DAS sexta 10h" já cria o item na sexta às 10h. O contexto é opcional (etiqueta colorida), e pode ser escrito com # (ex.: "#faculdade").
3. **Lembretes pelo Google Agenda:** item com horário vira um evento no seu Google Agenda com notificação. O aviso chega pelo app do Agenda no Android, mesmo com o organizador fechado. Um PWA sem servidor não consegue disparar lembretes sozinho de forma confiável.
4. **Agenda dentro da semana:** os eventos que já estão no Google Agenda aparecem na mesma tela (somente leitura).
5. **Recorrência simples:** "todo dia 20", "toda segunda".
6. **Compartilhar para o app e atalho no ícone** (Android).
7. **Fechamento do Dia** mantido, com "3 prioridades de amanhã".

## Plano (4 passos)

### 1. Base e captura rápida offline
- Vite + React + TypeScript (strict) + Tailwind + lucide-react; especificação vira `CLAUDE.md`.
- Banco local Dexie; campo de captura com leitura de datas em pt-BR.
- PWA instalável, compartilhar para o app e atalho no ícone.
- **Pronto quando:** dá para instalar no Android e anotar itens com data, offline.

### 2. Tela "Minha Semana" e Fechamento do Dia
- Semana com atrasados, dias e "Sem data"; concluir com um toque; editar; etiquetas de contexto; recorrência.
- Fechamento do Dia: vence hoje/amanhã, Aguardando, 3 prioridades de amanhã.
- **Pronto quando:** você consegue usar no dia a dia só com o celular (ainda sem Google).

### 3. Google: backup no Drive, Agenda e lembretes
- Criar o Client ID OAuth com você (passo a passo).
- Backup automático do `database.json` no Drive e restauração em caso de troca ou perda do celular (sem sincronização entre aparelhos, o que simplifica bastante).
- Ler eventos do Google Agenda na semana; criar evento com lembrete para itens com horário.
- **Pronto quando:** um item com horário gera aviso no celular e o backup aparece no Drive.

### 4. Publicação e migração
- Publicar no GitHub Pages; instalar no Android.
- Trazer as pendências abertas do Trello para o app (posso ler seus quadros e importar).
- Uma semana de uso real e ajustes.

## Fica para depois
Projetos com várias etapas, Revisão Semanal completa, estatísticas.
