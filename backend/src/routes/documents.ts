import { Router, Request, Response } from 'express';
import multer from 'multer';
import { DocumentUploadService, FileInput } from '../services/DocumentUploadService';
import { DocumentClassificationService } from '../services/DocumentClassificationService';
import { PostgresDocumentRepository } from '../repositories/DocumentRepository';
import { Pool } from 'pg';
import { ValidationError } from '../../../shared/src/types/document';

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

export function createDocumentsRouter(pool: Pool): Router {
  const router = Router();
  const uploadService = new DocumentUploadService(pool);
  const documentRepository = new PostgresDocumentRepository(pool);
  const classificationService = new DocumentClassificationService(documentRepository);

  router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const operationId = req.body.operationId;

      if (!operationId) {
        res.status(400).json({
          success: false,
          errors: [{ code: 'MISSING_OPERATION_ID', message: 'operationId é obrigatório' }],
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          errors: [{ code: 'INVALID_FORMAT', message: 'Nenhum arquivo enviado' }],
        });
        return;
      }

      const fileInput: FileInput = {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        buffer: req.file.buffer,
      };

      // Validate file format and size
      const validationResult = uploadService.validateFile(fileInput);
      if (!validationResult.valid) {
        res.status(400).json({
          success: false,
          errors: validationResult.errors,
        });
        return;
      }

      // Check file limit per operation
      const limitResult = await uploadService.checkFileLimit(operationId);
      if (!limitResult.valid) {
        res.status(400).json({
          success: false,
          errors: limitResult.errors,
        });
        return;
      }

      // Upload document
      const result = await uploadService.uploadDocument(fileInput, operationId);

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      // Handle multer file size error
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        const validationError: ValidationError = {
          code: 'FILE_TOO_LARGE',
          message: 'Arquivo excede o limite de 20MB',
          details: { maxSize: MAX_FILE_SIZE_BYTES },
        };
        res.status(400).json({
          success: false,
          errors: [validationError],
        });
        return;
      }

      console.error('Upload error:', error);
      res.status(500).json({
        success: false,
        errors: [{ code: 'INTERNAL_ERROR', message: 'Erro interno do servidor' }],
      });
    }
  });

  /**
   * GET /api/documents/classification/types
   * Returns the list of available document types.
   */
  router.get('/classification/types', (_req: Request, res: Response) => {
    res.status(200).json({ types: classificationService.getAvailableTypes() });
  });

  /**
   * POST /api/documents/:id/classify
   * Classifies a document with a given documentType.
   */
  router.post('/:id/classify', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { documentType } = req.body;

      const result = await classificationService.classifyDocument(id, documentType);

      if (!result.success) {
        res.status(result.code).json({ error: result.error });
        return;
      }

      res.status(200).json(result.result);
    } catch (error) {
      console.error('Classification error:', error);
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  });

  /**
   * POST /api/documents/:id/classify/confirm
   * Confirms the classification, locking it from further changes.
   */
  router.post('/:id/classify/confirm', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const result = await classificationService.confirmClassification(id);

      if (!result.success) {
        res.status(result.code).json({ error: result.error });
        return;
      }

      res.status(200).json(result.result);
    } catch (error) {
      console.error('Classification confirm error:', error);
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  });

  return router;
}
