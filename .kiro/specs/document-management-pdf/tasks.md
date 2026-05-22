# Implementation Plan: Gestão de Documentos com PDF Consolidado

## Overview

Implementação do módulo de gestão de documentos para a equipe de logística de biodiesel da Raizen. O sistema permite digitalizar documentos, classificá-los, extrair dados via OCR, agrupá-los por produto e gerar PDFs consolidados. Stack: React + TypeScript (frontend), Node.js + Express (backend), PostgreSQL, AWS S3, Tesseract.js, pdf-lib, Bull/Redis, fast-check.

## Tasks

- [x] 1. Configuração do projeto e interfaces base
  - [x] 1.1 Criar estrutura de diretórios do projeto e configurar dependências
    - Inicializar monorepo com frontend (React + TypeScript) e backend (Node.js + Express)
    - Configurar `tsconfig.json`, ESLint, Prettier
    - Instalar dependências: `pdf-lib`, `tesseract.js`, `bull`, `ioredis`, `fast-check`, `multer`, `aws-sdk`, `pg`, `uuid`
    - Configurar Vitest como framework de testes
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 1.2 Definir interfaces e tipos TypeScript compartilhados
    - Criar `shared/types/document.ts` com `DocumentType`, `ValidationError`, `UploadResult`, `ClassificationResult`
    - Criar `shared/types/ocr.ts` com `OcrExtractionResult`, `ExtractedField`, `FieldDefinition`
    - Criar `shared/types/pdf.ts` com `PdfGenerationRequest`, `PdfGenerationResult`, `CoverPageData`
    - Criar `shared/types/grouping.ts` com `ProductGroup`, `GroupedDocument`
    - Criar `shared/types/storage.ts` com `StorageResult`, `FileMetadata`
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1_

  - [x] 1.3 Criar schema do banco de dados e migrations
    - Criar migration para tabela `operations` (id, code, status, timestamps)
    - Criar migration para tabela `documents` (id, operation_id, file_name, mime_type, file_size_bytes, storage_key, document_type, product_name, status, timestamps)
    - Criar migration para tabela `ocr_extractions` (id, document_id, extracted_fields JSONB, overall_confidence, processing_time_ms, status, timestamps)
    - Criar migration para tabela `product_groups` (id, operation_id, product_name, completion_status, digitized_count, total_required, timestamps)
    - Criar migration para tabela `consolidated_pdfs` (id, product_group_id, storage_key, page_count, file_size_bytes, generated_at, expires_at, status)
    - Criar migration para tabela `pdf_documents` (id, consolidated_pdf_id, document_id, page_order, document_type)
    - _Requirements: 7.1, 7.2_

- [ ] 2. Implementar serviço de upload e validação de documentos
  - [x] 2.1 Implementar `DocumentUploadService` no backend
    - Criar endpoint `POST /api/documents/upload` com `multer` para multipart/form-data
    - Implementar validação de formato (PDF, JPEG, PNG) e tamanho (máx. 20MB)
    - Implementar limite de 10 arquivos por operação
    - Retornar erros específicos: `INVALID_FORMAT`, `FILE_TOO_LARGE`, `MAX_FILES_EXCEEDED`
    - Gerar `documentId` (UUID) e salvar metadados no banco
    - _Requirements: 1.1, 1.3, 1.4, 1.5_

  - [ ] 2.2 Escrever teste de propriedade para validação de arquivo
    - **Property 1: Validação de arquivo (formato, tamanho e quantidade)**
    - Gerar arquivos arbitrários com formatos, tamanhos e quantidades variados usando fast-check
    - Verificar que apenas PDF/JPEG/PNG ≤ 20MB são aceitos, máximo 10 por operação
    - **Validates: Requirements 1.1, 1.3, 1.4, 1.5**

  - [ ] 2.3 Implementar componente de upload no frontend
    - Criar componente `DocumentUpload` com drag-and-drop e seleção de arquivo
    - Implementar captura via câmera usando `navigator.mediaDevices.getUserMedia` com resolução mínima 1920x1080
    - Exibir pré-visualização do documento em até 5 segundos após upload
    - Tratar erro de câmera indisponível com fallback para upload de arquivo
    - Exibir mensagens de erro para formato inválido e tamanho excedido
    - _Requirements: 1.1, 1.2, 1.4, 1.5, 1.6, 1.7_

  - [ ] 2.4 Escrever testes unitários para o serviço de upload
    - Testar cenários: arquivo vazio, exatamente 20MB, formato inválido, câmera indisponível
    - Testar geração de pré-visualização
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.7_

- [ ] 3. Implementar serviço de classificação de documentos
  - [x] 3.1 Implementar `DocumentClassificationService` no backend
    - Criar endpoint `POST /api/documents/:id/classify` que recebe `documentType`
    - Validar que `documentType` é um dos 4 tipos válidos
    - Impedir submissão sem tipo selecionado (retornar erro 400)
    - Permitir alteração de tipo enquanto não confirmado
    - Persistir classificação final no banco ao confirmar
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [ ] 3.2 Escrever teste de propriedade para classificação obrigatória
    - **Property 2: Classificação obrigatória para submissão**
    - Gerar documentos com e sem tipo selecionado usando fast-check
    - Verificar que submissão sem tipo é sempre rejeitada
    - **Validates: Requirements 2.2**

  - [ ] 3.3 Escrever teste de propriedade para persistência da classificação
    - **Property 3: Persistência da classificação**
    - Gerar sequências arbitrárias de alterações de tipo antes da confirmação
    - Verificar que apenas o tipo final no momento da confirmação é persistido
    - **Validates: Requirements 2.3, 2.4**

  - [ ] 3.4 Implementar componente de classificação no frontend
    - Criar componente `DocumentClassification` com lista de seleção única dos 4 tipos
    - Exibir confirmação visual da classificação atribuída
    - Bloquear envio sem tipo selecionado com mensagem de erro
    - Permitir alteração antes da confirmação
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [ ] 4. Checkpoint - Verificar upload e classificação
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implementar serviço de OCR
  - [ ] 5.1 Implementar `OcrService` no backend com processamento assíncrono
    - Configurar fila Bull/Redis para processamento OCR assíncrono
    - Implementar worker que processa documentos com Tesseract.js
    - Definir campos esperados por tipo de documento (SAT: número, data, placa, produto, volume manifestado, volume recebido; Boletim: número, data, produto, resultado; NF-e: número, data, CNPJ, produto, quantidade, valor; Certificado: número, data, lote, produto, resultado)
    - Calcular confiança por campo e confiança geral
    - Marcar campos com confiança < 90% como `LOW_CONFIDENCE`
    - Marcar campos não encontrados como `NOT_FOUND`
    - Persistir resultado na tabela `ocr_extractions`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7_

  - [ ] 5.2 Escrever teste de propriedade para classificação de status dos campos OCR
    - **Property 4: Classificação de status dos campos OCR**
    - Gerar resultados de extração com confiança variada usando fast-check
    - Verificar que campos < 90% são `LOW_CONFIDENCE`, não encontrados são `NOT_FOUND`, e edições manuais são persistidas
    - **Validates: Requirements 3.5, 3.6, 3.7**

  - [ ] 5.3 Implementar endpoint de revisão e edição de dados extraídos
    - Criar endpoint `GET /api/documents/:id/extraction` para retornar dados extraídos
    - Criar endpoint `PUT /api/documents/:id/extraction` para edição manual de campos
    - Criar endpoint `POST /api/documents/:id/extraction/confirm` para confirmação
    - Destacar campos com confiança < 90% na resposta
    - _Requirements: 3.5, 3.6, 3.7_

  - [ ] 5.4 Implementar componente de revisão OCR no frontend
    - Criar componente `OcrReview` que exibe campos extraídos
    - Destacar visualmente campos com confiança < 90%
    - Permitir edição manual de qualquer campo
    - Botão de confirmação dos dados
    - Exibir mensagem de falha parcial/total quando aplicável
    - _Requirements: 3.5, 3.6, 3.7_

- [ ] 6. Implementar serviço de agrupamento por produto
  - [ ] 6.1 Implementar `DocumentGroupingService` no backend
    - Criar endpoint `GET /api/operations/:id/groups` que retorna grupos ordenados alfabeticamente
    - Agrupar documentos pelo campo `product_name`
    - Documentos sem produto vão para grupo "Sem Produto" ao final da lista
    - Calcular `digitizedCount` e `totalRequired` (4) por grupo
    - Implementar filtro por um ou mais produtos via query params
    - Retornar mensagem quando filtro não encontrar documentos
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ] 6.2 Escrever teste de propriedade para agrupamento por produto
    - **Property 5: Agrupamento de documentos por produto**
    - Gerar conjuntos de documentos com produtos variados usando fast-check
    - Verificar que cada documento aparece em exatamente um grupo
    - **Validates: Requirements 4.1, 4.3**

  - [ ] 6.3 Escrever teste de propriedade para ordenação dos grupos
    - **Property 6: Ordenação dos grupos de produto**
    - Gerar conjuntos de grupos com nomes variados usando fast-check
    - Verificar ordem alfabética com "Sem Produto" sempre ao final
    - **Validates: Requirements 4.2, 4.4**

  - [ ] 6.4 Escrever teste de propriedade para filtro por produto
    - **Property 7: Filtro por produto**
    - Gerar documentos e seleções de filtro arbitrárias usando fast-check
    - Verificar que resultado contém apenas documentos dos produtos selecionados
    - **Validates: Requirements 4.5**

  - [ ] 6.5 Implementar componente de agrupamento no frontend
    - Criar componente `ProductGroupList` que exibe grupos ordenados
    - Implementar filtro por produto com seleção múltipla
    - Exibir mensagem quando filtro não retornar resultados
    - Exibir grupo "Sem Produto" ao final
    - _Requirements: 4.2, 4.4, 4.5, 4.6_

- [ ] 7. Checkpoint - Verificar OCR e agrupamento
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implementar gerador de PDF consolidado
  - [ ] 8.1 Implementar `PdfGeneratorService` no backend
    - Criar endpoint `POST /api/groups/:id/generate-pdf` para iniciar geração
    - Implementar geração assíncrona via fila Bull/Redis com timeout de 60 segundos
    - Usar `pdf-lib` para criar PDF consolidado
    - Gerar capa com: nome do produto, lista de documentos, data/hora (dd/MM/yyyy HH:mm), código da operação
    - Ordenar documentos: Capa → SAT → Boletim → NF-e → Certificado
    - Armazenar PDF gerado no S3
    - Disponibilizar download por no mínimo 24 horas
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [ ] 8.2 Implementar verificação de documentos ausentes
    - Criar endpoint `GET /api/groups/:id/missing-documents` que retorna tipos faltantes
    - Ao solicitar geração com documentos ausentes, retornar lista de faltantes
    - Permitir geração parcial (sem documentos ausentes) ou cancelamento
    - _Requirements: 5.6, 5.7_

  - [ ] 8.3 Escrever teste de propriedade para estrutura do PDF
    - **Property 8: Estrutura e ordenação do PDF consolidado**
    - Gerar grupos com combinações variadas de documentos usando fast-check
    - Verificar que capa é primeira página e documentos seguem ordem correta
    - **Validates: Requirements 5.1, 5.2, 5.4**

  - [ ] 8.4 Escrever teste de propriedade para conteúdo da capa
    - **Property 9: Completude do conteúdo da capa**
    - Gerar dados de capa com valores variados usando fast-check
    - Verificar que todos os campos obrigatórios estão presentes na capa
    - **Validates: Requirements 5.3**

  - [ ] 8.5 Escrever teste de propriedade para detecção de ausentes
    - **Property 10: Detecção de tipos de documento ausentes**
    - Gerar grupos com subconjuntos variados dos 4 tipos usando fast-check
    - Verificar que tipos faltantes são corretamente identificados
    - **Validates: Requirements 5.6**

  - [ ] 8.6 Implementar componente de geração de PDF no frontend
    - Criar componente `PdfGenerator` com botão de geração por grupo
    - Exibir modal de documentos faltantes com opções (gerar parcial / cancelar)
    - Exibir progresso de geração e link de download ao concluir
    - Tratar erro de geração com opção de retry
    - _Requirements: 5.1, 5.5, 5.6, 5.7_

- [ ] 9. Implementar serviço de armazenamento e dashboard
  - [ ] 9.1 Implementar `StorageService` com AWS S3
    - Criar módulo de integração com S3 (upload, download, signed URLs)
    - Configurar lifecycle policy para retenção de 5 anos
    - Implementar retry automático com backoff exponencial (até 3 tentativas)
    - Armazenar arquivo original e dados extraídos de forma persistente
    - Garantir armazenamento em até 30 segundos após digitalização
    - _Requirements: 7.1, 7.2, 7.4, 7.5_

  - [ ] 9.2 Escrever teste de propriedade para lógica de retry
    - **Property 13: Lógica de retry de armazenamento**
    - Gerar sequências de sucesso/falha arbitrárias usando fast-check
    - Verificar que permite até 3 tentativas e bloqueia após 3 falhas consecutivas
    - **Validates: Requirements 7.4, 7.5**

  - [ ] 9.3 Implementar dashboard de status no backend
    - Criar endpoint `GET /api/operations/:id/dashboard` que retorna status por grupo
    - Calcular progresso: "X de 4 documentos digitalizados" por grupo
    - Classificar status: COMPLETO (4/4), PARCIAL (1-3/4), PENDENTE (0/4)
    - Listar tipos com estado "digitalizado" ou "pendente" por grupo
    - _Requirements: 6.1, 6.2, 6.3_

  - [ ] 9.4 Escrever teste de propriedade para cálculo de status do dashboard
    - **Property 11: Cálculo de status do dashboard**
    - Gerar grupos com quantidades variadas de documentos (0-4) usando fast-check
    - Verificar classificação correta de PENDENTE/PARCIAL/COMPLETO
    - **Validates: Requirements 6.1, 6.2, 6.3**

  - [ ] 9.5 Escrever teste de propriedade para ordenação do histórico
    - **Property 12: Ordenação do histórico de documentos**
    - Gerar listas de documentos com datas variadas usando fast-check
    - Verificar que retorno está em ordem decrescente de data
    - **Validates: Requirements 7.2**

  - [ ] 9.6 Implementar componente de dashboard no frontend
    - Criar componente `OperationDashboard` com painel de grupos
    - Exibir progresso "X de 4" por grupo com indicador visual de status
    - Exibir lista de tipos com estado (digitalizado/pendente) ao acessar grupo
    - Tratar erro de carregamento com opção de retry
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [ ] 10. Implementar histórico e visualização de documentos
  - [ ] 10.1 Implementar endpoint de histórico de documentos
    - Criar endpoint `GET /api/documents` com paginação e ordenação por data (mais recente primeiro)
    - Retornar: nome do arquivo, data de digitalização, tipo de documento
    - Manter histórico por 5 anos
    - _Requirements: 7.2, 7.3_

  - [ ] 10.2 Implementar visualização de documento individual
    - Criar endpoint `GET /api/documents/:id` que retorna arquivo original e dados extraídos
    - Gerar signed URL do S3 para visualização do arquivo
    - _Requirements: 7.3_

  - [ ] 10.3 Implementar componente de histórico no frontend
    - Criar componente `DocumentHistory` com lista paginada
    - Exibir nome, data e tipo de cada documento
    - Permitir visualização do arquivo original e dados extraídos
    - _Requirements: 7.2, 7.3_

- [ ] 11. Integração e wiring final
  - [ ] 11.1 Conectar todos os módulos no fluxo principal
    - Configurar rotas Express com todos os endpoints
    - Configurar middleware de autenticação JWT
    - Configurar middleware de tratamento de erros global
    - Conectar filas Bull/Redis para OCR e geração de PDF
    - _Requirements: 1.1, 2.1, 3.1, 5.1, 7.1_

  - [ ] 11.2 Implementar navegação e fluxo no frontend
    - Configurar React Router com rotas para: upload, revisão OCR, grupos, dashboard, histórico
    - Implementar layout principal com navegação
    - Conectar componentes ao fluxo: upload → classificação → OCR → agrupamento → PDF
    - _Requirements: 1.1, 6.1_

  - [ ] 11.3 Escrever testes de integração
    - Testar fluxo completo: upload → classificação → OCR → agrupamento → PDF
    - Testar persistência no banco de dados
    - Testar upload e recuperação do S3
    - _Requirements: 1.1, 3.1, 5.1, 7.1_

- [ ] 12. Checkpoint final - Verificar integração completa
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marcadas com `*` são opcionais e podem ser puladas para um MVP mais rápido
- Cada task referencia requisitos específicos para rastreabilidade
- Checkpoints garantem validação incremental
- Testes de propriedade validam propriedades universais de corretude definidas no design
- Testes unitários validam exemplos específicos e casos de borda
- O processamento OCR e geração de PDF são assíncronos via Bull/Redis para não bloquear a API
- A retenção de 5 anos é configurada via lifecycle policy no S3

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["2.1", "3.1"] },
    { "id": 3, "tasks": ["2.2", "2.3", "3.2", "3.3", "3.4"] },
    { "id": 4, "tasks": ["2.4", "5.1", "6.1"] },
    { "id": 5, "tasks": ["5.2", "5.3", "5.4", "6.2", "6.3", "6.4", "6.5"] },
    { "id": 6, "tasks": ["8.1", "8.2", "9.1", "9.3"] },
    { "id": 7, "tasks": ["8.3", "8.4", "8.5", "8.6", "9.2", "9.4", "9.5", "9.6"] },
    { "id": 8, "tasks": ["10.1", "10.2", "10.3"] },
    { "id": 9, "tasks": ["11.1", "11.2"] },
    { "id": 10, "tasks": ["11.3"] }
  ]
}
```
