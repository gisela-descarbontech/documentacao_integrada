import { useState, useRef, useCallback, DragEvent, ChangeEvent } from 'react';

const ACCEPTED_FORMATS = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: { width: { min: 1920 }, height: { min: 1080 } },
};

interface UploadError {
  code: 'INVALID_FORMAT' | 'FILE_TOO_LARGE' | 'CAMERA_UNAVAILABLE' | 'UPLOAD_FAILED';
  message: string;
}

interface UploadState {
  file: File | null;
  previewUrl: string | null;
  isUploading: boolean;
  isDragging: boolean;
  isCameraActive: boolean;
  error: UploadError | null;
}

export function DocumentUpload() {
  const [state, setState] = useState<UploadState>({
    file: null,
    previewUrl: null,
    isUploading: false,
    isDragging: false,
    isCameraActive: false,
    error: null,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const validateFile = useCallback((file: File): UploadError | null => {
    if (!ACCEPTED_FORMATS.includes(file.type)) {
      return {
        code: 'INVALID_FORMAT',
        message: 'Formato não suportado. Formatos aceitos: PDF, JPEG, PNG',
      };
    }
    if (file.size > MAX_FILE_SIZE) {
      return {
        code: 'FILE_TOO_LARGE',
        message: 'Arquivo excede o limite de 20MB',
      };
    }
    return null;
  }, []);

  const generatePreview = useCallback((file: File): string => {
    return URL.createObjectURL(file);
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      const error = validateFile(file);
      if (error) {
        setState((prev) => ({ ...prev, error, file: null, previewUrl: null }));
        return;
      }

      const previewUrl = generatePreview(file);
      setState((prev) => ({
        ...prev,
        file,
        previewUrl,
        error: null,
      }));
    },
    [validateFile, generatePreview]
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setState((prev) => ({ ...prev, isDragging: true }));
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setState((prev) => ({ ...prev, isDragging: false }));
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setState((prev) => ({ ...prev, isDragging: false }));

      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) {
        handleFile(droppedFile);
      }
    },
    [handleFile]
  );

  const handleFileSelect = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const selectedFile = e.target.files?.[0];
      if (selectedFile) {
        handleFile(selectedFile);
      }
    },
    [handleFile]
  );

  const handleSelectClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState((prev) => ({ ...prev, isCameraActive: true, error: null }));
    } catch {
      setState((prev) => ({
        ...prev,
        isCameraActive: false,
        error: {
          code: 'CAMERA_UNAVAILABLE',
          message: 'Câmera indisponível. Use a opção de upload de arquivo',
        },
      }));
    }
  }, []);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `captura-${Date.now()}.jpeg`, {
            type: 'image/jpeg',
          });
          const previewUrl = URL.createObjectURL(blob);
          setState((prev) => ({
            ...prev,
            file,
            previewUrl,
            isCameraActive: false,
            error: null,
          }));
          stopCamera();
        }
      },
      'image/jpeg',
      0.95
    );
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setState((prev) => ({ ...prev, isCameraActive: false }));
  }, []);

  const uploadDocument = useCallback(async () => {
    if (!state.file) return;

    setState((prev) => ({ ...prev, isUploading: true, error: null }));

    try {
      const formData = new FormData();
      formData.append('file', state.file);

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Falha no upload');
      }

      // Upload successful - keep preview visible
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: {
          code: 'UPLOAD_FAILED',
          message: err instanceof Error ? err.message : 'Falha no upload do documento',
        },
      }));
    } finally {
      setState((prev) => ({ ...prev, isUploading: false }));
    }
  }, [state.file]);

  return (
    <div className="document-upload">
      <h2>Upload de Documento</h2>

      {state.error && (
        <div className="error-message" role="alert" aria-live="polite">
          {state.error.message}
        </div>
      )}

      {!state.isCameraActive && !state.previewUrl && (
        <div
          className={`drop-zone ${state.isDragging ? 'drop-zone--active' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          role="button"
          tabIndex={0}
          aria-label="Área de upload. Arraste um arquivo ou clique para selecionar"
          onClick={handleSelectClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              handleSelectClick();
            }
          }}
        >
          <p>Arraste um arquivo aqui ou clique para selecionar</p>
          <p className="drop-zone__formats">Formatos aceitos: PDF, JPEG, PNG (máx. 20MB)</p>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpeg,.jpg,.png"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
        aria-hidden="true"
      />

      {!state.isCameraActive && !state.previewUrl && (
        <button
          type="button"
          className="camera-button"
          onClick={startCamera}
          aria-label="Capturar documento com câmera"
        >
          Capturar com Câmera
        </button>
      )}

      {state.isCameraActive && (
        <div className="camera-view">
          <video ref={videoRef} autoPlay playsInline aria-label="Visualização da câmera" />
          <div className="camera-controls">
            <button type="button" onClick={capturePhoto} aria-label="Tirar foto">
              Capturar
            </button>
            <button type="button" onClick={stopCamera} aria-label="Cancelar captura">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {state.previewUrl && (
        <div className="preview" aria-label="Pré-visualização do documento">
          {state.file?.type === 'application/pdf' ? (
            <iframe src={state.previewUrl} title="Pré-visualização do PDF" />
          ) : (
            <img src={state.previewUrl} alt="Pré-visualização do documento" />
          )}
          <div className="preview-actions">
            <button
              type="button"
              onClick={uploadDocument}
              disabled={state.isUploading}
              aria-label="Enviar documento"
            >
              {state.isUploading ? 'Enviando...' : 'Enviar Documento'}
            </button>
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, file: null, previewUrl: null, error: null }))
              }
              disabled={state.isUploading}
              aria-label="Remover documento selecionado"
            >
              Remover
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
