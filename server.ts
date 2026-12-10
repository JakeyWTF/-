import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_UNITS = ['шт', 'л', 'мл', 'кг', 'г', 'бут', 'уп'] as const;

interface ScannedRow {
  name: string;
  unit: string;
  zone?: string;
}

function normalizeUnit(rawUnit: string | undefined): string {
  if (!rawUnit) return 'шт';
  const cleaned = rawUnit.trim().toLowerCase().replace(/\.$/, '');
  if ((ALLOWED_UNITS as readonly string[]).includes(cleaned)) return cleaned;
  if (['шт', 'штук', 'штука', 'штуки', 'pcs', 'pc', 'ед'].includes(cleaned)) return 'шт';
  if (['л', 'литр', 'литра', 'литров', 'l', 'ltr'].includes(cleaned)) return 'л';
  if (['мл', 'миллилитр', 'миллилитров', 'ml'].includes(cleaned)) return 'мл';
  if (['кг', 'килограмм', 'килограмма', 'килограммов', 'kg'].includes(cleaned)) return 'кг';
  if (['г', 'гр', 'грамм', 'грамма', 'граммов', 'g', 'gr'].includes(cleaned)) return 'г';
  if (['бут', 'бутылка', 'бутылок', 'бутылки', 'бт', 'btl'].includes(cleaned)) return 'бут';
  if (['уп', 'упак', 'упаковка', 'упаковок', 'пач', 'пачка', 'кор', 'коробка', 'pack'].includes(cleaned)) return 'уп';
  return 'шт';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonArray(rawText: string): ScannedRow[] {
  const trimmed = rawText.trim();
  // Remove optional markdown code fences
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
      return parsed.items;
    }
  } catch {
    // Fallback: locate outermost JSON array brackets
    const startIdx = candidate.indexOf('[');
    const endIdx = candidate.lastIndexOf(']');
    if (startIdx !== -1 && endIdx > startIdx) {
      const sliced = candidate.slice(startIdx, endIdx + 1);
      const parsed = JSON.parse(sliced);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  }
  throw new Error('Не удалось разобрать JSON-ответ от модели');
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  imageBase64: string,
  mimeType: string,
  knownZones: string[]
): Promise<ScannedRow[]> {
  const zonesHint =
    knownZones.length > 0
      ? `Известные зоны хранения: ${knownZones.join(', ')}. Если в бланке явно указана зона/склад/холодильник для позиции или раздела, укажи её в поле zone.`
      : 'Если в бланке указано место хранения (склад, бар, холодильник), укажи его в поле zone.';

  const prompt = [
    'Распознай список товарных позиций с этого фото или скана бланка ревизии/инвентаризации/накладной.',
    'Извлеки только товарные позиции (название, единица измерения, опционально место хранения).',
    'Игнорируй заголовки таблиц, шапку документа, итоги, подписи, даты и пустые строки.',
    'Допустимые значения для unit: шт, л, мл, кг, г, бут, уп. Если единица измерения не ясна, поставь "шт".',
    zonesHint,
    'Верни строго JSON-массив объектов формата { "name": string, "unit": string, "zone"?: string }.',
  ].join('\n');

  const modelsToTry = ['gemini-2.5-flash', 'gemini-4-hydrogen'];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction:
              'Ты точный OCR-парсер ресторанных и барных бланков ревизии. Возвращай исключительно валидный JSON-массив позиций.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: 'Наименование товара или ингредиента',
                  },
                  unit: {
                    type: Type.STRING,
                    description: 'Единица измерения: шт, л, мл, кг, г, бут или уп',
                  },
                  zone: {
                    type: Type.STRING,
                    description: 'Место хранения или цех, если указано на бланке',
                  },
                },
                required: ['name', 'unit'],
              },
            },
          },
        });

        const text = response.text;
        if (!text) {
          throw new Error('Пустой ответ от Gemini API');
        }
        const rows = extractJsonArray(text);
        return rows
          .filter((r) => r && typeof r.name === 'string' && r.name.trim().length > 0)
          .map((r) => ({
            name: r.name.trim(),
            unit: normalizeUnit(r.unit),
            zone: typeof r.zone === 'string' && r.zone.trim() ? r.zone.trim() : undefined,
          }));
      } catch (err) {
        lastError = err;
        const message = err instanceof Error ? err.message : String(err);
        // Do not retry auth/invalid key errors on same model; break to surface clearly
        if (
          message.includes('API_KEY_INVALID') ||
          message.includes('PERMISSION_DENIED') ||
          message.includes('403')
        ) {
          throw err;
        }
        // If 404 / model not found, skip retry and try fallback model
        if (message.includes('404') || message.includes('NOT_FOUND')) {
          break;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Ошибка распознавания изображения');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/ai/scan', async (req, res) => {
    try {
      const { imageBase64, mimeType, knownZones } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Изображение не передано.' });
        return;
      }

      const safeMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'API-ключ Gemini не настроен на сервере. Проверьте GEMINI_API_KEY в разделе Settings > Secrets.',
        });
        return;
      }

      const zonesList = Array.isArray(knownZones)
        ? knownZones.filter((z): z is string => typeof z === 'string')
        : [];

      const items = await callGeminiWithRetry(ai, imageBase64, safeMime, zonesList);
      res.json({ items });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Неизвестная ошибка сервера';
      console.error('[/api/ai/scan error]:', message);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Недействительный или отсутствующий ключ Gemini API. Проверьте Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Превышен лимит запросов к Gemini API. Повторите попытку через несколько секунд.',
        });
        return;
      }
      res.status(500).json({
        error: `Не удалось распознать бланк: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
