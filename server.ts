import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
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

function handleAiError(res: Response, err: unknown, fallbackMessage: string): void {
  const msg = err instanceof Error ? err.message : String(err);
  const statusMatch = msg.match(/\b(400|401|403|404|429|500|503)\b/);
  const code = statusMatch ? Number(statusMatch[1]) : 502;

  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || code === 403) {
    res.status(403).json({
      code: 'AI_KEY_ERROR',
      error: 'The configured Gemini API key could not be verified. Please verify the key in Settings > Secrets.',
    });
    return;
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || code === 429) {
    res.status(429).json({
      code: 'AI_QUOTA_EXCEEDED',
      error: 'AI service rate limit reached. Please wait a moment and try again.',
    });
    return;
  }

  res.status(code >= 400 && code < 600 ? code : 502).json({
    code: 'AI_UPSTREAM_ERROR',
    error: `${fallbackMessage} (${msg.slice(0, 180)})`,
  });
}

function safeJsonParse<T>(raw: string | undefined, validator: (val: unknown) => val is T): T | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw.trim());
    return validator(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function asNonEmptyString(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function asStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  const cleaned = val
    .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

interface PublicFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId: string;
}

function getPublicFirebaseConfig(): {
  config: PublicFirebaseConfig;
  missingFields: string[];
  configured: boolean;
} {
  let fileConfig: Partial<PublicFirebaseConfig> = {};
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    fileConfig = JSON.parse(raw) as Partial<PublicFirebaseConfig>;
  } catch {
    fileConfig = {};
  }

  const envApiKey = (process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim();
  const resolvedEnvApiKey = envApiKey && envApiKey !== 'MY_FIREBASE_API_KEY' ? envApiKey : '';
  const apiKey = resolvedEnvApiKey || (fileConfig.apiKey || '').trim();

  const config: PublicFirebaseConfig = {
    projectId: (fileConfig.projectId || '').trim(),
    appId: (fileConfig.appId || '').trim(),
    apiKey,
    authDomain: (fileConfig.authDomain || '').trim(),
    firestoreDatabaseId: (fileConfig.firestoreDatabaseId || '').trim() || '(default)',
    storageBucket: (fileConfig.storageBucket || '').trim(),
    messagingSenderId: (fileConfig.messagingSenderId || '').trim(),
    measurementId: (fileConfig.measurementId || '').trim(),
  };

  const missingFields = [
    !config.projectId ? 'projectId' : '',
    !config.appId ? 'appId' : '',
    !config.apiKey ? 'apiKey' : '',
    !config.authDomain ? 'authDomain' : '',
  ].filter(Boolean);

  return {
    config,
    missingFields,
    configured: missingFields.length === 0,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const ai = getAiClient();
    const firebaseStatus = getPublicFirebaseConfig();
    res.json({
      status: 'ok',
      aiConfigured: Boolean(ai),
      firebaseConfigured: firebaseStatus.configured,
      model: MODEL_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/firebase-config', (_req: Request, res: Response) => {
    const firebaseStatus = getPublicFirebaseConfig();
    res.setHeader('Cache-Control', 'no-store');
    res.json(firebaseStatus);
  });

  // 1. Smart Symptom & Disease Risk Checker
  app.post('/api/ai/symptoms', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_UNAVAILABLE',
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to enable AI symptom explanations.',
      });
      return;
    }

    const { age, gender, symptoms, duration, severity, details } = req.body ?? {};
    const parsedAge = Number(age);
    if (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      res.status(400).json({ error: 'Please enter a valid age between 0 and 120.' });
      return;
    }
    if (!Array.isArray(symptoms) || symptoms.length === 0) {
      res.status(400).json({ error: 'Please select or enter at least one symptom.' });
      return;
    }
    if (typeof duration !== 'string' || !duration.trim()) {
      res.status(400).json({ error: 'Please specify symptom duration.' });
      return;
    }
    if (typeof severity !== 'string' || !['Mild', 'Moderate', 'Severe'].includes(severity)) {
      res.status(400).json({ error: 'Please choose a valid severity level.' });
      return;
    }

    const cleanSymptoms = symptoms.map((s) => String(s).trim()).filter(Boolean).slice(0, 15);
    const cleanDetails = typeof details === 'string' ? details.trim().slice(0, 1200) : '';
    const cleanGender = typeof gender === 'string' && gender.trim() ? gender.trim().slice(0, 40) : 'Not specified';

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Patient context (educational guidance only, never diagnose):
Age: ${parsedAge}
Gender: ${cleanGender}
Symptoms: ${cleanSymptoms.join(', ')}
Duration: ${duration.trim()}
Reported Severity: ${severity}
Additional Details: ${cleanDetails || 'None provided'}`,
        config: {
          systemInstruction: `You are a cautious, evidence-grounded healthcare education assistant.
Strict rules:
- NEVER claim to diagnose any disease or condition. Frame everything as general educational possibilities to discuss with a clinician.
- Assign urgencyLevel accurately as "Low", "Moderate", or "High". If severe chest pain, breathing difficulty, stroke signs, severe bleeding, suicidal distress, or severe sudden symptoms appear, set urgencyLevel to "High".
- Keep explanations clear, calm, jargon-free, and concise.
- Never prescribe medications or instruct stopping prescribed treatments.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              urgencyLevel: { type: Type.STRING, enum: ['Low', 'Moderate', 'High'] },
              summary: { type: Type.STRING },
              possibleExplanations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    overview: { type: Type.STRING },
                    likelihoodContext: { type: Type.STRING },
                  },
                },
              },
              influencingFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
              selfCareGuidance: { type: Type.ARRAY, items: { type: Type.STRING } },
              whenToSeekCare: { type: Type.ARRAY, items: { type: Type.STRING } },
              emergencyWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
              disclaimer: { type: Type.STRING },
            },
          },
        },
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(
        response.text,
        (v): v is Record<string, unknown> => typeof v === 'object' && v !== null,
      );

      if (!rawParsed) {
        res.status(502).json({ error: 'Received an unexpected format from the AI service. Please try again.' });
        return;
      }

      const validUrgencies = new Set(['Low', 'Moderate', 'High']);
      const rawUrgency = typeof rawParsed.urgencyLevel === 'string' ? rawParsed.urgencyLevel.trim() : '';
      const hasRedFlagSymptom = cleanSymptoms.some((s) =>
        /chest|breath|faint|stroke|bleed|unconscious|seizure/i.test(s),
      );
      const urgencyLevel = validUrgencies.has(rawUrgency)
        ? (rawUrgency as 'Low' | 'Moderate' | 'High')
        : severity === 'Severe' || hasRedFlagSymptom
          ? 'High'
          : severity === 'Moderate'
            ? 'Moderate'
            : 'Low';

      const possibleExplanations = Array.isArray(rawParsed.possibleExplanations)
        ? rawParsed.possibleExplanations
            .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
            .map((item) => ({
              title: asNonEmptyString(item.title, 'General Symptom Consideration'),
              overview: asNonEmptyString(
                item.overview,
                'Discuss how your symptoms started and changed with a qualified clinician.',
              ),
              likelihoodContext: asNonEmptyString(item.likelihoodContext, 'Educational context'),
            }))
        : [];

      res.json({
        urgencyLevel,
        summary: asNonEmptyString(
          rawParsed.summary,
          `Educational summary for ${cleanSymptoms.join(', ')} (${severity.toLowerCase()} severity, ${duration.trim()}). Consult a clinician for personalized evaluation.`,
        ),
        possibleExplanations:
          possibleExplanations.length > 0
            ? possibleExplanations
            : [
                {
                  title: 'Clinical Evaluation Recommended',
                  overview:
                    'Symptoms can arise from multiple overlapping causes. A healthcare professional can evaluate your full history safely.',
                  likelihoodContext: 'General guidance',
                },
              ],
        influencingFactors: asStringArray(rawParsed.influencingFactors, [
          `Duration: ${duration.trim()}`,
          `Reported severity: ${severity}`,
        ]),
        selfCareGuidance: asStringArray(rawParsed.selfCareGuidance, [
          'Rest, stay hydrated, and track any changes in temperature or symptom intensity.',
        ]),
        whenToSeekCare: asStringArray(rawParsed.whenToSeekCare, [
          'Contact a licensed healthcare provider if symptoms worsen, persist beyond a few days, or interfere with daily function.',
        ]),
        emergencyWarnings: asStringArray(rawParsed.emergencyWarnings, [
          'Chest pain, difficulty breathing, sudden confusion, severe persistent vomiting, or fainting.',
        ]),
        disclaimer: asNonEmptyString(
          rawParsed.disclaimer,
          'Educational guidance only — this does not replace evaluation by a licensed clinician.',
        ),
      });
    } catch (err) {
      handleAiError(res, err, 'Unable to complete symptom guidance');
    }
  });

  // 2. Mental Wellness Guidance
  app.post('/api/ai/wellness', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_UNAVAILABLE',
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to generate personalized wellness reflections.',
      });
      return;
    }

    const { mood, stress, sleepQuality, anxietyFrequency, emotionalWellbeing, energyLevel, computedScore, notes } = req.body ?? {};
    const score = Number(computedScore);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      res.status(400).json({ error: 'Invalid wellness score payload.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Mental wellness check-in responses (non-diagnostic):
Computed Self-Check Score: ${score}/100
Mood rating: ${String(mood)}
Stress level: ${String(stress)}
Sleep quality: ${String(sleepQuality)}
Anxiety frequency: ${String(anxietyFrequency)}
Emotional well-being: ${String(emotionalWellbeing)}
Energy level: ${String(energyLevel)}
User reflection: ${typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 1000) : 'None'}`,
        config: {
          systemInstruction: `You are a supportive, non-clinical mental wellness guide.
Strict rules:
- NEVER present scores or feedback as a psychiatric or medical diagnosis.
- Provide practical, calming, evidence-informed relaxation exercises, sleep hygiene, and stress-management habits.
- Gently encourage reaching out to a licensed counselor, physician, or trusted support network when stress/anxiety is elevated or persistent.
- Tone: warm, grounded, respectful, concise.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              moodAndStressInsight: { type: Type.STRING },
              relaxationTechniques: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    steps: { type: Type.STRING },
                  },
                },
              },
              habitSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              professionalSupportNote: { type: Type.STRING },
            },
          },
        },
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(
        response.text,
        (v): v is Record<string, unknown> => typeof v === 'object' && v !== null,
      );

      if (!rawParsed) {
        res.status(502).json({ error: 'Received an unexpected format from the AI service. Please try again.' });
        return;
      }

      const techniques = Array.isArray(rawParsed.relaxationTechniques)
        ? rawParsed.relaxationTechniques
            .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
            .map((item) => ({
              title: asNonEmptyString(item.title, 'Paced Breathing'),
              duration: asNonEmptyString(item.duration, '3–5 min'),
              steps: asNonEmptyString(
                item.steps,
                'Inhale gently for 4 seconds, pause briefly, and exhale slowly for 6 seconds.',
              ),
            }))
        : [];

      res.json({
        summary: asNonEmptyString(
          rawParsed.summary,
          `Your self-check index is ${score}/100 based on your mood, stress, sleep, anxiety, well-being, and energy ratings.`,
        ),
        moodAndStressInsight: asNonEmptyString(
          rawParsed.moodAndStressInsight,
          'Notice which daily stressors or sleep disruptions affected your energy most so you can pace your schedule gently.',
        ),
        relaxationTechniques:
          techniques.length > 0
            ? techniques
            : [
                {
                  title: '4-6 Paced Breathing',
                  duration: '4 min',
                  steps: 'Sit comfortably, inhale through your nose for 4 seconds, and exhale slowly for 6 seconds.',
                },
              ],
        habitSuggestions: asStringArray(rawParsed.habitSuggestions, [
          'Keep a consistent wind-down routine 30 minutes before sleep.',
          'Take short daylight breaks away from screens during busy work blocks.',
        ]),
        professionalSupportNote: asNonEmptyString(
          rawParsed.professionalSupportNote,
          'If low mood, stress, or worry persists for more than two weeks, consider speaking with a licensed counselor or healthcare provider.',
        ),
      });
    } catch (err) {
      handleAiError(res, err, 'Unable to generate wellness guidance');
    }
  });

  // 3. Health Fake News & Myth Detector
  app.post('/api/ai/fact-check', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_UNAVAILABLE',
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to analyze health claims.',
      });
      return;
    }

    const { claim } = req.body ?? {};
    if (typeof claim !== 'string' || claim.trim().length < 10) {
      res.status(400).json({ error: 'Please enter at least 10 characters describing the health claim to check.' });
      return;
    }

    const cleanClaim = claim.trim().slice(0, 2500);

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Analyze this health claim carefully:\n"${cleanClaim}"`,
        config: {
          systemInstruction: `You are an objective health literacy and evidence evaluation assistant.
Strict rules:
- Identify the core health claim accurately.
- Classify verdict strictly as one of: "Supported", "Misleading", "False", or "Uncertain".
- Explain the reasoning in clear, plain language suitable for everyday readers.
- Distinguish established scientific consensus from unverified claims, anecdotes, or missing context.
- CRITICAL INTEGRITY RULE: NEVER invent, fabricate, or guess URLs, journal DOIs, study titles, author names, or publication dates. If live web verification or verified external citations are not attached, explicitly state that limitation in verificationNotice and name only well-established medical bodies (e.g., WHO, CDC, ICMR, NIH) conceptually without fabricating links or paper citations.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedClaim: { type: Type.STRING },
              verdict: { type: Type.STRING, enum: ['Supported', 'Misleading', 'False', 'Uncertain'] },
              confidenceNote: { type: Type.STRING },
              plainLanguageReasoning: { type: Type.STRING },
              supportedPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              unsupportedOrMissing: { type: Type.ARRAY, items: { type: Type.STRING } },
              verificationNotice: { type: Type.STRING },
              guidance: { type: Type.STRING },
            },
          },
        },
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(
        response.text,
        (v): v is Record<string, unknown> => typeof v === 'object' && v !== null,
      );

      if (!rawParsed) {
        res.status(502).json({ error: 'Received an unexpected format from the AI service. Please try again.' });
        return;
      }

      const validVerdicts = new Set(['Supported', 'Misleading', 'False', 'Uncertain']);
      const rawVerdict = typeof rawParsed.verdict === 'string' ? rawParsed.verdict.trim() : '';
      const verdict = validVerdicts.has(rawVerdict)
        ? (rawVerdict as 'Supported' | 'Misleading' | 'False' | 'Uncertain')
        : 'Uncertain';

      res.json({
        extractedClaim: asNonEmptyString(rawParsed.extractedClaim, cleanClaim),
        verdict,
        confidenceNote: asNonEmptyString(rawParsed.confidenceNote, 'General scientific consensus review'),
        plainLanguageReasoning: asNonEmptyString(
          rawParsed.plainLanguageReasoning,
          'Verify health claims against established public health agencies such as WHO, CDC, or ICMR, and consult your clinician before changing treatments.',
        ),
        supportedPoints: asStringArray(rawParsed.supportedPoints, []),
        unsupportedOrMissing: asStringArray(rawParsed.unsupportedOrMissing, [
          'Live external study links are not attached in this assessment.',
        ]),
        verificationNotice: asNonEmptyString(
          rawParsed.verificationNotice,
          'This summary relies on general medical consensus without live web search or verified external citations.',
        ),
        guidance: asNonEmptyString(
          rawParsed.guidance,
          'Discuss any preventive or treatment claim with a qualified healthcare professional before acting on it.',
        ),
      });
    } catch (err) {
      handleAiError(res, err, 'Unable to analyze health claim');
    }
  });

  // 4. Nearby Hospitals & Emergency Facilities (OpenStreetMap Overpass API - real data only)
  app.get('/api/nearby-hospitals', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    const radiusMeters = 8000;
    const overpassQuery = `[out:json][timeout:12];(node["amenity"~"hospital|clinic|doctors"](around:${radiusMeters},${lat},${lng});way["amenity"~"hospital|clinic"](around:${radiusMeters},${lat},${lng}););out center 18;`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 11000);
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'DigitalHealthApp/1.0',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.status(502).json({
          error: 'Live facility directory is temporarily unreachable. Please use the direct Emergency Call button or Maps link below.',
          facilities: [],
        });
        return;
      }

      const data = (await response.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };

      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const calcDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
        const R = 6371;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };

      const facilities = (data.elements ?? [])
        .map((el) => {
          const elLat = el.lat ?? el.center?.lat;
          const elLon = el.lon ?? el.center?.lon;
          const tags = el.tags ?? {};
          const name = tags.name || tags['name:en'];
          if (typeof elLat !== 'number' || typeof elLon !== 'number' || !name) return null;
          const addressParts = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
          return {
            id: String(el.id),
            name,
            type: tags.amenity === 'hospital' ? 'Hospital' : tags.amenity === 'clinic' ? 'Clinic' : 'Medical Center',
            emergencyUnit: tags.emergency === 'yes',
            phone: tags.phone || tags['contact:phone'] || null,
            address: addressParts.length > 0 ? addressParts.join(', ') : null,
            lat: elLat,
            lng: elLon,
            distanceKm: Number(calcDistanceKm(lat, lng, elLat, elLon).toFixed(2)),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 12);

      res.json({ facilities });
    } catch {
      res.status(502).json({
        error: 'Unable to query nearby facilities right now. Call your local emergency dispatch or open Google Maps directly.',
        facilities: [],
      });
    }
  });

  // 5. Personal Health Pattern Detective
  app.post('/api/ai/patterns', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_UNAVAILABLE',
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to generate AI pattern observations.',
      });
      return;
    }

    const { entries } = req.body ?? {};
    if (!Array.isArray(entries) || entries.length < 3) {
      res.status(400).json({ error: 'Please log at least 3 daily health entries before running pattern analysis.' });
      return;
    }

    const compactEntries = entries.slice(0, 45);

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Analyze these user-logged daily health entries for observational correlations:\n${JSON.stringify(compactEntries)}`,
        config: {
          systemInstruction: `You are a personal health pattern analyst.
Strict rules:
- Identify observable correlations in the user's logged data (e.g., sleep duration vs headaches, hydration vs energy, stress vs sleep).
- Explicitly distinguish correlation from causation. Never claim a medical diagnosis or make unsupported clinical predictions.
- Reference only actual dates and values present in the provided entries.
- Provide practical, safe tracking suggestions the user can share with a clinician.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: { type: Type.STRING },
              patterns: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    observedPattern: { type: Type.STRING },
                    relevantEntries: { type: Type.STRING },
                    possibleInterpretation: { type: Type.STRING },
                    suggestedTrackingAction: { type: Type.STRING },
                  },
                },
              },
              correlationCaveat: { type: Type.STRING },
            },
          },
        },
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(
        response.text,
        (v): v is Record<string, unknown> => typeof v === 'object' && v !== null,
      );

      if (!rawParsed) {
        res.status(502).json({ error: 'Received an unexpected format from the AI service. Please try again.' });
        return;
      }

      const patterns = Array.isArray(rawParsed.patterns)
        ? rawParsed.patterns
            .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
            .map((item) => ({
              observedPattern: asNonEmptyString(item.observedPattern, 'Logged Metric Observation'),
              relevantEntries: asNonEmptyString(item.relevantEntries, `${compactEntries.length} logged entries`),
              possibleInterpretation: asNonEmptyString(
                item.possibleInterpretation,
                'Co-occurring lifestyle metrics may be useful context to review with a clinician.',
              ),
              suggestedTrackingAction: asNonEmptyString(
                item.suggestedTrackingAction,
                'Continue logging daily sleep, hydration, and symptoms consistently.',
              ),
            }))
        : [];

      res.json({
        overview: asNonEmptyString(
          rawParsed.overview,
          `Reviewed ${compactEntries.length} logged daily entries for descriptive trends.`,
        ),
        patterns,
        correlationCaveat: asNonEmptyString(
          rawParsed.correlationCaveat,
          'Correlation does not imply causation. Share observed trends with a qualified clinician for proper interpretation.',
        ),
      });
    } catch (err) {
      handleAiError(res, err, 'Unable to analyze health patterns');
    }
  });

  // 6. Prescription Understanding Assistant (Multimodal Image / PDF)
  app.post('/api/ai/prescription', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_UNAVAILABLE',
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to extract prescription details.',
      });
      return;
    }

    const { fileBase64, mimeType, fileName } = req.body ?? {};
    const allowedMimeTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (typeof fileBase64 !== 'string' || !fileBase64.trim() || !allowedMimeTypes.includes(String(mimeType))) {
      res.status(400).json({ error: 'Please upload a valid PNG, JPG, WEBP image or PDF document.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType),
                data: fileBase64,
              },
            },
            {
              text: `Extract ONLY clearly legible prescription details from this document (${typeof fileName === 'string' ? fileName : 'uploaded file'}).`,
            },
          ],
        },
        config: {
          systemInstruction: `You are a careful prescription transcription assistant.
CRITICAL SAFETY RULES:
- Extract ONLY what is visibly written on the document.
- NEVER guess or autocomplete blurred, illegible, cropped, or handwritten unclear medicine names, dosages, frequencies, or durations.
- If ANY field or medicine name is ambiguous, hard to read, or missing, write "Needs verification" for that field and set confidence to "needs_verification" with a clear verificationReason.
- NEVER prescribe medication or suggest starting, stopping, or changing any dose.
- If the image does not appear to be a prescription or is unreadable, return an empty medicines array and explain clearly in generalNotes.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              medicines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    dosage: { type: Type.STRING },
                    frequency: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    specialInstructions: { type: Type.STRING },
                    confidence: { type: Type.STRING, enum: ['clear', 'needs_verification'] },
                    verificationReason: { type: Type.STRING },
                  },
                },
              },
              generalNotes: { type: Type.STRING },
              safetyReminder: { type: Type.STRING },
            },
          },
        },
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(
        response.text,
        (v): v is Record<string, unknown> =>
          typeof v === 'object' && v !== null && Array.isArray((v as { medicines?: unknown }).medicines),
      );

      if (!rawParsed) {
        res.status(502).json({ error: 'Unable to parse prescription extraction response. Please retry or enter details manually.' });
        return;
      }

      const medicines = (rawParsed.medicines as unknown[])
        .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
        .map((item) => {
          const name = asNonEmptyString(item.name, 'Needs verification');
          const dosage = asNonEmptyString(item.dosage, 'Needs verification');
          const frequency = asNonEmptyString(item.frequency, 'Needs verification');
          const duration = asNonEmptyString(item.duration, 'Needs verification');
          const anyUnclear = [name, dosage, frequency, duration].some((v) =>
            /needs verification/i.test(v),
          );
          const confidence =
            item.confidence === 'clear' && !anyUnclear ? 'clear' : 'needs_verification';
          return {
            name,
            dosage,
            frequency,
            duration,
            specialInstructions:
              typeof item.specialInstructions === 'string' ? item.specialInstructions.trim() : '',
            confidence,
            verificationReason:
              confidence === 'needs_verification'
                ? asNonEmptyString(
                    item.verificationReason,
                    'One or more extracted fields require confirmation against the original prescription.',
                  )
                : '',
          };
        });

      res.json({
        medicines,
        generalNotes: asNonEmptyString(rawParsed.generalNotes, ''),
        safetyReminder: asNonEmptyString(
          rawParsed.safetyReminder,
          'Always verify every medicine name, dosage, and schedule with your prescribing clinician or pharmacist.',
        ),
      });
    } catch (err) {
      handleAiError(res, err, 'Unable to read prescription document');
    }
  });

  // 7. Doctor Visit Preparation Assistant
  app.post('/api/ai/doctor-visit', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_UNAVAILABLE',
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to organize your visit brief.',
      });
      return;
    }

    const { mainConcern, symptoms, duration, medicalHistory, medications, questions } = req.body ?? {};
    if (typeof mainConcern !== 'string' || !mainConcern.trim()) {
      res.status(400).json({ error: 'Please describe your main health concern.' });
      return;
    }
    if (typeof symptoms !== 'string' || !symptoms.trim()) {
      res.status(400).json({ error: 'Please describe your current symptoms.' });
      return;
    }
    if (typeof duration !== 'string' || !duration.trim()) {
      res.status(400).json({ error: 'Please specify how long you have experienced these symptoms.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Organize this patient-provided context into a structured doctor visit preparation brief:
Main Concern: ${mainConcern.trim().slice(0, 1000)}
Symptoms: ${symptoms.trim().slice(0, 1500)}
Duration: ${duration.trim().slice(0, 300)}
Previous Medical History: ${typeof medicalHistory === 'string' && medicalHistory.trim() ? medicalHistory.trim().slice(0, 1000) : 'None listed by patient'}
Current Medications: ${typeof medications === 'string' && medications.trim() ? medications.trim().slice(0, 1000) : 'None listed by patient'}
Patient's Questions: ${typeof questions === 'string' && questions.trim() ? questions.trim().slice(0, 1000) : 'None listed yet'}`,
        config: {
          systemInstruction: `You are a clinical communication organizer helping a patient prepare for a medical appointment.
Strict rules:
- Organize ONLY the facts provided by the patient. NEVER invent, assume, or extrapolate missing medical history, test results, or medications.
- Generate clear bullet points for timeline, details worth mentioning, helpful questions to ask the doctor, and a practical appointment checklist.
- Never claim to replace professional medical evaluation or give diagnostic conclusions.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              conciseSummary: { type: Type.STRING },
              symptomTimeline: { type: Type.ARRAY, items: { type: Type.STRING } },
              importantDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
              questionsToAsk: { type: Type.ARRAY, items: { type: Type.STRING } },
              visitChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              preparationNote: { type: Type.STRING },
            },
          },
        },
      });

      const rawParsed = safeJsonParse<Record<string, unknown>>(
        response.text,
        (v): v is Record<string, unknown> => typeof v === 'object' && v !== null,
      );

      if (!rawParsed) {
        res.status(502).json({ error: 'Received an unexpected format from the AI service. Please try again.' });
        return;
      }

      res.json({
        conciseSummary: asNonEmptyString(
          rawParsed.conciseSummary,
          `Patient reports ${mainConcern.trim()} with symptoms (${symptoms.trim()}) lasting ${duration.trim()}.`,
        ),
        symptomTimeline: asStringArray(rawParsed.symptomTimeline, [
          `Duration reported: ${duration.trim()}`,
          `Main concern: ${mainConcern.trim()}`,
        ]),
        importantDetails: asStringArray(rawParsed.importantDetails, [
          `Symptoms noted: ${symptoms.trim()}`,
          typeof medicalHistory === 'string' && medicalHistory.trim()
            ? `Medical history: ${medicalHistory.trim()}`
            : 'No previous medical history entered',
          typeof medications === 'string' && medications.trim()
            ? `Current medications/supplements: ${medications.trim()}`
            : 'No current medications entered',
        ]),
        questionsToAsk: asStringArray(
          rawParsed.questionsToAsk,
          typeof questions === 'string' && questions.trim()
            ? questions
                .split(/\n+/)
                .map((q) => q.trim())
                .filter(Boolean)
            : ['What evaluation or follow-up steps do you recommend for these symptoms?'],
        ),
        visitChecklist: asStringArray(rawParsed.visitChecklist, [
          'Bring a list of current medications and supplements',
          'Bring recent lab results or imaging if available',
          'Note symptom onset dates and triggers',
        ]),
        preparationNote: asNonEmptyString(
          rawParsed.preparationNote,
          'This brief contains only information you entered to support clear communication with your doctor.',
        ),
      });
    } catch (err) {
      handleAiError(res, err, 'Unable to generate visit summary');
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
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HealthConnect server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
