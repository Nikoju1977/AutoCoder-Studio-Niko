/** Optional AI generation endpoint for Vercel (Node.js runtime). */
import { createHash, timingSafeEqual } from 'node:crypto';
import { verified, sameOrigin } from '../server-session.mjs';
import { webStandardsForPrompt } from './web-standards.mjs';
import { availableProviders, selectProvider, knownProvider, knownRole, providerBody, extractText, zeroCost } from './providers.mjs';

const MAX_REQUEST_BYTES = 80_000;
const MAX_PROMPT_LENGTH = 4_000;
const MAX_CONTEXT_FILES = 12;
const MAX_CONTEXT_FILE_LENGTH = 12_000;
const MAX_GENERATED_FILES = 30;
const MAX_GENERATED_FILE_LENGTH = 120_000;
const MAX_GENERATED_TOTAL = 300_000;
const MIN_TOKEN_LENGTH = 32;
const UPSTREAM_TIMEOUT_MS = 58_000;
const FILENAME = /^(?!\.)(?!.*\.\.)([a-zA-Z0-9][a-zA-Z0-9_.-]{0,63})\.(py|html|css|js|md|json)$/;

const schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    plan: { type: 'array', items: { type: 'string' } },
    notes: { type: 'string' },
    files: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: { name: { type: 'string' }, content: { type: 'string' } },
        required: ['name', 'content'],
      },
    },
  },
  required: ['plan', 'notes', 'files'],
};

const asJson = (res, status, value) => res.status(status).json(value);
const hash = value => createHash('sha256').update(String(value)).digest();

function safeToken(input, expected) {
  if (typeof input !== 'string' || typeof expected !== 'string') return false;
  return timingSafeEqual(hash(input), hash(expected));
}

function parseRequestBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body ?? null;
}

function validateRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      typeof body.prompt !== 'string' || body.prompt.trim().length < 3 ||
      body.prompt.length > MAX_PROMPT_LENGTH || !Array.isArray(body.files) ||
      body.files.length > MAX_CONTEXT_FILES) {
    return { error: 'Demande invalide.' };
  }

  const context = [];
  const contextNames = new Set();
  for (const file of body.files) {
    if (!file || typeof file !== 'object' || typeof file.name !== 'string' ||
        typeof file.content !== 'string' || !FILENAME.test(file.name) ||
        file.content.length > MAX_CONTEXT_FILE_LENGTH) {
      return { error: 'Contexte fichier invalide.' };
    }
    const normalizedName = file.name.toLowerCase();
    if (contextNames.has(normalizedName)) {
      return { error: 'Noms de fichiers de contexte en doublon.' };
    }
    contextNames.add(normalizedName);
    context.push({ name: file.name, content: file.content });
  }
  return { context };
}

function validateResponse(payload) {
  if (!payload || !Array.isArray(payload.files) || payload.files.length === 0 ||
      payload.files.length > MAX_GENERATED_FILES) return null;

  let total = 0;
  const names = new Set();
  for (const file of payload.files) {
    if (!file || typeof file.name !== 'string' || !FILENAME.test(file.name) ||
        typeof file.content !== 'string' || file.content.length > MAX_GENERATED_FILE_LENGTH ||
        names.has(file.name.toLowerCase())) return null;
    names.add(file.name.toLowerCase());
    total += file.content.length;
    if (total > MAX_GENERATED_TOTAL) return null;
  }

  return {
    plan: Array.isArray(payload.plan) ? payload.plan.filter(item => typeof item === 'string').slice(0, 6) : [],
    notes: typeof payload.notes === 'string' ? payload.notes.slice(0, 4_000) : '',
    files: payload.files.map(({name,content})=>({name,content})),
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return asJson(res, 405, { error: 'Méthode non autorisée.' });
  }

  const expected = process.env.AUTOCODER_ACCESS_TOKEN;
  if (!expected || expected.length < MIN_TOKEN_LENGTH || !availableProviders().length) {
    return asJson(res, 503, { error: 'Le serveur IA n’est pas configuré.' });
  }

  const authorization = typeof req.headers?.authorization === 'string' ? req.headers.authorization : '';
  const bearerOK = authorization.startsWith('Bearer ') && safeToken(authorization.slice(7), expected);
  const sessionOK = !authorization && sameOrigin(req) && /^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type']||'') && verified(req,expected);
  if (!bearerOK && !sessionOK) {
    return asJson(res, 401, { error: 'Jeton d’accès invalide.' });
  }

  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
  const contentLength = Number(req.headers?.['content-length']);
  if ((Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) ||
      Buffer.byteLength(rawBody, 'utf8') > MAX_REQUEST_BYTES) {
    return asJson(res, 413, { error: 'Demande trop volumineuse.' });
  }

  const parsedBody = parseRequestBody(req.body);
  if (parsedBody === null) {
    return asJson(res, 400, { error: 'JSON invalide.' });
  }

  const validation = validateRequest(parsedBody);
  if (validation.error) {
    return asJson(res, 400, { error: validation.error });
  }

  if ((parsedBody.provider !== undefined && !knownProvider(parsedBody.provider)) ||
      (parsedBody.role !== undefined && !knownRole(parsedBody.role))) {
    return asJson(res, 400, { error: 'Fournisseur ou rôle invalide.' });
  }
  const strict = zeroCost();
  // In strict mode browser sessions cannot force a legacy provider.
  const config = selectProvider(sessionOK ? (strict ? {...parsedBody, provider:undefined} : {...parsedBody, provider:'agnes'}) : parsedBody);
  if (!config) return asJson(res, 503, { error: 'Fournisseur IA non configuré.' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const role = parsedBody.role;
    const artifact = role === 'innovator'
      ? {name: 'ideas.json', instruction: 'Retourne exactement un fichier ideas.json contenant une à trois options, chacune avec title, benefit, effort (low, medium ou high) et test.'}
      : role === 'architect'
      ? {name: 'plan.md', instruction: 'Retourne exactement un fichier plan.md contenant un plan technique en français de 700 caractères maximum.'}
      : role === 'critic'
        ? {name: 'review.json', instruction: 'Relis le candidat et retourne exactement un fichier review.json. Son contenu est un objet JSON avec accept (booléen) et issues (tableau de constats).'}
        : null;
    const task = artifact?.instruction ?? (role === 'developer'
      ? 'Retourne les fichiers modifiés demandés, en reprenant leurs alias exacts et leur contenu complet.'
      : 'Génère des fichiers exécutables et cohérents, avec leur contenu complet.');
    const instructions = [task, 'N’inclus aucun secret. Ne prétends pas avoir exécuté les tests.',
      artifact ? '' : webStandardsForPrompt(parsedBody.prompt, validation.context)].filter(Boolean).join('\n\n');
    const input = JSON.stringify({ demande: parsedBody.prompt, projetExistant: validation.context });
    const outputBudget=Number(process.env.AUTOCODER_MAX_OUTPUT_TOKENS||12000);
    if(!Number.isInteger(outputBudget)||outputBudget<256||outputBudget>12000)return asJson(res,503,{error:'Budget serveur invalide.'});
    const requestProvider = candidate => fetch(candidate.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${candidate.key}`, 'Content-Type': 'application/json' },
      signal: controller.signal,
      redirect: 'error',
      body: JSON.stringify(providerBody(candidate,instructions,input,schema,sessionOK ? Math.min(outputBudget,4096) : outputBudget,artifact?.name ?? (role === "developer" ? validation.context[0]?.name : undefined))),
    });

    let used = config;
    let upstream = await requestProvider(used);
    // Only automatic strict routing may fail over, and only on quota or service unavailability.
    if (strict && (sessionOK || !parsedBody.provider) && [429,502,503,504].includes(upstream.status)) {
      for (const name of availableProviders().filter(name => name !== used.name)) {
        if(controller.signal.aborted)break;
        await upstream.body?.cancel().catch(()=>{});
        used = selectProvider({provider:name});
        upstream = await requestProvider(used);
        if(![429,502,503,504].includes(upstream.status))break;
      }
    }
    if (!upstream.ok) {
      return asJson(res, 502, { error: `Le service de génération IA a refusé la demande (${upstream.status}).` });
    }

    const response = await upstream.json();
    const plain = extractText(used,response);

    if (!plain) {
      return asJson(res, 502, { error: 'Le modèle n’a pas renvoyé de code exploitable.' });
    }

    let payload;
    try {
      payload = JSON.parse(plain);
    } catch {
      return asJson(res, 502, { error: 'La réponse du modèle n’est pas un JSON valide.' });
    }

    const result = validateResponse(payload);
    if (!result || (artifact && (result.files.length !== 1 || result.files[0].name !== artifact.name)) || [process.env.OPENAI_API_KEY,process.env.MISTRAL_API_KEY,process.env.AGNES_API_KEY,process.env.OPENROUTER_API_KEY,process.env.GROQ_API_KEY,process.env.GEMINI_API_KEY,expected].some(key=>key?.trim() && JSON.stringify(result).includes(key.trim()))) {
      return asJson(res, 502, { error: 'Le modèle a retourné un projet invalide.' });
    }

    return asJson(res, 200, result);
  } catch (error) {
    if (error?.name === 'AbortError') {
      return asJson(res, 504, { error: 'Le fournisseur IA a dépassé la durée autorisée.' });
    }
    return asJson(res, 502, { error: 'Service IA momentanément indisponible.' });
  } finally {
    clearTimeout(timeout);
  }
}
