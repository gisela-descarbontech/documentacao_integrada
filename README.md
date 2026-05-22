# Documentação Integrada

Sistema de gestão de documentos com PDF consolidado para a equipe de logística de biodiesel da Raizen.

## Estrutura do Projeto

```
documentacao_integrada/
├── frontend/          # React + TypeScript (Vite)
├── backend/           # Node.js + Express + TypeScript
├── shared/            # Tipos TypeScript compartilhados
├── tsconfig.base.json # Configuração TypeScript base
├── .eslintrc.json     # Configuração ESLint
├── .prettierrc        # Configuração Prettier
└── package.json       # Monorepo workspaces
```

## Pré-requisitos

- Node.js >= 18
- npm >= 9
- PostgreSQL
- Redis

## Instalação

```bash
npm install
```

## Desenvolvimento

```bash
# Frontend (porta 3000)
npm run dev:frontend

# Backend (porta 3001)
npm run dev:backend
```

## Testes

```bash
# Executar todos os testes
npm run test

# Testes do backend
npm run test --workspace=backend

# Testes do frontend
npm run test --workspace=frontend
```

## Stack Tecnológica

- **Frontend**: React 18, TypeScript, Vite, React Router
- **Backend**: Node.js, Express, TypeScript
- **Banco de Dados**: PostgreSQL
- **Armazenamento**: AWS S3
- **OCR**: Tesseract.js
- **PDF**: pdf-lib
- **Filas**: Bull + Redis
- **Testes**: Vitest + fast-check (property-based testing)
# documentacao_integrada
