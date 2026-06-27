import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth';
import recognizeRoutes from './routes/recognize';
import youtubeRoutes from './routes/youtube';
import historyRoutes from './routes/history';
import { errorHandler } from './middleware/errorHandler';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/recognize', recognizeRoutes);
app.use('/api/youtube', youtubeRoutes);
app.use('/api/history', historyRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`AutoPlaylist backend running on port ${PORT}`);
});

export default app;
