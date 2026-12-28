// Líderes da temporada (nflverse: totais por jogador) + índice experimental de MVP.
import { parseCSV } from './data.js';

const url = season => `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_reg_${season}.csv`;

export async function loadLeaders(season, records) {
  const res = await fetch(url(season));
  if (!res.ok) throw new Error('Falha ao baixar estatísticas: HTTP ' + res.status);
  const [head, ...rows] = parseCSV(await res.text());
  const ix = Object.fromEntries(head.map((h, i) => [h, i]));
  const P = rows.filter(r => r.length > 10).map(r => {
    const o = {}; for (const k in ix) o[k] = r[ix[k]]; return o;
  });
  const n = (r, k) => Number(r[k] || 0);
  const top = (pos, key, count = 5) => P
    .filter(r => (!pos || pos.includes(r.position)) && n(r, key) > 0)
    .sort((a, b) => n(b, key) - n(a, key)).slice(0, count)
    .map(r => ({ name: r.player_display_name, team: r.recent_team, pos: r.position, value: n(r, key) }));
  const cats = [
    { title: 'Jardas de passe', rows: top(['QB'], 'passing_yards') },
    { title: 'Jardas corridas', rows: top(['RB', 'FB'], 'rushing_yards') },
    { title: 'Jardas recebidas (WR)', rows: top(['WR'], 'receiving_yards') },
    { title: 'Jardas recebidas (TE)', rows: top(['TE'], 'receiving_yards') },
    { title: 'Sacks', rows: top(null, 'def_sacks'), dec: 1 },
    { title: 'Interceptações (defesa)', rows: top(null, 'def_interceptions') },
    { title: 'Field goals convertidos', rows: top(['K'], 'fg_made') },
  ];

  // Índice experimental (pesos escolhidos por mim, não validados): só QBs titulares.
  const qbs = P.filter(r => r.position === 'QB' && n(r, 'attempts') >= 20 * Math.max(1, n(r, 'games')));
  const feat = qbs.map(r => {
    const g = Math.max(1, n(r, 'games')), rec = records[r.recent_team] ?? [0, 0, 0];
    const gp = rec[0] + rec[1] + rec[2];
    return { r, epa: n(r, 'passing_epa') / g, yds: n(r, 'passing_yards') / g,
      tdint: (n(r, 'passing_tds') - n(r, 'passing_interceptions')) / g, win: gp ? (rec[0] + 0.5 * rec[2]) / gp : 0.5, rec };
  });
  const z = k => { const m = feat.reduce((s, f) => s + f[k], 0) / feat.length;
    const sd = Math.sqrt(feat.reduce((s, f) => s + (f[k] - m) ** 2, 0) / feat.length) || 1; return f => (f[k] - m) / sd; };
  const zs = { epa: z('epa'), yds: z('yds'), tdint: z('tdint'), win: z('win') };
  const scored = feat.map(f => ({
    name: f.r.player_display_name, team: f.r.recent_team, yards: n(f.r, 'passing_yards'),
    tds: n(f.r, 'passing_tds'), ints: n(f.r, 'passing_interceptions'), record: f.rec[0] + '-' + f.rec[1],
    score: 0.35 * zs.epa(f) + 0.2 * zs.yds(f) + 0.2 * zs.tdint(f) + 0.25 * zs.win(f),
  })).sort((a, b) => b.score - a.score);
  const mvp = scored.slice(0, 5);
  const fmt = x => Number(x).toLocaleString('pt-BR');
  const candidates = [
    ...scored.slice(0, 10).map(p => ({ name: p.name, team: p.team, pos: 'QB',
      sub: `${fmt(p.yards)} jds · ${p.tds} TD · ${p.ints} INT · ${p.record}`, v: p.score.toFixed(1) })),
    ...top(['RB', 'FB'], 'rushing_yards', 3).map(p => ({ name: p.name, team: p.team, pos: p.pos, sub: `${fmt(p.value)} jds corridas`, v: '' })),
    ...top(['WR'], 'receiving_yards', 3).map(p => ({ name: p.name, team: p.team, pos: p.pos, sub: `${fmt(p.value)} jds recebidas`, v: '' })),
  ];
  return { cats, mvp, candidates, teams: [...new Set(P.map(r => r.recent_team))] };
}
