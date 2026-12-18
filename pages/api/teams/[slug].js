import fs from 'fs';
import path from 'path';

import { getTeamBySlugAndLocale } from '../../../lib/teams';

function loadClubNames(locale) {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'public', 'locales', locale, 'teams.json'), 'utf8')
    );
  } catch {
    return {};
  }
}

export default function handler(req, res) {
  const { slug } = req.query;
  const locale = req.query.locale || 'en';
  const team = getTeamBySlugAndLocale(slug, locale);

  if (!team) {
    return res.status(404).json({ message: `Team with slug "${slug}" not found` });
  }

  const names = loadClubNames(locale);

  res.status(200).json({
    slug: team.slug,
    name: names[`${team.slug}_name`] || '',
    shortName: names[`${team.slug}_shortName`] || '',
    scoreboard: names[`${team.slug}_scoreboard`] || '',
    description: names[`${team.slug}_description`] || '',
    colors: team.colors,
    rivalIds: team.rivalIds,
    players: team.players,
  });
}
