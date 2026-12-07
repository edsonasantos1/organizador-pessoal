# Organizador Pessoal

App para celular (PWA) que junta tudo em um lugar só: anote rápido, veja a semana e feche o dia em paz.
Funciona offline. Os dados ficam no próprio celular (e, a partir do passo 3, com backup no seu Google Drive).

## Como anotar
Digite do seu jeito e toque em enviar:
- `pagar DAS sexta 10h #clt`
- `reunião amanhã 14:30 #e1`
- `culto toda quarta 19h30 #igreja`
- `enviar guia todo dia 20`
- `entregar TCC 20/12 #facul`

Contextos (#): `clt`, `contabilidade`, `e1`/`empresa1`, `e2`/`empresa2`, `facul`/`faculdade`, `ingles`, `fe`/`igreja`, `casamento`/`lazer`, `saude`/`caminhada`.

## Instalar no Android
Abra o endereço do app no Chrome, toque nos três pontos e em **Instalar app** (ou "Adicionar à tela inicial").
Depois de instalado:
- Segure o ícone e toque em **Anotar** para abrir direto no campo.
- Em qualquer app, use **Compartilhar → Organizador** para mandar um texto ou link para o campo de anotação.

## Desenvolvimento
```bash
npm install
npm run dev      # servidor local
npm run build    # gera dist/
```
Publicação automática no GitHub Pages a cada push na branch `main` (`.github/workflows/deploy.yml`).
Veja `CLAUDE.md` (arquitetura e regras) e `PLANO.md` (plano por passos).
