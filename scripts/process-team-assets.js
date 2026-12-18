// Processes raw team assets dropped into the public folders:
//
//   public/3d/<slug>/players/<slug>_NN.fbx  -> public/3d/<slug>/players/<index>.glb
//       NN is the player's shirt number (dorsal); <index> is the position of
//       that player in clubs.json topPlayers. Converted with headless Blender.
//   public/img/teams/<slug>/<anything>.png  -> public/img/teams/<slug>/stadium-0K.webp
//       resized to max 1920px wide, webp q80.
//
// Raw files are moved to /raw-assets/<slug>/... (gitignored) so they are
// never served nor committed. Usage: node scripts/process-team-assets.js [slug]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CLUBS_PATH = path.join(ROOT, 'content', 'clubs.json');
const RAW_ROOT = path.join(ROOT, 'raw-assets');
const BLENDER = path.join('C:', 'Program Files', 'Blender Foundation', 'Blender 5.1', 'blender.exe');
const MAX_STADIUM_WIDTH = 1920;
const WEBP_QUALITY = 80;

function toBlenderPath(p) {
  return p.split(path.sep).join('/');
}

function runBlender(expr) {
  const out = execFileSync(BLENDER, ['-b', '-noaudio', '--python-expr', expr], {
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (!out.includes('ASSET_CONVERT_OK')) {
    throw new Error('Blender did not report success:\n' + out.slice(-2000));
  }
  return out;
}

function fbxToGlb(src, dst) {
  const expr = [
    'import bpy, sys, traceback',
    'try:',
    '    bpy.ops.wm.read_factory_settings(use_empty=True)',
    `    bpy.ops.import_scene.fbx(filepath=r"${toBlenderPath(src)}")`,
    `    bpy.ops.export_scene.gltf(filepath=r"${toBlenderPath(dst)}", export_format='GLB')`,
    "    print('ASSET_CONVERT_OK')",
    'except Exception:',
    '    traceback.print_exc(); sys.exit(1)',
  ].join('\n');
  runBlender(expr);
}

function imageToWebp(src, dst, maxWidth) {
  const expr = [
    'import bpy, sys, traceback',
    'try:',
    `    img = bpy.data.images.load(r"${toBlenderPath(src)}")`,
    '    w, h = img.size[0], img.size[1]',
    `    maxw = ${maxWidth}`,
    '    if w > maxw:',
    '        img.scale(maxw, max(1, int(h * maxw / w)))',
    '    scene = bpy.context.scene',
    "    scene.render.image_settings.file_format = 'WEBP'",
    `    scene.render.image_settings.quality = ${WEBP_QUALITY}`,
    `    img.filepath_raw = r"${toBlenderPath(dst)}"`,
    `    img.save_render(r"${toBlenderPath(dst)}", scene=scene)`,
    "    print('ASSET_CONVERT_OK', img.size[0], img.size[1])",
    'except Exception:',
    '    traceback.print_exc(); sys.exit(1)',
  ].join('\n');
  return runBlender(expr);
}

function moveToRaw(src, slug, sub) {
  const dstDir = path.join(RAW_ROOT, slug, sub);
  fs.mkdirSync(dstDir, { recursive: true });
  fs.renameSync(src, path.join(dstDir, path.basename(src)));
}

const TOP_PLAYER_RE = /^(.*)\((\d+)\)\s*-\s*(.*)$/;

function playerNumberToIndex(club) {
  const map = new Map();
  (club.locales.en.topPlayers || []).forEach((raw, i) => {
    const m = raw.match(TOP_PLAYER_RE);
    if (m) map.set(Number(m[2]), i);
  });
  return map;
}

function processTeam(slug, clubs) {
  const club = clubs.find((c) => c.id.toLowerCase() === slug);
  if (!club) {
    console.warn(`[${slug}] no trobat a clubs.json, es salta`);
    return;
  }
  const numberToIndex = playerNumberToIndex(club);
  const playersDir = path.join(ROOT, 'public', '3d', slug, 'players');
  const imgDir = path.join(ROOT, 'public', 'img', 'teams', slug);

  // --- 3D player models: <slug>_NN.fbx -> <index>.glb (NN = dorsal del jugador)
  if (fs.existsSync(playersDir)) {
    const fbxFiles = fs
      .readdirSync(playersDir)
      .filter((f) => /\.fbx$/i.test(f))
      .sort((a, b) => {
        const na = Number((a.match(/_(\d+)\.fbx$/i) || [0, 0])[1]);
        const nb = Number((b.match(/_(\d+)\.fbx$/i) || [0, 0])[1]);
        return na - nb;
      });
    for (const file of fbxFiles) {
      const m = file.match(/^(.+)_(\d+)\.fbx$/i);
      if (!m) {
        console.warn(`[${slug}] FBX amb nom inesperat, es deixa tal qual: ${file}`);
        continue;
      }
      if (m[1].toLowerCase() !== slug) {
        console.warn(`[${slug}] el prefix del FBX no és el slug (${m[1]}), es deixa: ${file}`);
        continue;
      }
      const number = Number(m[2]);
      const index = numberToIndex.get(number);
      if (index === undefined) {
        console.warn(`[${slug}] ${file}: no hi ha cap topPlayer amb dorsal ${number} a clubs.json (dorsals: ${[...numberToIndex.keys()].join(', ')}) — probablement el nom del FBX és incorrecte; es deixa`);
        continue;
      }
      const src = path.join(playersDir, file);
      const dst = path.join(playersDir, `${index}.glb`);
      console.log(`[${slug}] ${file} (dorsal ${number} -> index ${index}) -> ${index}.glb`);
      fbxToGlb(src, dst);
      moveToRaw(src, slug, 'players');
    }
  }

  // --- stadium photos: qualsevol imatge a img/teams/<slug>/ -> stadium-0K.webp
  if (fs.existsSync(imgDir)) {
    const images = fs
      .readdirSync(imgDir)
      .filter((f) => /\.(png|jpe?g)$/i.test(f))
      .sort();
    images.forEach((file, k) => {
      const src = path.join(imgDir, file);
      const dst = path.join(imgDir, `stadium-${String(k + 1).padStart(2, '0')}.webp`);
      console.log(`[${slug}] ${file} -> ${path.basename(dst)} (max ${MAX_STADIUM_WIDTH}px, webp q${WEBP_QUALITY})`);
      const out = imageToWebp(src, dst, MAX_STADIUM_WIDTH);
      const dims = out.match(/ASSET_CONVERT_OK (\d+) (\d+)/);
      if (dims) console.log(`[${slug}]   dimensions: ${dims[1]}x${dims[2]}, ${fs.statSync(dst).size} bytes`);
      moveToRaw(src, slug, 'img');
    });
  }
}

function main() {
  const only = process.argv[2];
  const doc = JSON.parse(fs.readFileSync(CLUBS_PATH, 'utf8'));
  const slugs = only ? [only.toLowerCase()] : doc.clubs.map((c) => c.id.toLowerCase());
  for (const slug of slugs) processTeam(slug, doc.clubs);
  console.log('process-team-assets: fet');
}

main();
