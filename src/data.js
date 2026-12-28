// Dados do nflverse (CSV público de jogos). Requer Node 18+ (fetch nativo).
const URL = 'https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv';

export const DIVISIONS = {
  BUF: ['AFC', 'East'], MIA: ['AFC', 'East'], NE: ['AFC', 'East'], NYJ: ['AFC', 'East'],
  BAL: ['AFC', 'North'], CIN: ['AFC', 'North'], CLE: ['AFC', 'North'], PIT: ['AFC', 'North'],
  HOU: ['AFC', 'South'], IND: ['AFC', 'South'], JAX: ['AFC', 'South'], TEN: ['AFC', 'South'],
  DEN: ['AFC', 'West'], KC: ['AFC', 'West'], LAC: ['AFC', 'West'], LV: ['AFC', 'West'],
  DAL: ['NFC', 'East'], NYG: ['NFC', 'East'], PHI: ['NFC', 'East'], WAS: ['NFC', 'East'],
  CHI: ['NFC', 'North'], DET: ['NFC', 'North'], GB: ['NFC', 'North'], MIN: ['NFC', 'North'],
  ATL: ['NFC', 'South'], CAR: ['NFC', 'South'], NO: ['NFC', 'South'], TB: ['NFC', 'South'],
  ARI: ['NFC', 'West'], LA: ['NFC', 'West'], SEA: ['NFC', 'West'], SF: ['NFC', 'West'],
};

export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

// Franquias que mudaram de sigla: mantém o histórico contínuo no Elo.
const ALIAS = { OAK: 'LV', SD: 'LAC', STL: 'LA' };
const fix = t => ALIAS[t] ?? t;

export async function loadGames(firstSeason) {
  const res = await fetch(URL);
  if (!res.ok) throw new Error('Falha ao baixar dados: HTTP ' + res.status);
  const [head, ...rows] = parseCSV(await res.text());
  const ix = Object.fromEntries(head.map((h, i) => [h, i]));
  const num = v => (v === '' || v === undefined ? null : Number(v));
  return rows
    .filter(r => r.length > 10 && r[ix.game_type] === 'REG' && Number(r[ix.season]) >= firstSeason)
    .map(r => ({
      season: Number(r[ix.season]), week: Number(r[ix.week]), date: r[ix.gameday],
      home: fix(r[ix.home_team]), away: fix(r[ix.away_team]), neutral: r[ix.location] === 'Neutral',
      homeScore: num(r[ix.home_score]), awayScore: num(r[ix.away_score]),
    }))
    .sort((a, b) => a.season - b.season || a.week - b.week || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
