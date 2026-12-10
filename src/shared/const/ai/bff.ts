// Входной запрос
export const MAX_BODY_BYTES = 8 * 1024;
export const MAX_QUESTION_LENGTH = 500;
export const ASK_LOCALES = ['en', 'ru'] as const;
export const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const JSON_MEDIA_TYPE = 'application/json';
export const CONTENT_TYPE_HEADER = 'Content-Type';

// Лимит запросов на IP
export const DEFAULT_ASK_RATE_LIMIT_RPM = 10;
export const WINDOW_MS = 60_000;
export const MAX_KEYS = 10_000;
export const REAL_IP_HEADER = 'X-Real-IP';
export const LOCAL_RATE_LIMIT_KEY = 'local';
export const UNKNOWN_RATE_LIMIT_KEY = 'unknown';

// Вызов NestJS и HTTP-ответ BFF
export const ASK_BFF_PATH = '/api/ask';
export const UPSTREAM_ASK_PATH = '/ai/ask';
export const TIMEOUT_MS = 45_000;
export const DEFAULT_RETRY_AFTER = 60;
export const RETRY_AFTER_HEADER = 'Retry-After';
export const MILLISECONDS_PER_SECOND = 1_000;
export const CACHE_MODE = 'no-store';
export const NO_STORE = { 'Cache-Control': CACHE_MODE } as const;

export const ASK_ERROR_STATUS = {
  invalid_request: 400,
  payload_too_large: 413,
  unsupported_media_type: 415,
  rate_limited: 429,
  internal_error: 500,
  upstream_unavailable: 502,
  upstream_timeout: 504,
} as const;

// Ссылки на секции портфолио
export const SECTION_ANCHOR: ReadonlyMap<string, string> = new Map([
  ['work', '#work'],
  ['projects', '#projects'],
  ['stack', '#stack'],
  ['engineering', '#engineering'],
  ['about', '#hero'],
]);

export const FALLBACK_CITATION_ANCHOR = '#ask';
