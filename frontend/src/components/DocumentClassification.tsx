import { useState } from 'react';
import type { DocumentType } from '../../../shared/src/types/document';

export interface DocumentClassificationProps {
  documentId: string;
}

interface DocumentTypeOption {
  value: DocumentType;
  label: string;
}

const DOCUMENT_TYPE_OPTIONS: DocumentTypeOption[] = [
  { value: 'RELATORIO_SAT', label: 'Relatório SAT' },
  { value: 'BOLETIM_CONFORMIDADE', label: 'Boletim de Conformidade' },
  { value: 'NFE', label: 'NF-e' },
  { value: 'CERTIFICADO_QUALIDADE_BIODIESEL', label: 'Certificado de Qualidade Biodiesel' },
];

type ClassificationState = 'selecting' | 'confirmed';

export function DocumentClassification({ documentId }: DocumentClassificationProps) {
  const [selectedType, setSelectedType] = useState<DocumentType | null>(null);
  const [state, setState] = useState<ClassificationState>('selecting');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleTypeChange = (type: DocumentType) => {
    if (state === 'confirmed') return;
    setSelectedType(type);
    setError(null);
  };

  const handleConfirm = async () => {
    if (!selectedType) {
      setError('Selecione um tipo de documento antes de confirmar.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Step 1: Classify the document
      const classifyResponse = await fetch(`/api/documents/${documentId}/classify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentType: selectedType }),
      });

      if (!classifyResponse.ok) {
        const data = await classifyResponse.json();
        setError(data.error || 'Erro ao classificar documento.');
        return;
      }

      // Step 2: Confirm the classification
      const confirmResponse = await fetch(`/api/documents/${documentId}/classify/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!confirmResponse.ok) {
        const data = await confirmResponse.json();
        setError(data.error || 'Erro ao confirmar classificação.');
        return;
      }

      setState('confirmed');
    } catch {
      setError('Erro de conexão. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const getOptionLabel = (type: DocumentType): string => {
    return DOCUMENT_TYPE_OPTIONS.find((opt) => opt.value === type)?.label ?? type;
  };

  return (
    <div className="document-classification" role="group" aria-labelledby="classification-heading">
      <h3 id="classification-heading">Classificação do Documento</h3>

      {state === 'confirmed' && selectedType && (
        <div className="classification-confirmed" role="status" aria-live="polite">
          <span className="checkmark" aria-hidden="true">✓</span>
          <span>Classificado como: <strong>{getOptionLabel(selectedType)}</strong></span>
        </div>
      )}

      <fieldset disabled={state === 'confirmed' || isLoading}>
        <legend>Selecione o tipo de documento:</legend>
        <ul className="classification-options" role="radiogroup">
          {DOCUMENT_TYPE_OPTIONS.map((option) => (
            <li key={option.value} className="classification-option">
              <label
                className={[
                  'classification-label',
                  selectedType === option.value ? 'selected' : '',
                  state === 'confirmed' && selectedType === option.value ? 'confirmed' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <input
                  type="radio"
                  name="documentType"
                  value={option.value}
                  checked={selectedType === option.value}
                  onChange={() => handleTypeChange(option.value)}
                  aria-checked={selectedType === option.value}
                />
                {option.label}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {error && (
        <p className="classification-error" role="alert" aria-live="assertive">
          {error}
        </p>
      )}

      {state !== 'confirmed' && (
        <button
          className="classification-confirm-btn"
          onClick={handleConfirm}
          disabled={isLoading}
          aria-busy={isLoading}
        >
          {isLoading ? 'Confirmando...' : 'Confirmar Classificação'}
        </button>
      )}
    </div>
  );
}
