// Copies (never moves) raw team assets from the game repo into the web
// staging folders, ready for scripts/process-team-assets.js:
//
//   D:\GranGol\joc\Estadis\GranGolStadiums\Assets\Estadis\<id>.png
//     -> public/img/teams/<slug>/<id>.png
//   D:\GranGol\joc\unity\Assets\Art\xapes\<Club>\<Club>_<NN>.fbx  (NN = dorsal, zero-padded)
//     -> public/3d/<slug>/players/<slug>_<NN>.fbx   (only for topPlayers' dorsals)
//
// Originals stay untouched in the game repo. Previously generated outputs
// (*.webp, *.glb) are removed first so re-running is idempotent.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC_STADIUMS = path.join('D:', 'GranGol', 'joc', 'Estadis', 'GranGolStadiums', 'Assets', 'Estadis');
const SRC_XAPES = path.join('D:', 'GranGol', 'joc', 'unity', 'Assets', 'Art', 'xapes');

const TOP_PLAYER_RE = /^(.*)\((\d+)\)\s*-\s*(.*)$/;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function main() {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'clubs.json'), 'utf8'));
  const warnings = [];

  for (const club of doc.clubs) {
    const slug = club.id.toLowerCase();
    const imgDir = path.join(ROOT, 'public', 'img', 'teams', slug);
    const modDir = path.join(ROOT, 'public', '3d', slug, 'players');
    fs.mkdirSync(imgDir, { recursive: true });
    fs.mkdirSync(modDir, { recursive: true });

    // remove previously generated outputs (keep dotfiles like .gitkeep)
    for (const dir of [imgDir, modDir]) {
      for (const f of fs.readdirSync(dir)) {
        if (!f.startsWith('.') && /\.(webp|glb)$/i.test(f)) fs.rmSync(path.join(dir, f));
      }
    }

    // stadium photo
    const png = fs
      .readdirSync(SRC_STADIUMS)
      .find((f) => /\.png$/i.test(f) && norm(f.replace(/\.png$/i, '')) === norm(club.id));
    if (png) {
      fs.copyFileSync(path.join(SRC_STADIUMS, png), path.join(imgDir, png));
      console.log(`stadium: ${png} -> img/teams/${slug}/${png}`);
    } else {
      warnings.push(`estadi: no PNG per "${club.id}" a ${SRC_STADIUMS}`);
    }

    // player FBX by dorsal
    const xapeDir = fs
      .readdirSync(SRC_XAPES)
      .find((d) => fs.statSync(path.join(SRC_XAPES, d)).isDirectory() && norm(d) === norm(club.id));
    if (!xapeDir) {
      warnings.push(`xapes: no carpeta per "${club.id}" a ${SRC_XAPES}`);
      continue;
    }
    for (const raw of club.locales.en.topPlayers || []) {
      const m = raw.match(TOP_PLAYER_RE);
      if (!m) continue;
      const nn = m[2].padStart(2, '0');
      const fbx = fs
        .readdirSync(path.join(SRC_XAPES, xapeDir))
        .find((f) => new RegExp(`_${nn}\\.fbx$`, 'i').test(f));
      if (fbx) {
        const dst = `${slug}_${nn}.fbx`;
        fs.copyFileSync(path.join(SRC_XAPES, xapeDir, fbx), path.join(modDir, dst));
        console.log(`fbx: ${xapeDir}/${fbx} -> 3d/${slug}/players/${dst} (${club.id} dorsal ${m[2]} = ${m[1].trim()})`);
      } else {
        warnings.push(`fbx: ${club.id} dorsal ${m[2]} (${m[1].trim()}) no trobat a ${xapeDir}`);
      }
    }
  }

  console.log('---');
  if (warnings.length) {
    console.warn('warnings:');
    warnings.forEach((w) => console.warn('  - ' + w));
  } else {
    console.log('tot copiat sense warnings');
  }
}

main();
