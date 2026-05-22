import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DocumentClassification } from '../../src/components/DocumentClassification';

describe('DocumentClassification', () => {
  const mockDocumentId = 'doc-123';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all 4 document type options', () => {
    render(<DocumentClassification documentId={mockDocumentId} />);

    expect(screen.getByLabelText('Relatório SAT')).toBeInTheDocument();
    expect(screen.getByLabelText('Boletim de Conformidade')).toBeInTheDocument();
    expect(screen.getByLabelText('NF-e')).toBeInTheDocument();
    expect(screen.getByLabelText('Certificado de Qualidade Biodiesel')).toBeInTheDocument();
  });

  it('renders a confirm button', () => {
    render(<DocumentClassification documentId={mockDocumentId} />);

    expect(screen.getByRole('button', { name: /confirmar classificação/i })).toBeInTheDocument();
  });

  it('shows error message when confirming without selecting a type', async () => {
    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    expect(
      await screen.findByText('Selecione um tipo de documento antes de confirmar.')
    ).toBeInTheDocument();
  });

  it('allows selecting a document type', () => {
    render(<DocumentClassification documentId={mockDocumentId} />);

    const radio = screen.getByLabelText('NF-e');
    fireEvent.click(radio);

    expect(radio).toBeChecked();
  });

  it('allows changing selection before confirmation', () => {
    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    expect(screen.getByLabelText('NF-e')).toBeChecked();

    fireEvent.click(screen.getByLabelText('Relatório SAT'));
    expect(screen.getByLabelText('Relatório SAT')).toBeChecked();
    expect(screen.getByLabelText('NF-e')).not.toBeChecked();
  });

  it('clears error when a type is selected after failed attempt', async () => {
    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));
    expect(
      await screen.findByText('Selecione um tipo de documento antes de confirmar.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Boletim de Conformidade'));
    expect(
      screen.queryByText('Selecione um tipo de documento antes de confirmar.')
    ).not.toBeInTheDocument();
  });

  it('calls classify and confirm APIs on successful confirmation', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          documentId: mockDocumentId,
          documentType: 'NFE',
          classifiedAt: new Date().toISOString(),
          classifiedBy: 'system',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          documentId: mockDocumentId,
          documentType: 'NFE',
          classifiedAt: new Date().toISOString(),
          classifiedBy: 'system',
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    expect(fetchMock).toHaveBeenNthCalledWith(1, `/api/documents/${mockDocumentId}/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentType: 'NFE' }),
    });

    expect(fetchMock).toHaveBeenNthCalledWith(2, `/api/documents/${mockDocumentId}/classify/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('shows visual confirmation after successful classification', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        documentId: mockDocumentId,
        documentType: 'RELATORIO_SAT',
        classifiedAt: new Date().toISOString(),
        classifiedBy: 'system',
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('Relatório SAT'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    expect(screen.getByText(/classificado como/i)).toBeInTheDocument();
    expect(screen.getByText('Relatório SAT')).toBeInTheDocument();
    expect(screen.getByText('✓')).toBeInTheDocument();
  });

  it('disables selection after confirmation', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        documentId: mockDocumentId,
        documentType: 'NFE',
        classifiedAt: new Date().toISOString(),
        classifiedBy: 'system',
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    // Fieldset should be disabled
    const fieldset = screen.getByRole('group', { name: /selecione o tipo de documento/i });
    expect(fieldset).toBeDisabled();
  });

  it('hides confirm button after confirmation', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        documentId: mockDocumentId,
        documentType: 'NFE',
        classifiedAt: new Date().toISOString(),
        classifiedBy: 'system',
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /confirmar classificação/i })).not.toBeInTheDocument();
    });
  });

  it('shows error from classify API failure', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Documento não encontrado.' }),
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    expect(await screen.findByText('Documento não encontrado.')).toBeInTheDocument();
  });

  it('shows error from confirm API failure', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          documentId: mockDocumentId,
          documentType: 'NFE',
          classifiedAt: new Date().toISOString(),
          classifiedBy: 'system',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Documento já está confirmado.' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    expect(await screen.findByText('Documento já está confirmado.')).toBeInTheDocument();
  });

  it('shows connection error on network failure', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('Network error'));

    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    expect(await screen.findByText('Erro de conexão. Tente novamente.')).toBeInTheDocument();
  });

  it('disables button while loading', async () => {
    let resolveClassify: (value: unknown) => void;
    const classifyPromise = new Promise((resolve) => {
      resolveClassify = resolve;
    });

    const fetchMock = vi.fn().mockReturnValueOnce(classifyPromise);
    vi.stubGlobal('fetch', fetchMock);

    render(<DocumentClassification documentId={mockDocumentId} />);

    fireEvent.click(screen.getByLabelText('NF-e'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar classificação/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirmando/i })).toBeDisabled();
    });

    // Resolve to clean up
    resolveClassify!({
      ok: true,
      json: async () => ({ documentId: mockDocumentId, documentType: 'NFE' }),
    });
  });
});
