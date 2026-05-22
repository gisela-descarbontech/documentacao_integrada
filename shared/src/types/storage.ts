export interface StorageResult {
  storageKey: string;
  url: string;
  storedAt: Date;
}

export interface FileMetadata {
  fileName: string;
  mimeType: string;
  documentId: string;
  operationId: string;
  retentionYears: number;
}
