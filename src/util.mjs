import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const SUBQ_BASE_URL = 'https://api.subq.ai/v1';
export const DEFAULT_MODEL = 'subq-savant-1.4';
export const DEFAULT_ALIAS = 'subq-savant-latest';

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function loadApiKey() {
  if (process.env.SUBQ_API_KEY && process.env.SUBQ_API_KEY.trim()) return process.env.SUBQ_API_KEY.trim();
  const p = join(homedir(), '.config', 'opencode', 'subq-api-key');
  if (existsSync(p)) return readFileSync(p, 'utf8').trim();
  const p2 = join(homedir(), '.subq', 'api_key');
  if (existsSync(p2)) return readFileSync(p2, 'utf8').trim();
  throw new Error('No SubQ API key found. Set SUBQ_API_KEY or save it to ~/.config/opencode/subq-api-key');
}

export function redact(text, key) {
  if (!key) return String(text ?? '');
  return String(text ?? '').split(key).join('[redacted]');
}

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const eq = key.indexOf('=');
      if (eq >= 0) {
        out[key.slice(0, eq)] = key.slice(eq + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        out[key] = argv[++i];
      } else {
        out[key] = true;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

export const fmtInt = (n) => Number(n ?? 0).toLocaleString('en-US');
export const pct = (num, den, digits = 1) => (den ? (100 * num / den).toFixed(digits) + '%' : 'n/a');
export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'repo';
export const round = (n, d = 1) => (n == null || Number.isNaN(n) ? null : Math.round(n * 10 ** d) / 10 ** d);

export function ensureDir(fs, dir) {
  fs.mkdirSync(dir, { recursive: true });
}
