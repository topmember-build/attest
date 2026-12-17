// Walk a repository working tree and classify every text file as doc, source, config, test or other.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

const SKIP_DIRS = new Set([
  '.git', '.hg', '.svn', 'node_modules', 'bower_components', 'dist', 'build', 'vendor', 'third_party', 'third-party',
  'venv', '.venv', 'env', '.env', '__pycache__', 'site-packages', '.tox', '.mypy_cache', '.pytest_cache', '.ruff_cache',
  '.next', '.nuxt', '.svelte-kit', '.output', 'coverage', 'htmlcov', '.coverage', 'target', '.eggs', '.idea', '.vscode',
  '.github', '.circleci', '.gitlab', '.devcontainer', 'locale', 'locales', 'i18n', 'l10n', 'translations'
]);

const BIN_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp', '.bmp', '.tiff', '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.pdf', '.zip', '.gz', '.tgz', '.bz2', '.xz', '.7z', '.rar', '.whl', '.egg', '.so', '.dll', '.exe', '.dylib', '.a',
  '.o', '.obj', '.pyc', '.pyo', '.class', '.jar', '.war', '.mp3', '.mp4', '.mov', '.avi', '.webm', '.wav', '.ogg',
  '.wasm', '.bin', '.dat', '.db', '.sqlite', '.sqlite3', '.psd', '.ai', '.sketch', '.icns', '.ps', '.eps', '.z',
  '.po', '.pot', '.mo', '.xlf', '.xliff', '.pem', '.crt', '.key', '.p12', '.jks', '.keystore', '.map'
]);

const LOCK_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'poetry.lock', 'cargo.lock', 'uv.lock', 'pipfile.lock',
  'composer.lock', 'gemfile.lock', 'go.sum', 'flake.lock', 'pdm.lock', 'conda-lock.yml', 'npm-shrinkwrap.json'
]);

const DOC_EXT = new Set(['.md', '.mdx', '.rst', '.txt', '.adoc', '.asciidoc', '.org', '.tex', '.textile', '.pod']);
const CODE_EXT = new Set([
  '.py', '.pyi', '.pyx', '.pxd', '.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.mts', '.cts', '.go', '.rs', '.rb', '.java',
  '.kt', '.kts', '.scala', '.c', '.h', '.cc', '.cpp', '.cxx', '.hpp', '.hh', '.cs', '.php', '.swift', '.m', '.mm', '.ex',
  '.exs', '.erl', '.hrl', '.lua', '.pl', '.pm', '.r', '.jl', '.dart', '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat',
  '.cmd', '.sql', '.graphql', '.gql', '.proto', '.vue', '.svelte', '.astro', '.html', '.htm', '.css', '.scss', '.sass',
  '.less', '.styl', '.xml', '.xsd', '.xsl', '.xslt', '.jinja', '.jinja2', '.j2', '.tmpl', '.tpl', '.tf', '.hcl', '.zig',
  '.nim', '.cr', '.v', '.groovy', '.gradle', '.fs', '.fsx', '.clj', '.cljs', '.elm', '.purs', '.sol', '.asm', '.s'
]);
const CONFIG_EXT = new Set(['.json', '.jsonc', '.json5', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.properties', '.env', '.editorconfig']);
const CONFIG_NAMES = new Set([
  'dockerfile', 'makefile', 'gnumakefile', 'procfile', 'gemfile', 'rakefile', 'vagrantfile', 'justfile', 'cmakelists.txt',
  'meson.build', '.gitignore', '.dockerignore', '.npmignore', '.flake8', '.pylintrc', '.coveragerc', '.babelrc',
  '.eslintrc', '.prettierrc', '.env.example', '.env.sample', 'manifest.in', 'setup.cfg', 'pyproject.toml', 'package.json'
]);
const DOC_NAME_RE = /^(readme|changelog|changes|history|news|contributing|authors|contributors|security|code_of_conduct|support|governance|upgrading|migration|releasing|maintainers|faq|install|tutorial|usage)(\.[a-z0-9]+)?$/i;
const NON_CLAIM_NAME_RE = /^(copying|license|licence|notice|patents|authors|contributors)(\.[a-z0-9]+)?$/i;

export function readText(absPath) {
  let t = readFileSync(absPath, 'utf8');
  if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
  return t.replace(/\r\n?/g, '\n');
}

function looksBinary(absPath) {
  try {
    const buf = readFileSync(absPath);
    const n = Math.min(buf.length, 4096);
    for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  } catch { return true; }
  return false;
}

export function classify(relPath) {
  const parts = relPath.toLowerCase().split('/');
  const name = parts[parts.length - 1];
  const dirs = parts.slice(0, -1);
  const ext = extname(name);
  const inDir = (re) => dirs.some((d) => re.test(d));

  if (LOCK_FILES.has(name)) return 'skip:lockfile';
  if (BIN_EXT.has(ext)) return 'skip:binary';
  if (name.endsWith('.min.js') || name.endsWith('.min.css') || name.endsWith('.js.map')) return 'skip:minified';
  if (inDir(/^(tests?|__tests__|specs?|testing|testdata|fixtures?|mocks?)$/)) return 'test';
  if (name === 'conftest.py' || /^test_.*\.py$/.test(name) || /_test\.(py|go|rb|rs|cc|cpp|c|js|ts)$/.test(name) || /\.(test|spec)\.[a-z]+$/.test(name)) return 'test';
  if (NON_CLAIM_NAME_RE.test(name)) return 'other';
  if (/^requirements.*\.(txt|in)$/.test(name) || inDir(/^requirements$/) && ext === '.txt') return 'config';
  if (CONFIG_NAMES.has(name)) return 'config';
  if (DOC_NAME_RE.test(name)) return 'doc';
  if (inDir(/^docs?$/) && (DOC_EXT.has(ext) || ext === '.html' || ext === '.htm' || ext === '')) return ext === '.html' || ext === '.htm' ? 'source' : 'doc';
  if (DOC_EXT.has(ext)) return 'doc';
  if (CODE_EXT.has(ext)) return 'source';
  if (CONFIG_EXT.has(ext) || ext === '') return ext === '' ? 'other' : 'config';
  return 'other';
}

const TOKEN_DIVISOR = { doc: 4.0, source: 3.4, config: 3.4, test: 3.4, other: 3.4 };
export const estTokensFor = (kind, chars) => Math.ceil(chars / (TOKEN_DIVISOR[kind] ?? 3.6)) + 14;

export function ingestRepo(root, opts = {}) {
  const maxFileBytes = opts.maxFileBytes ?? 1_500_000;
  const files = [];
  const skipped = [];
  const filesMap = new Map();

  const walk = (absDir, relDir) => {
    let entries;
    try { entries = readdirSync(absDir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      const rel = relDir ? relDir + '/' + e.name : e.name;
      const abs = join(absDir, e.name);
      if (e.isSymbolicLink()) { skipped.push({ path: rel, reason: 'symlink' }); continue; }
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name.toLowerCase())) { skipped.push({ path: rel + '/', reason: 'skip-dir' }); continue; }
        if (/\.egg-info$/.test(e.name.toLowerCase())) { skipped.push({ path: rel + '/', reason: 'egg-info' }); continue; }
        walk(abs, rel);
        continue;
      }
      if (!e.isFile()) continue;
      const kind = classify(rel);
      if (kind.startsWith('skip:')) { skipped.push({ path: rel, reason: kind.slice(5) }); continue; }
      let st;
      try { st = statSync(abs); } catch { skipped.push({ path: rel, reason: 'stat-failed' }); continue; }
      if (st.size > maxFileBytes) { skipped.push({ path: rel, reason: 'too-large', bytes: st.size }); continue; }
      if (st.size === 0) { skipped.push({ path: rel, reason: 'empty' }); continue; }
      if (looksBinary(abs)) { skipped.push({ path: rel, reason: 'binary' }); continue; }
      let content;
      try { content = readText(abs); } catch { skipped.push({ path: rel, reason: 'read-failed' }); continue; }
      const lines = content.split('\n').length;
      const fi = {
        path: rel,
        abs,
        kind,
        ext: extname(rel).toLowerCase(),
        chars: content.length,
        lines,
        bytes: st.size,
        estTokens: estTokensFor(kind, content.length),
        contentHash: sha256Str(content)
      };
      files.push(fi);
      filesMap.set(rel, fi);
    }
  };
  walk(root, '');

  const totals = { files: files.length, chars: 0, lines: 0, estTokens: 0, byKind: {} };
  for (const f of files) {
    totals.chars += f.chars;
    totals.lines += f.lines;
    totals.estTokens += f.estTokens;
    const k = (totals.byKind[f.kind] ||= { files: 0, chars: 0, tokens: 0, lines: 0 });
    k.files++; k.chars += f.chars; k.tokens += f.estTokens; k.lines += f.lines;
  }
  const skippedSummary = {};
  for (const s of skipped) skippedSummary[s.reason] = (skippedSummary[s.reason] || 0) + 1;
  return { root, files, filesMap, skipped, skippedSummary, totals };
}

function sha256Str(s) {
  let h = 0x811c9dc5;
  // fast non-crypto fingerprint for file identity (corpus hash uses crypto)
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
}

export function getContent(fi) {
  if (fi._content == null) fi._content = readText(fi.abs);
  return fi._content;
}
