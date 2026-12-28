import { loadGames, DIVISIONS } from './data.js';
import { buildRatings, gameProb, DEFAULTS } from './elo.js';
import { simulate } from './sim.js';
import { loadLeaders } from './leaders.js';

export const SEASON = 2026, FIRST_SEASON = 1999, N_SIMS = 10000;

export async function compute() {
  const games = await loadGames(FIRST_SEASON);
  const { ratings, records } = buildRatings(games, SEASON);
  const remaining = games.filter(g => g.season === SEASON && g.homeScore === null);
  const stats = simulate(remaining, ratings, records, N_SIMS);
  const playoffs = Object.entries(stats).map(([team, s]) => ({
    team, ...s,
    conf: DIVISIONS[team][0], div: DIVISIONS[team][1],
    record: (records[team] ?? [0, 0, 0]).join('-'),
    elo: Math.round(ratings[team] * 10) / 10,
    schedule: games.filter(g => g.season === SEASON && (g.home === team || g.away === team)).map(g => {
      const home = g.home === team;
      const ph = gameProb(ratings, g), p = home ? ph : 1 - ph;
      const played = g.homeScore !== null;
      let result = null, score = null;
      if (played) {
        const mine = home ? g.homeScore : g.awayScore, theirs = home ? g.awayScore : g.homeScore;
        result = mine > theirs ? 'W' : mine < theirs ? 'L' : 'T'; score = mine + '-' + theirs;
      }
      return { week: g.week, date: g.date, opp: home ? g.away : g.home, home, played, result, score, win_prob: Math.round(p * 1000) / 1000 };
    }),
  })).sort((a, b) => a.conf.localeCompare(b.conf) || b.playoffs - a.playoffs);
  const nextWeek = Math.min(...remaining.map(g => g.week));
  const upcoming = remaining.filter(g => g.week === nextWeek).map(g => ({
    week: g.week, date: g.date, home: g.home, away: g.away,
    home_win_prob: Math.round(gameProb(ratings, g) * 1000) / 1000,
  }));
  const leaders = await loadLeaders(SEASON, records).catch(e => { console.error('leaders:', e.message); return null; });
  return {
    leaders,
    status: { updated: new Date().toISOString(), error: null, season: SEASON, sims: N_SIMS, hfa: DEFAULTS.HFA, scale: DEFAULTS.SCALE },
    playoffs, upcoming,
    ratings: Object.entries(ratings).map(([team, e]) => ({ team, elo: Math.round(e * 10) / 10 })).sort((a, b) => b.elo - a.elo),
  };
}
