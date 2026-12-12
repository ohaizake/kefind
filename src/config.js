import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  CONFIG_FILENAME,
  DEFAULT_BOOST,
  DEFAULT_CACHE_DIR,
  DEFAULT_CONTEXT,
  DEFAULT_EXTENSIONS,
  DEFAULT_FUZZY,
  DEFAULT_LIMIT,
  DEFAULT_OUTPUT,
  VALID_OUTPUT_FORMATS,
} from './constants.js';

export const DEFAULTS = Object.freeze({
  search_dir: '.',
  context: DEFAULT_CONTEXT,
  limit: DEFAULT_LIMIT,
  fuzzy: DEFAULT_FUZZY,
  boost: { ...DEFAULT_BOOST },
  ignore: [],
  extensions: [...DEFAULT_EXTENSIONS],
  output: DEFAULT_OUTPUT,
  cache_dir: DEFAULT_CACHE_DIR,
});

function createDefaultConfig() {
  return {
    ...DEFAULTS,
    boost: { ...DEFAULTS.boost },
    ignore: [],
    extensions: [...DEFAULTS.extensions],
  };
}

/**
 * Attempt to read and parse kefind.json inside a directory.
 * @param {string} dir
 * @param {(msg: string) => void} onWarn
 * @returns {{ data: Record<string, any>, configPath: string } | null}
 */
function tryReadConfig(dir, onWarn) {
  const configPath = join(dir, CONFIG_FILENAME);
  if (!existsSync(configPath)) return null;

  try {
    const raw = readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      onWarn(`Warning: ${configPath} must contain a JSON object. Using defaults.`);
      return null;
    }
    return { data: parsed, configPath };
  } catch (err) {
    onWarn(`Warning: could not parse ${configPath}: ${err.message}`);
    return null;
  }
}

/**
 * Load kefind.json from targetFolder (if provided) or cwd and merge with defaults.
 * @param {string | undefined} targetFolder
 * @param {string} [cwd]
 * @param {(msg: string) => void} [onWarn]
 */
export function loadConfig(targetFolder, cwd = process.cwd(), onWarn = console.error) {
  const resolvedCwd = resolve(cwd);
  const dirsToCheck = [];

  if (targetFolder) {
    const resolvedTarget = resolve(resolvedCwd, targetFolder);
    dirsToCheck.push(resolvedTarget);
    if (resolvedTarget !== resolvedCwd) {
      dirsToCheck.push(resolvedCwd);
    }
  } else {
    dirsToCheck.push(resolvedCwd);
  }

  let found = null;
  let configDir = null;

  for (const dir of dirsToCheck) {
    const loaded = tryReadConfig(dir, onWarn);
    if (loaded) {
      found = loaded;
      configDir = dir;
      break;
    }
  }

  const merged = createDefaultConfig();
  if (!found) {
    return { config: merged, configDir: null, configPath: null };
  }

  const fileConfig = found.data;

  if (typeof fileConfig.search_dir === 'string' && fileConfig.search_dir.trim()) {
    merged.search_dir = fileConfig.search_dir;
  }
  if (typeof fileConfig.context === 'number' && Number.isFinite(fileConfig.context) && fileConfig.context >= 0) {
    merged.context = Math.trunc(fileConfig.context);
  }
  if (typeof fileConfig.limit === 'number' && Number.isFinite(fileConfig.limit) && fileConfig.limit >= 0) {
    merged.limit = Math.trunc(fileConfig.limit);
  }
  if (fileConfig.fuzzy === false) {
    merged.fuzzy = false;
  } else if (typeof fileConfig.fuzzy === 'number' && Number.isFinite(fileConfig.fuzzy) && fileConfig.fuzzy >= 0) {
    merged.fuzzy = fileConfig.fuzzy === 0 ? false : fileConfig.fuzzy;
  }
  if (typeof fileConfig.output === 'string') {
    if (VALID_OUTPUT_FORMATS.has(fileConfig.output)) {
      merged.output = fileConfig.output;
    } else {
      onWarn(`Warning: invalid output format "${fileConfig.output}" in ${found.configPath}. Using "${DEFAULT_OUTPUT}".`);
    }
  }
  if (typeof fileConfig.cache_dir === 'string' && fileConfig.cache_dir.trim()) {
    merged.cache_dir = fileConfig.cache_dir;
  }
  if (Array.isArray(fileConfig.ignore)) {
    merged.ignore = fileConfig.ignore.filter((item) => typeof item === 'string');
  }
  if (Array.isArray(fileConfig.extensions)) {
    const exts = fileConfig.extensions.filter((item) => typeof item === 'string' && item.trim());
    if (exts.length > 0) merged.extensions = exts;
  }

  if (fileConfig.boost && typeof fileConfig.boost === 'object' && !Array.isArray(fileConfig.boost)) {
    for (const key of ['title', 'headings', 'text', 'date']) {
      const value = fileConfig.boost[key];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        merged.boost[key] = value;
      }
    }
  }

  return {
    config: merged,
    configDir,
    configPath: found.configPath,
  };
}

/**
 * Resolve the effective search directory.
 * Explicit CLI folders resolve against cwd; config search_dir resolves against configDir.
 * @param {string | undefined} cliFolder
 * @param {{ config: { search_dir: string }, configDir: string | null }} loadedConfig
 * @param {string} [cwd]
 * @returns {string}
 */
export function resolveSearchDir(cliFolder, loadedConfig, cwd = process.cwd()) {
  if (cliFolder) {
    return resolve(cwd, cliFolder);
  }
  const baseDir = loadedConfig.configDir || resolve(cwd);
  return resolve(baseDir, loadedConfig.config.search_dir || '.');
}
