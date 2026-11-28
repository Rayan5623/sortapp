import dotenv from 'dotenv';
import Anthropic from '@anthropic-ai/sdk';
import { createApp } from './app.js';

dotenv.config();

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn('ANTHROPIC_API_KEY non impostata: /api/extract non funzionerà');
}

const app = createApp({
  client: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }),
  dailyLimit: Number(process.env.EXTRACT_DAILY_LIMIT) || 5,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
