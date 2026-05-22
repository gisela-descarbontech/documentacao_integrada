import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import { createDocumentsRouter } from './routes/documents';

const app = express();
const PORT = process.env.PORT || 3001;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/documentacao_integrada',
});

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/documents', createDocumentsRouter(pool));

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});

export { app, pool };
