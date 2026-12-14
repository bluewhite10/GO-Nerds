import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config({ path: ['.env.local', '.env'] });
const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error('NO_KEY');
  process.exit(1);
}
const ai = new GoogleGenAI({ apiKey: key });
try {
  const pager = await ai.models.list();
  let count = 0;
  for await (const model of pager) {
    const name = (model.name || '').replace(/^models\//, '');
    if (/gemini|flash|pro/i.test(name)) {
      console.log(`${name} | ${model.displayName || ''} | in=${model.inputTokenLimit || '?'} out=${model.outputTokenLimit || '?'}`);
      count += 1;
    }
    if (count >= 60) break;
  }
  console.log(`LIST_OK count=${count}`);
} catch (err) {
  console.error('LIST_ERROR', err?.message || err);
  process.exitCode = 2;
}
