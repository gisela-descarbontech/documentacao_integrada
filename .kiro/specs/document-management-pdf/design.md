# Documento de Design — Gestão de Documentos com PDF Consolidado

## Overview

Este documento descreve o design técnico do módulo de Gestão de Documentos com geração de PDF consolidado para a equipe de logística de biodiesel da Raizen. O sistema é uma aplicação web que permite digitalizar documentos em papel (via câmera ou upload), classificá-los por tipo, extrair dados automaticamente via OCR, agrupá-los por produto e gerar um PDF consolidado com capa.

### Decisões Técnicas Principais

| Decisão | Escolha | Justificativa |
|---------|---------|---------------|
| Framework Frontend | React + TypeScript | Tipagem estática, ecossistema maduro, componentização |
| Framework Backend | Node.js + Express | Mesmo ecossistema JS, boa performance para I/O |
| Banco de Dados | PostgreSQL | Relacional, suporte a JSON, confiável para dados estruturados |
| Armazenamento de Arquivos | AWS S3 (ou compatível) | Escalável, durável (11 noves), lifecycle policies para retenção de 5 anos |
| Motor OCR | Tesseract.js (servidor) | Open-source, suporte a português, processamento no backend |
| Geração de PDF | pdf-lib | Biblioteca madura para criação/manipulação de PDFs em Node.js |
| Autenticação | JWT + refresh tokens | Stateless, escalável |

### Fluxo Principal

```mermaid
flowchart TD
    A[Usuário captura/upload documento] --> B[Validação de formato e tamanho]
    B --> C[Classificação do tipo de documento]
    C --> D[Processamento OCR]
    D --> E[Revisão e confirmação dos dados extraídos]
    E --> F[Armazenamento persistente]
    F --> G[Agrupamento por Produto]
    G --> H[Geração de PDF Consolidado]
```

## Architecture

### Visão de Alto Nível

```mermaid
graph TB
    subgraph Frontend["Frontend (React SPA)"]
        UI[Interface do Usuário]
        Camera[Módulo Câmera]
        Upload[Módulo Upload]
        Preview[Pré-visualização]
    end

    subgraph Backend["Backend (Node.js + Express)"]
        API[API REST]
        OCR[Serviço OCR]
        PDFGen[Gerador PDF]
        Auth[Autenticação]
    end

    subgraph Storage["Armazenamento"]
        DB[(PostgreSQL)]
        S3[Object Storage - S3]
    end

    UI --> API
    Camera --> API
    Upload --> API
    API --> OCR
    API --> PDFGen
    API --> DB
    API --> S3
    OCR --> DB
    PDFGen --> S3
```

### Camadas da Aplicação

1. **Camada de Apresentação (Frontend)**: React SPA responsável pela interface, captura de câmera, upload, pré-visualização e interações do usuário.
2. **Camada de API (Backend)**: Express REST API que orquestra validações, processamento OCR, geração de PDF e persistência.
3. **Camada de Serviços**: Módulos especializados (OCR, PDF, Storage) com interfaces bem definidas.
4. **Camada de Dados**: PostgreSQL para metadados e dados extraídos; S3 para arquivos binários.

### Padrão de Comunicação

- Frontend ↔ Backend: REST API com JSON
- Upload de arquivos: multipart/form-data
- Processamento OCR: assíncrono via fila (Bull/Redis) para não bloquear a API
- Geração de PDF: assíncrono com notificação via polling ou WebSocket

## Components and Interfaces

### 1. Módulo de Upload (DocumentUploadService)

```typescript
interface UploadResult {
  documentId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storageKey: string;
  previewUrl: string;
  uploadedAt: Date;
}

interface DocumentUploadService {
  /**
   * Valida e faz upload de um arquivo de documento.
   * Formatos aceitos: PDF, JPEG, PNG. Tamanho máximo: 20MB.
   */
  uploadDocument(file: File, operationId: string): Promise<UploadResult>;

  /**
   * Valida formato e tamanho do arquivo antes do upload.
   */
  validateFile(file: File): ValidationResult;

  /**
   * Gera URL de pré-visualização para o documento.
   */
  getPreviewUrl(documentId: string): Promise<string>;
}

interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

interface ValidationError {
  code: 'INVALID_FORMAT' | 'FILE_TOO_LARGE' | 'FILE_EMPTY';
  message: string;
  details?: Record<string, unknown>;
}
```

### 2. Módulo de Classificação (DocumentClassificationService)

```typescript
type DocumentType = 'RELATORIO_SAT' | 'BOLETIM_CONFORMIDADE' | 'NFE' | 'CERTIFICADO_QUALIDADE_BIODIESEL';

interface ClassificationResult {
  documentId: string;
  documentType: DocumentType;
  classifiedAt: Date;
  classifiedBy: string;
}

interface DocumentClassificationService {
  /**
   * Associa um tipo de documento a um documento digitalizado.
   */
  classifyDocument(documentId: string, type: DocumentType): Promise<ClassificationResult>;

  /**
   * Retorna os tipos de documento disponíveis para classificação.
   */
  getAvailableTypes(): DocumentType[];
}
```

### 3. Motor OCR (OcrService)

```typescript
interface OcrExtractionResult {
  documentId: string;
  documentType: DocumentType;
  fields: ExtractedField[];
  overallConfidence: number;
  processedAt: Date;
  processingTimeMs: number;
}

interface ExtractedField {
  name: string;
  value: string | null;
  confidence: number;
  boundingBox?: BoundingBox;
  status: 'EXTRACTED' | 'LOW_CONFIDENCE' | 'NOT_FOUND';
}

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface OcrService {
  /**
   * Processa um documento e extrai campos baseado no tipo.
   * Retorna campos com nível de confiança individual.
   */
  extractData(documentId: string, documentType: DocumentType): Promise<OcrExtractionResult>;

  /**
   * Retorna os campos esperados para cada tipo de documento.
   */
  getExpectedFields(documentType: DocumentType): FieldDefinition[];
}

interface FieldDefinition {
  name: string;
  label: string;
  required: boolean;
  type: 'string' | 'number' | 'date';
}
```

### 4. Gerador de PDF (PdfGeneratorService)

```typescript
interface PdfGenerationRequest {
  productGroup: string;
  operationId: string;
  documentIds: string[];
}

interface PdfGenerationResult {
  pdfId: string;
  storageKey: string;
  downloadUrl: string;
  pageCount: number;
  fileSizeBytes: number;
  generatedAt: Date;
  expiresAt: Date;
  documentsIncluded: DocumentSummary[];
  documentsMissing: DocumentType[];
}

interface DocumentSummary {
  documentId: string;
  documentType: DocumentType;
  fileName: string;
}

interface CoverPageData {
  productName: string;
  operationId: string;
  generatedAt: Date;
  documents: DocumentSummary[];
}

interface PdfGeneratorService {
  /**
   * Gera PDF consolidado com capa para um grupo de produto.
   * Ordem: Capa → SAT → Boletim → NF-e → Certificado.
   * Timeout: 60 segundos.
   */
  generateConsolidatedPdf(request: PdfGenerationRequest): Promise<PdfGenerationResult>;

  /**
   * Gera a página de capa do PDF.
   */
  generateCoverPage(data: CoverPageData): Promise<Buffer>;

  /**
   * Verifica quais tipos de documento estão ausentes no grupo.
   */
  checkMissingDocuments(productGroup: string): Promise<DocumentType[]>;
}
```

### 5. Serviço de Agrupamento (DocumentGroupingService)

```typescript
interface ProductGroup {
  productName: string;
  documents: GroupedDocument[];
  completionStatus: 'COMPLETO' | 'PARCIAL' | 'PENDENTE';
  digitizedCount: number;
  totalRequired: number;
}

interface GroupedDocument {
  documentId: string;
  documentType: DocumentType;
  fileName: string;
  status: 'DIGITALIZADO' | 'PENDENTE';
  digitalizedAt?: Date;
}

interface DocumentGroupingService {
  /**
   * Retorna todos os grupos de produto com seus documentos.
   * Ordenados alfabeticamente pelo nome do produto.
   */
  getProductGroups(operationId: string): Promise<ProductGroup[]>;

  /**
   * Filtra documentos por um ou mais produtos.
   */
  filterByProducts(productNames: string[]): Promise<ProductGroup[]>;

  /**
   * Retorna o status de completude de um grupo.
   */
  getGroupStatus(productName: string): Promise<ProductGroup>;
}
```

### 6. Serviço de Armazenamento (StorageService)

```typescript
interface StorageResult {
  storageKey: string;
  url: string;
  storedAt: Date;
}

interface StorageService {
  /**
   * Armazena arquivo no object storage com metadados.
   * Retenção mínima: 5 anos.
   */
  storeFile(file: Buffer, metadata: FileMetadata): Promise<StorageResult>;

  /**
   * Recupera arquivo do storage.
   */
  getFile(storageKey: string): Promise<Buffer>;

  /**
   * Gera URL temporária para download.
   */
  getSignedUrl(storageKey: string, expiresInSeconds: number): Promise<string>;

  /**
   * Remove arquivo (apenas para cleanup de falhas).
   */
  deleteFile(storageKey: string): Promise<void>;
}

interface FileMetadata {
  fileName: string;
  mimeType: string;
  documentId: string;
  operationId: string;
  retentionYears: number;
}
```

## Data Models

### Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    OPERATION ||--o{ DOCUMENT : contains
    DOCUMENT ||--o| OCR_EXTRACTION : has
    DOCUMENT }o--|| PRODUCT_GROUP : belongs_to
    PRODUCT_GROUP ||--o{ CONSOLIDATED_PDF : generates
    CONSOLIDATED_PDF ||--o{ PDF_DOCUMENT : includes

    OPERATION {
        uuid id PK
        varchar code
        timestamp created_at
        timestamp updated_at
        varchar status
    }

    DOCUMENT {
        uuid id PK
        uuid operation_id FK
        varchar file_name
        varchar mime_type
        integer file_size_bytes
        varchar storage_key
        varchar document_type
        varchar product_name
        varchar status
        timestamp digitalized_at
        timestamp created_at
        timestamp updated_at
    }

    OCR_EXTRACTION {
        uuid id PK
        uuid document_id FK
        jsonb extracted_fields
        float overall_confidence
        integer processing_time_ms
        varchar status
        timestamp processed_at
        timestamp confirmed_at
        varchar confirmed_by
    }

    PRODUCT_GROUP {
        uuid id PK
        uuid operation_id FK
        varchar product_name
        varchar completion_status
        integer digitized_count
        integer total_required
        timestamp created_at
        timestamp updated_at
    }

    CONSOLIDATED_PDF {
        uuid id PK
        uuid product_group_id FK
        varchar storage_key
        integer page_count
        integer file_size_bytes
        timestamp generated_at
        timestamp expires_at
        varchar status
    }

    PDF_DOCUMENT {
        uuid id PK
        uuid consolidated_pdf_id FK
        uuid document_id FK
        integer page_order
        varchar document_type
    }
```

### Tabelas Principais

#### `operations`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID (PK) | Identificador único da operação |
| code | VARCHAR(50) | Código identificador da operação |
| created_at | TIMESTAMP | Data de criação |
| updated_at | TIMESTAMP | Data de última atualização |
| status | VARCHAR(20) | Status: ACTIVE, COMPLETED, ARCHIVED |

#### `documents`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID (PK) | Identificador único do documento |
| operation_id | UUID (FK) | Referência à operação |
| file_name | VARCHAR(255) | Nome original do arquivo |
| mime_type | VARCHAR(50) | Tipo MIME (application/pdf, image/jpeg, image/png) |
| file_size_bytes | INTEGER | Tamanho do arquivo em bytes |
| storage_key | VARCHAR(500) | Chave no object storage |
| document_type | VARCHAR(50) | Tipo: RELATORIO_SAT, BOLETIM_CONFORMIDADE, NFE, CERTIFICADO_QUALIDADE_BIODIESEL |
| product_name | VARCHAR(100) | Nome do produto associado |
| status | VARCHAR(20) | Status: UPLOADED, PROCESSING, EXTRACTED, CONFIRMED |
| digitalized_at | TIMESTAMP | Data da digitalização |
| created_at | TIMESTAMP | Data de criação do registro |
| updated_at | TIMESTAMP | Data de última atualização |

#### `ocr_extractions`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID (PK) | Identificador único da extração |
| document_id | UUID (FK) | Referência ao documento |
| extracted_fields | JSONB | Campos extraídos com valores e confiança |
| overall_confidence | FLOAT | Confiança geral da extração (0-1) |
| processing_time_ms | INTEGER | Tempo de processamento em ms |
| status | VARCHAR(20) | Status: PROCESSING, COMPLETED, FAILED, CONFIRMED |
| processed_at | TIMESTAMP | Data do processamento |
| confirmed_at | TIMESTAMP | Data da confirmação pelo usuário |
| confirmed_by | VARCHAR(100) | Identificador do usuário que confirmou |

#### `consolidated_pdfs`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID (PK) | Identificador único do PDF |
| product_group_id | UUID (FK) | Referência ao grupo de produto |
| storage_key | VARCHAR(500) | Chave no object storage |
| page_count | INTEGER | Número total de páginas |
| file_size_bytes | INTEGER | Tamanho do arquivo em bytes |
| generated_at | TIMESTAMP | Data de geração |
| expires_at | TIMESTAMP | Data de expiração do download |
| status | VARCHAR(20) | Status: GENERATING, COMPLETED, FAILED, EXPIRED |

### Estrutura do campo `extracted_fields` (JSONB)

```json
{
  "fields": [
    {
      "name": "numero_relatorio",
      "value": "SAT-2024-001",
      "confidence": 0.97,
      "status": "EXTRACTED"
    },
    {
      "name": "data",
      "value": "2024-03-15",
      "confidence": 0.85,
      "status": "LOW_CONFIDENCE"
    },
    {
      "name": "volume_manifestado",
      "value": null,
      "confidence": 0,
      "status": "NOT_FOUND"
    }
  ]
}
```


## Correctness Properties

*Uma propriedade é uma característica ou comportamento que deve ser verdadeiro em todas as execuções válidas de um sistema — essencialmente, uma declaração formal sobre o que o sistema deve fazer. Propriedades servem como ponte entre especificações legíveis por humanos e garantias de corretude verificáveis por máquina.*

### Property 1: Validação de arquivo (formato, tamanho e quantidade)

*Para qualquer* conjunto de arquivos submetidos a uma operação, o sistema SHALL aceitar apenas arquivos com formato PDF, JPEG ou PNG, com tamanho máximo de 20MB cada, e no máximo 10 arquivos por operação. Arquivos que violem qualquer uma dessas restrições devem ser rejeitados com a mensagem de erro apropriada.

**Validates: Requirements 1.1, 1.3, 1.4, 1.5**

### Property 2: Classificação obrigatória para submissão

*Para qualquer* documento submetido sem um tipo de documento selecionado (dentre RELATORIO_SAT, BOLETIM_CONFORMIDADE, NFE, CERTIFICADO_QUALIDADE_BIODIESEL), o sistema SHALL rejeitar a submissão e retornar erro indicando que a classificação é obrigatória.

**Validates: Requirements 2.2**

### Property 3: Persistência da classificação

*Para qualquer* documento e qualquer sequência de alterações de tipo antes da confirmação, o tipo final selecionado no momento da confirmação SHALL ser o tipo persistido e associado ao documento. Alterações anteriores não devem afetar o resultado final.

**Validates: Requirements 2.3, 2.4**

### Property 4: Classificação de status dos campos OCR

*Para qualquer* resultado de extração OCR, campos com confiança abaixo de 90% SHALL ser sinalizados como "LOW_CONFIDENCE", campos não encontrados SHALL ser marcados como "NOT_FOUND" e sinalizados como pendentes de preenchimento manual, e campos editados manualmente antes da confirmação SHALL ter seus valores atualizados persistidos.

**Validates: Requirements 3.5, 3.6, 3.7**

### Property 5: Agrupamento de documentos por produto

*Para qualquer* conjunto de documentos com campos de produto atribuídos, cada documento SHALL aparecer em exatamente um grupo de produto correspondente ao seu campo de produto. Nenhum documento deve aparecer em mais de um grupo.

**Validates: Requirements 4.1, 4.3**

### Property 6: Ordenação dos grupos de produto

*Para qualquer* conjunto de grupos de produto, os grupos SHALL ser retornados em ordem alfabética pelo nome do produto, com o grupo "Sem Produto" (contendo documentos sem produto atribuído) sempre posicionado ao final da lista.

**Validates: Requirements 4.2, 4.4**

### Property 7: Filtro por produto

*Para qualquer* conjunto de documentos e qualquer seleção de filtro por um ou mais produtos, o resultado SHALL conter apenas e todos os documentos cujo campo de produto corresponda a um dos produtos selecionados no filtro.

**Validates: Requirements 4.5**

### Property 8: Estrutura e ordenação do PDF consolidado

*Para qualquer* grupo de produto com documentos, o PDF consolidado gerado SHALL conter a capa como primeira página, seguida dos documentos na ordem: Relatório SAT, Boletim de Conformidade, NF-e, Certificado de Qualidade Biodiesel. Todos os documentos do grupo devem estar incluídos no PDF.

**Validates: Requirements 5.1, 5.2, 5.4**

### Property 9: Completude do conteúdo da capa

*Para qualquer* capa de PDF gerada, ela SHALL conter: nome do produto, lista de documentos incluídos com seus tipos, data e hora de geração no formato dd/MM/yyyy HH:mm, e código identificador da operação. Nenhum desses campos pode estar ausente.

**Validates: Requirements 5.3**

### Property 10: Detecção de tipos de documento ausentes

*Para qualquer* grupo de produto, o sistema SHALL identificar corretamente quais dos 4 tipos de documento obrigatórios (Relatório SAT, Boletim de Conformidade, NF-e, Certificado de Qualidade Biodiesel) estão ausentes, retornando a lista exata de tipos faltantes.

**Validates: Requirements 5.6**

### Property 11: Cálculo de status do dashboard

*Para qualquer* grupo de produto com N documentos digitalizados de um total de 4 tipos obrigatórios: se N = 0, o status SHALL ser "PENDENTE"; se 0 < N < 4, o status SHALL ser "PARCIAL"; se N = 4, o status SHALL ser "COMPLETO". O progresso SHALL ser formatado como "N de 4 documentos digitalizados".

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 12: Ordenação do histórico de documentos

*Para qualquer* consulta ao histórico de documentos, a lista retornada SHALL estar ordenada por data de digitalização em ordem decrescente (mais recente primeiro).

**Validates: Requirements 7.2**

### Property 13: Lógica de retry de armazenamento

*Para qualquer* sequência de tentativas de armazenamento, o sistema SHALL permitir até 3 tentativas consecutivas com falha. Após a 3ª falha consecutiva, o sistema SHALL bloquear novas tentativas e orientar o usuário a tentar mais tarde.

**Validates: Requirements 7.4, 7.5**

## Error Handling

### Estratégia Geral

O sistema adota uma abordagem de "fail gracefully" — erros são capturados, logados e comunicados ao usuário de forma clara, sem expor detalhes técnicos internos.

### Categorias de Erro

| Categoria | Exemplos | Comportamento |
|-----------|----------|---------------|
| Validação | Formato inválido, tamanho excedido, tipo não selecionado | Mensagem imediata ao usuário, operação bloqueada |
| Processamento | Falha OCR, timeout de geração PDF | Mensagem de erro + opção de retry |
| Infraestrutura | Falha de storage, banco indisponível | Mensagem genérica + retry automático (até 3x) |
| Permissão | Câmera negada, sessão expirada | Mensagem informativa + alternativa |

### Fluxo de Tratamento de Erros

```mermaid
flowchart TD
    A[Erro detectado] --> B{Tipo de erro?}
    B -->|Validação| C[Retorna erro 400 com mensagem específica]
    B -->|Processamento| D[Loga erro + retorna 500 com mensagem amigável]
    B -->|Infraestrutura| E{Tentativas < 3?}
    E -->|Sim| F[Retry automático com backoff exponencial]
    E -->|Não| G[Retorna erro + registra para análise]
    B -->|Permissão| H[Retorna erro 403 + alternativa]
    F -->|Sucesso| I[Continua fluxo normal]
    F -->|Falha| E
```

### Erros Específicos por Módulo

#### Upload
- `INVALID_FORMAT`: Formato não suportado → Mensagem: "Formato não suportado. Formatos aceitos: PDF, JPEG, PNG"
- `FILE_TOO_LARGE`: Arquivo > 20MB → Mensagem: "Arquivo excede o limite de 20MB"
- `MAX_FILES_EXCEEDED`: > 10 arquivos → Mensagem: "Limite de 10 arquivos por operação atingido"
- `CAMERA_UNAVAILABLE`: Câmera indisponível → Mensagem: "Câmera indisponível. Use a opção de upload de arquivo"

#### OCR
- `OCR_PARTIAL_FAILURE`: Alguns campos não extraídos → Campos marcados como pendentes
- `OCR_TOTAL_FAILURE`: Nenhum campo extraído → Todos os campos marcados como pendentes + mensagem
- `OCR_TIMEOUT`: Processamento excedeu tempo → Mensagem + opção de retry

#### Geração de PDF
- `PDF_GENERATION_FAILED`: Erro técnico na geração → Mensagem + opção de retry
- `PDF_GENERATION_TIMEOUT`: Excedeu 60 segundos → Mensagem + opção de retry
- `MISSING_DOCUMENTS`: Documentos ausentes → Lista de faltantes + opção de gerar parcial

#### Armazenamento
- `STORAGE_FAILURE`: Falha no armazenamento → Retry automático (até 3x) → Mensagem após esgotar tentativas
- `STORAGE_RETRIEVAL_FAILURE`: Falha na recuperação → Mensagem + opção de retry

### Logging e Monitoramento

- Todos os erros são logados com: timestamp, tipo de erro, contexto (operação, documento, usuário), stack trace
- Erros de infraestrutura geram alertas automáticos
- Métricas de taxa de erro por módulo são monitoradas

## Testing Strategy

### Abordagem Dual

O sistema utiliza uma combinação de testes unitários (exemplos específicos) e testes baseados em propriedades (verificação universal) para cobertura abrangente.

### Testes Baseados em Propriedades (Property-Based Tests)

**Biblioteca**: [fast-check](https://github.com/dubzzz/fast-check) (TypeScript/JavaScript)

**Configuração**:
- Mínimo de 100 iterações por teste de propriedade
- Cada teste referencia a propriedade do documento de design
- Formato de tag: **Feature: document-management-pdf, Property {número}: {texto da propriedade}**

**Propriedades a implementar**:

| # | Propriedade | Módulo |
|---|-------------|--------|
| 1 | Validação de arquivo | Upload |
| 2 | Classificação obrigatória | Classificação |
| 3 | Persistência da classificação | Classificação |
| 4 | Status dos campos OCR | OCR |
| 5 | Agrupamento por produto | Agrupamento |
| 6 | Ordenação dos grupos | Agrupamento |
| 7 | Filtro por produto | Agrupamento |
| 8 | Estrutura do PDF | Gerador PDF |
| 9 | Conteúdo da capa | Gerador PDF |
| 10 | Detecção de ausentes | Gerador PDF |
| 11 | Status do dashboard | Dashboard |
| 12 | Ordenação do histórico | Armazenamento |
| 13 | Lógica de retry | Armazenamento |

### Testes Unitários (Example-Based)

**Framework**: Jest ou Vitest

**Cobertura**:
- Cenários específicos de erro (câmera indisponível, falha de rede)
- Casos de borda (arquivo vazio, 0 bytes, exatamente 20MB)
- Integração entre componentes (upload → classificação → OCR)
- Formatação de dados (datas, strings, números)

### Testes de Integração

**Foco**:
- Extração OCR com documentos reais de amostra (1-2 por tipo)
- Geração de PDF end-to-end
- Persistência no banco de dados
- Upload e recuperação do object storage
- Fluxo completo: upload → OCR → agrupamento → PDF

### Testes E2E

**Framework**: Playwright ou Cypress

**Cenários**:
- Fluxo completo de digitalização de documento
- Captura via câmera (mock de MediaDevices API)
- Geração e download de PDF consolidado
- Dashboard de progresso

### Estrutura de Diretórios de Teste

```
tests/
├── unit/
│   ├── validation/
│   ├── classification/
│   ├── grouping/
│   ├── pdf-generator/
│   └── dashboard/
├── property/
│   ├── validation.property.test.ts
│   ├── classification.property.test.ts
│   ├── grouping.property.test.ts
│   ├── pdf-generator.property.test.ts
│   ├── dashboard.property.test.ts
│   └── storage.property.test.ts
├── integration/
│   ├── ocr.integration.test.ts
│   ├── storage.integration.test.ts
│   └── pdf-generation.integration.test.ts
└── e2e/
    ├── upload-flow.e2e.test.ts
    ├── pdf-generation.e2e.test.ts
    └── dashboard.e2e.test.ts
```
