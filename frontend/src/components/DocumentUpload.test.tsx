import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DocumentUpload } from './DocumentUpload';

describe('DocumentUpload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    global.URL.createObjectURL = vi.fn(() => 'blob:http://localhost/fake-url');
    global.URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createFile(name: string, size: number, type: string): File {
    const buffer = new ArrayBuffer(size);
    return new File([buffer], name, { type });
  }

  it('renders the upload area with drag-and-drop zone', () => {
    render(<DocumentUpload />);
    expect(screen.getByText(/Arraste um arquivo aqui/)).toBeInTheDocument();
    expect(screen.getByText(/Formatos aceitos: PDF, JPEG, PNG/)).toBeInTheDocument();
  });

  it('renders the camera capture button', () => {
    render(<DocumentUpload />);
    expect(screen.getByLabelText('Capturar documento com câmera')).toBeInTheDocument();
  });

  it('shows error for invalid file format', async () => {
    render(<DocumentUpload />);

    const file = createFile('document.txt', 1024, 'text/plain');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(
      screen.getByText('Formato não suportado. Formatos aceitos: PDF, JPEG, PNG')
    ).toBeInTheDocument();
  });

  it('shows error for file exceeding 20MB', () => {
    render(<DocumentUpload />);

    const file = createFile('large.pdf', 21 * 1024 * 1024, 'application/pdf');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(screen.getByText('Arquivo excede o limite de 20MB')).toBeInTheDocument();
  });

  it('accepts valid PDF file and shows preview', () => {
    render(<DocumentUpload />);

    const file = createFile('document.pdf', 1024, 'application/pdf');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(screen.queryByText(/Formato não suportado/)).not.toBeInTheDocument();
    expect(screen.getByTitle('Pré-visualização do PDF')).toBeInTheDocument();
  });

  it('accepts valid JPEG file and shows preview', () => {
    render(<DocumentUpload />);

    const file = createFile('photo.jpeg', 2048, 'image/jpeg');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(screen.getByAlt('Pré-visualização do documento')).toBeInTheDocument();
  });

  it('accepts valid PNG file and shows preview', () => {
    render(<DocumentUpload />);

    const file = createFile('scan.png', 4096, 'image/png');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(screen.getByAlt('Pré-visualização do documento')).toBeInTheDocument();
  });

  it('handles file selection via input', () => {
    render(<DocumentUpload />);

    const file = createFile('document.pdf', 1024, 'application/pdf');
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;

    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByTitle('Pré-visualização do PDF')).toBeInTheDocument();
  });

  it('highlights drop zone on drag over', () => {
    render(<DocumentUpload />);

    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.dragOver(dropZone);
    expect(dropZone.className).toContain('drop-zone--active');

    fireEvent.dragLeave(dropZone);
    expect(dropZone.className).not.toContain('drop-zone--active');
  });

  it('shows camera unavailable error when getUserMedia fails', async () => {
    const mockGetUserMedia = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: mockGetUserMedia },
      writable: true,
      configurable: true,
    });

    render(<DocumentUpload />);

    const cameraButton = screen.getByLabelText('Capturar documento com câmera');
    fireEvent.click(cameraButton);

    await waitFor(() => {
      expect(
        screen.getByText('Câmera indisponível. Use a opção de upload de arquivo')
      ).toBeInTheDocument();
    });
  });

  it('opens camera when getUserMedia succeeds', async () => {
    const mockStream = {
      getTracks: () => [{ stop: vi.fn() }],
    };
    const mockGetUserMedia = vi.fn().mockResolvedValue(mockStream);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: mockGetUserMedia },
      writable: true,
      configurable: true,
    });

    // Mock HTMLVideoElement.play
    HTMLVideoElement.prototype.play = vi.fn().mockResolvedValue(undefined);

    render(<DocumentUpload />);

    const cameraButton = screen.getByLabelText('Capturar documento com câmera');
    fireEvent.click(cameraButton);

    await waitFor(() => {
      expect(mockGetUserMedia).toHaveBeenCalledWith({
        video: { width: { min: 1920 }, height: { min: 1080 } },
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Tirar foto')).toBeInTheDocument();
      expect(screen.getByLabelText('Cancelar captura')).toBeInTheDocument();
    });
  });

  it('calls upload API with multipart form data', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ documentId: '123' }),
    });
    global.fetch = mockFetch;

    render(<DocumentUpload />);

    const file = createFile('document.pdf', 1024, 'application/pdf');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    const uploadButton = screen.getByLabelText('Enviar documento');
    fireEvent.click(uploadButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/documents/upload', {
        method: 'POST',
        body: expect.any(FormData),
      });
    });
  });

  it('shows upload error when API call fails', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ message: 'Erro no servidor' }),
    });
    global.fetch = mockFetch;

    render(<DocumentUpload />);

    const file = createFile('document.pdf', 1024, 'application/pdf');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    const uploadButton = screen.getByLabelText('Enviar documento');
    fireEvent.click(uploadButton);

    await waitFor(() => {
      expect(screen.getByText('Erro no servidor')).toBeInTheDocument();
    });
  });

  it('allows removing selected file', () => {
    render(<DocumentUpload />);

    const file = createFile('document.pdf', 1024, 'application/pdf');
    const dropZone = screen.getByRole('button', {
      name: /Área de upload/,
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] },
    });

    expect(screen.getByTitle('Pré-visualização do PDF')).toBeInTheDocument();

    const removeButton = screen.getByLabelText('Remover documento selecionado');
    fireEvent.click(removeButton);

    expect(screen.queryByTitle('Pré-visualização do PDF')).not.toBeInTheDocument();
    expect(screen.getByText(/Arraste um arquivo aqui/)).toBeInTheDocument();
  });
});
