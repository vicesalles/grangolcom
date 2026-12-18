// Server-only helpers: web assets resolved by convention at build time.
//
//   public/img/teams/<slug>/stadium-01.webp   stadium photos (sorted, zero-padded)
//   public/3d/<slug>/players/<i>.glb          player 3D model (i = index in clubs.json topPlayers)
//   public/3d/<slug>/team.glb                 team 3D model
//
// Player files are index-based (players have no id in clubs.json); the index
// is the position in the topPlayers array, so the JSON order is the contract.
import fs from 'fs';
import path from 'path';

const IMG_TEAMS_ROOT = path.join(process.cwd(), 'public', 'img', 'teams');
const MODELS_3D_ROOT = path.join(process.cwd(), 'public', '3d');
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'];

export function getStadiumImages(slug) {
  const dir = path.join(IMG_TEAMS_ROOT, slug);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => IMAGE_EXTENSIONS.includes(path.extname(file).toLowerCase()))
    .sort()
    .map((file) => `/img/teams/${slug}/${file}`);
}

export function getPlayerModels(slug, playerCount) {
  const dir = path.join(MODELS_3D_ROOT, slug, 'players');
  const models = [];
  for (let i = 0; i < playerCount; i++) {
    const modelFile = path.join(dir, `${i}.glb`);
    models.push(fs.existsSync(modelFile) ? `/3d/${slug}/players/${i}.glb` : null);
  }
  if (fs.existsSync(dir)) {
    const orphans = fs
      .readdirSync(dir)
      .filter((f) => /^\d+\.glb$/.test(f) && Number(f.split('.')[0]) >= playerCount);
    if (orphans.length > 0) {
      console.warn(`[assets] ${slug}: orphan player models ${orphans.join(', ')} (clubs.json has ${playerCount} players)`);
    }
  }
  return models;
}

export function getTeamModel(slug) {
  const file = path.join(MODELS_3D_ROOT, slug, 'team.glb');
  return fs.existsSync(file) ? `/3d/${slug}/team.glb` : null;
}
