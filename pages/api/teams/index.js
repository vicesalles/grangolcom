import fs from 'fs';
import path from 'path';

import { getAllTeamsByLocale } from '../../../lib/teams';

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
  const locale = req.query.locale || 'en';
  const names = loadClubNames(locale);
  const teams = getAllTeamsByLocale(locale).map((team) => ({
    slug: team.slug,
    name: names[`${team.slug}_name`] || '',
  }));

  res.status(200).json(teams);
}
