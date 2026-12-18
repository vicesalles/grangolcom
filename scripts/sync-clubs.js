// Generates lib/teamsData.js and upserts per-club keys in
// public/locales/<locale>/teams.json from the source of truth
// content/clubs.json. Runs before every build (see package.json).

const fs = require('fs');
const path = require('path');
const os = require('os');

const { SUPPORTED_LOCALES, DEFAULT_LOCALE } = require('../lib/i18n');

const CLUBS_PATH = path.join(process.cwd(), 'content', 'clubs.json');
const TEAMS_DATA_PATH = path.join(process.cwd(), 'lib', 'teamsData.js');
const LOCALES_DIR = path.join(process.cwd(), 'public', 'locales');

const EOL = '\r\n';

// clubs.json locale -> site locale
const LOCALE_MAP = { 'zh-CN': 'zh' };
// site locale -> clubs.json locale
const LOCALE_MAP_REVERSE = { zh: 'zh-CN' };

// clubs.json locale -> role word used in topPlayers -> role enum
const ROLE_WORDS = {
  ca: { Porter: 'goalkeeper', Defensa: 'defender', Migcampista: 'midfielder', Davanter: 'attacker' },
  es: { Arquero: 'goalkeeper', Defensa: 'defender', Centrocampista: 'midfielder', Delantero: 'attacker' },
  en: { Goalkeeper: 'goalkeeper', Defender: 'defender', Midfielder: 'midfielder', Forward: 'attacker' },
  fr: { Gardien: 'goalkeeper', Défenseur: 'defender', Milieu: 'midfielder', Attaquant: 'attacker' },
  'zh-CN': { 门将: 'goalkeeper', 后卫: 'defender', 中场球员: 'midfielder', 前锋: 'attacker' },
};

// v1 team id -> new slug, to carry over hand-written prose keys
const LEGACY_ID_MAP = { miner: 'miners', dos_fars: 'dosfars', nou_vapor: 'nouvapor' };
const PROSE_SUFFIXES = ['nickname', 'stadium', 'rivals'];

const TOP_PLAYER_RE = /^(.*)\((\d+)\)\s*-\s*(.*)$/;

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const f = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function parseTopPlayer(raw, clubId, locale, errors) {
  const m = raw.match(TOP_PLAYER_RE);
  if (!m) {
    errors.push(`${clubId} [${locale}]: topPlayer does not match "Name (number) - Role": ${raw}`);
    return null;
  }
  const word = m[3].trim();
  const role = (ROLE_WORDS[locale] || {})[word];
  if (!role) {
    errors.push(`${clubId} [${locale}]: unknown role word "${word}" in: ${raw}`);
    return null;
  }
  return { name: m[1].trim(), number: Number(m[2]), role };
}

function loadJsonLenient(filePath, warnings) {
  const raw = fs.readFileSync(filePath, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (e) {
    const stripped = raw.replace(/```(?:json)?/gi, '');
    try {
      const parsed = JSON.parse(stripped);
      warnings.push(`${path.relative(process.cwd(), filePath)}: was wrapped in markdown fences, parsed after stripping`);
      return parsed;
    } catch (e2) {
      warnings.push(`${path.relative(process.cwd(), filePath)}: invalid JSON, starting from empty object (${e2.message})`);
      return {};
    }
  }
}

function writeIfChanged(filePath, content) {
  const next = content.replace(/\n/g, EOL);
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === next) {
    return false;
  }
  fs.writeFileSync(filePath, next);
  return true;
}

function main() {
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(CLUBS_PATH)) {
    console.error(`Missing ${CLUBS_PATH}`);
    process.exit(1);
  }
  const doc = JSON.parse(fs.readFileSync(CLUBS_PATH, 'utf8'));

  if (doc.schemaVersion !== 1) {
    errors.push(`Unsupported schemaVersion: ${doc.schemaVersion}`);
  }

  const docLocales = doc.locales || [];
  for (const l of docLocales) {
    if (!SUPPORTED_LOCALES.includes(LOCALE_MAP[l] || l)) {
      warnings.push(`clubs.json locale "${l}" is not a supported site locale, ignored`);
    }
  }

  const clubs = doc.clubs || [];
  const slugSet = new Set(clubs.map((c) => String(c.id).toLowerCase()));
  const seenSlugs = new Set();

  const teamsData = clubs.map((club) => {
    if (!club.id) errors.push('Club without id');
    const slug = String(club.id).toLowerCase();
    if (!/^[a-z0-9_-]+$/.test(slug)) errors.push(`Club id "${club.id}" produces invalid slug "${slug}"`);
    if (seenSlugs.has(slug)) errors.push(`Duplicate slug "${slug}"`);
    seenSlugs.add(slug);

    for (const ref of [...(club.rivalIds || []), ...(club.derbyRivalIds || [])]) {
      if (!slugSet.has(String(ref).toLowerCase())) errors.push(`${club.id}: rival id "${ref}" does not match any club id`);
    }

    const colors = club.colors || {};
    if (!colors.primary) errors.push(`${club.id}: missing colors.primary`);
    if (!colors.secondary) errors.push(`${club.id}: missing colors.secondary`);
    const tagBg = colors.TagBackgroundColor || colors.primary;
    const tagText = colors.TagTextColor || (luminance(colors.primary || '#000000') > 0.179 ? '#000000' : '#FFFFFF');

    // Parse players from the English entry, verify name/number agree across locales
    const entryFor = (docLocale) => club.locales && (club.locales[docLocale] || club.locales.en || null);
    const enEntry = entryFor('en');
    const players = [];
    if (enEntry && Array.isArray(enEntry.topPlayers)) {
      for (const raw of enEntry.topPlayers) {
        const p = parseTopPlayer(raw, club.id, 'en', errors);
        if (p) players.push({ ...p, id: `${slug}_${slugify(p.name)}`, isMainPlayer: true, model3d: null });
      }
    }
    for (const dl of docLocales) {
      const entry = entryFor(dl);
      if (!entry) {
        warnings.push(`${club.id}: missing locale "${dl}", falling back to "en"`);
        continue;
      }
      for (const raw of entry.topPlayers || []) {
        const p = parseTopPlayer(raw, club.id, dl, errors);
        if (p) {
          const base = players.find((pl) => pl.name === p.name);
          if (base && base.number !== p.number) {
            warnings.push(`${club.id} [${dl}]: player "${p.name}" has number ${p.number}, en has ${base.number}; keeping en`);
          }
        }
      }
    }

    return {
      id: slug,
      colors: {
        main: colors.primary,
        second: colors.secondary,
        tertiary: colors.tertiary || null,
        text: tagText,
        tagBg,
        tagText,
      },
      rivalIds: (club.rivalIds || []).map((r) => String(r).toLowerCase()),
      derbyRivalIds: (club.derbyRivalIds || []).map((r) => String(r).toLowerCase()),
      players,
    };
  });

  // Upsert per-locale teams.json
  const localeUpdates = {};
  for (const siteLocale of SUPPORTED_LOCALES) {
    const docLocale = LOCALE_MAP_REVERSE[siteLocale] || siteLocale;
    const filePath = path.join(LOCALES_DIR, siteLocale, 'teams.json');
    const json = loadJsonLenient(filePath, warnings);

    for (const club of clubs) {
      const slug = String(club.id).toLowerCase();
      const entry = club.locales && (club.locales[docLocale] || club.locales.en || {});
      json[`${slug}_name`] = entry.fullName || '';
      json[`${slug}_shortName`] = entry.shortName || '';
      json[`${slug}_scoreboard`] = entry.scoreboard || '';
      json[`${slug}_description`] = entry.description || '';
      for (const suffix of PROSE_SUFFIXES) {
        const key = `${slug}_${suffix}`;
        if (!(key in json)) {
          const legacyId = Object.keys(LEGACY_ID_MAP).find((old) => LEGACY_ID_MAP[old] === slug);
          const legacyKey = legacyId ? `${legacyId}_${suffix}` : null;
          json[key] = legacyKey && legacyKey in json ? json[legacyKey] : '';
        }
      }
    }

    // Drop legacy keys of renamed clubs once their prose has been migrated
    for (const [oldId, newSlug] of Object.entries(LEGACY_ID_MAP)) {
      for (const key of Object.keys(json)) {
        if (key.startsWith(`${oldId}_`)) delete json[key];
      }
      void newSlug;
    }

    localeUpdates[siteLocale] = { filePath, json };
  }

  if (errors.length > 0) {
    console.error('sync-clubs: validation failed:');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const header =
    '// GENERATED FILE — do not edit by hand.\n' +
    '// Source of truth: content/clubs.json. Regenerate with: node scripts/sync-clubs.js\n\n';
  const teamsDataContent = header + 'export const teamsData = ' + JSON.stringify(teamsData, null, 2) + ';\n';
  const wroteData = writeIfChanged(TEAMS_DATA_PATH, teamsDataContent);

  for (const [siteLocale, { filePath, json }] of Object.entries(localeUpdates)) {
    writeIfChanged(filePath, JSON.stringify(json, null, 2) + '\n');
    console.log(`teams.json [${siteLocale}]: ${Object.keys(json).length} keys -> ${path.relative(process.cwd(), filePath)}`);
  }
  console.log(`teamsData: ${teamsData.length} clubs -> ${path.relative(process.cwd(), TEAMS_DATA_PATH)} ${wroteData ? '(written)' : '(unchanged)'}`);
  for (const w of warnings) console.warn(`warning: ${w}`);
  console.log('sync-clubs: OK');
}

main();
