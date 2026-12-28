// Monte Carlo do restante da temporada regular.
// SIMPLIFICAÇÃO: desempate = sorteio entre times com mesmas vitórias (sem confronto direto etc.).
import { gameProb } from './elo.js';
import { DIVISIONS } from './data.js';

export function simulate(remaining, ratings, records, nSims = 10000) {
  const teams = Object.keys(DIVISIONS).sort();
  const idx = Object.fromEntries(teams.map((t, i) => [t, i]));
  const T = teams.length;
  const base = teams.map(t => { const [w, , tie] = records[t] ?? [0, 0, 0]; return w + 0.5 * tie; });
  const games = remaining.map(g => ({ h: idx[g.home], a: idx[g.away], p: gameProb(ratings, g) }));

  const groups = {}; // conf -> divisão -> índices
  teams.forEach((t, i) => { const [c, d] = DIVISIONS[t]; ((groups[c] ??= {})[d] ??= []).push(i); });

  const st = teams.map(() => ({ playoffs: 0, division: 0, bye: 0, sumWins: 0, dist: new Array(18).fill(0) }));
  const wins = new Float64Array(T), jit = new Float64Array(T);

  for (let s = 0; s < nSims; s++) {
    wins.set(base);
    for (const g of games) { if (Math.random() < g.p) wins[g.h]++; else wins[g.a]++; }
    for (let i = 0; i < T; i++) {
      st[i].sumWins += wins[i];
      st[i].dist[Math.min(17, Math.floor(wins[i]))]++;
      jit[i] = wins[i] + Math.random() * 0.01;
    }
    for (const conf of Object.keys(groups)) {
      const winners = [];
      for (const members of Object.values(groups[conf])) {
        let best = members[0];
        for (const m of members) if (jit[m] > jit[best]) best = m;
        winners.push(best); st[best].division++; st[best].playoffs++;
      }
      winners.sort((x, y) => jit[y] - jit[x]);
      st[winners[0]].bye++;
      const isWinner = new Set(winners);
      const rest = Object.values(groups[conf]).flat().filter(i => !isWinner.has(i)).sort((x, y) => jit[y] - jit[x]);
      for (let k = 0; k < 3; k++) st[rest[k]].playoffs++;
    }
  }
  const out = {};
  teams.forEach((t, i) => {
    const s = st[i];
    out[t] = {
      playoffs: s.playoffs / nSims, division: s.division / nSims, bye: s.bye / nSims,
      wins_avg: s.sumWins / nSims, dist: s.dist.map(c => Math.round((c / nSims) * 1e4) / 1e4),
    };
  });
  return out;
}
