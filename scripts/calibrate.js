// Calibração do Elo por validação "walk-forward": cada jogo é previsto ANTES de atualizar os ratings.
//   node scripts/calibrate.js
// Ajuste em 2005-2019, teste em 2020-2025 (parâmetros fixos), e confere nos jogos de 2026 já disputados.
import { writeFile } from 'node:fs/promises';
import { loadGames } from '../src/data.js';
import { buildRatings, DEFAULTS } from '../src/elo.js';

const games = await loadGames(1999);
const TUNE = [2005, 2019], TEST = [2020, 2025], LIVE = [2026, 2026];

function evaluate(p, [from, to], bins = null) {
  let n = 0, ll = 0, br = 0, hit = 0, nt = 0;
  buildRatings(games, -1, p, (g, prob) => {
    if (g.season < from || g.season > to) return;
    const y = g.homeScore > g.awayScore ? 1 : g.homeScore < g.awayScore ? 0.5 * 0 : 0.5;
    const yy = g.homeScore > g.awayScore ? 1 : g.homeScore < g.awayScore ? 0 : 0.5;
    const q = Math.min(1 - 1e-6, Math.max(1e-6, prob));
    ll += -(yy * Math.log(q) + (1 - yy) * Math.log(1 - q)); br += (prob - yy) ** 2; n++;
    if (yy !== 0.5) { nt++; if ((prob > 0.5) === (yy === 1)) hit++; }
    if (bins) { const b = Math.min(9, Math.floor(prob * 10)); (bins[b] ??= { n: 0, p: 0, w: 0 }); bins[b].n++; bins[b].p += prob; bins[b].w += yy; }
  });
  return { n, logloss: ll / n, brier: br / n, acc: hit / nt };
}
const fmt = m => `logloss ${m.logloss.toFixed(4)} · brier ${m.brier.toFixed(4)} · acerto ${(m.acc * 100).toFixed(1)}% (${m.n} jogos)`;

// Referências simples
let homeWins = 0, homeN = 0;
for (const g of games) if (g.season >= TUNE[0] && g.season <= TUNE[1] && g.homeScore !== null && g.homeScore !== g.awayScore) { homeN++; if (g.homeScore > g.awayScore) homeWins++; }
const pHome = homeWins / homeN;
const naive = (range) => { let ll = 0, n = 0, hit = 0, nt = 0; for (const g of games) if (g.season >= range[0] && g.season <= range[1] && g.homeScore !== null) { const yy = g.homeScore > g.awayScore ? 1 : g.homeScore < g.awayScore ? 0 : 0.5; ll += -(yy * Math.log(pHome) + (1 - yy) * Math.log(1 - pHome)); n++; if (yy !== 0.5) { nt++; if (yy === 1) hit++; } } return { logloss: ll / n, acc: hit / nt, n }; };

console.log(`Referência "sempre mandante" (taxa de mandante ${(pHome * 100).toFixed(1)}% em ${TUNE.join('-')}):`);
console.log('  teste', naive(TEST).logloss.toFixed(4), 'logloss ·', (naive(TEST).acc * 100).toFixed(1) + '% acerto');
console.log('  moeda (50%): logloss', Math.log(2).toFixed(4));

const old = { ...DEFAULTS, K: 20, HFA: 48, REGRESSION: 1 / 3, MOV: true };
console.log('\nParâmetros ANTERIORES', JSON.stringify(old));
console.log('  ajuste', fmt(evaluate(old, TUNE))); console.log('  teste ', fmt(evaluate(old, TEST)));

// Busca em grade (MOV já foi comparado antes: usar margem de vitória é claramente melhor)
const grid = [];
for (const K of [14, 18, 20, 24, 28, 32])
  for (const HFA of [30, 40, 48, 55])
    for (const REGRESSION of [0.25, 1 / 3, 0.4, 0.5])
      for (const SCALE of [400, 450, 500, 550, 600]) {
        const p = { ...DEFAULTS, K, HFA, REGRESSION, SCALE, MOV: true };
        grid.push({ p, tune: evaluate(p, TUNE) });
      }
grid.sort((a, b) => a.tune.logloss - b.tune.logloss);
console.log(`\n${grid.length} combinações. Melhores 8 por logloss no AJUSTE (e como foram no TESTE):`);
for (const g of grid.slice(0, 8)) {
  const t = evaluate(g.p, TEST);
  console.log(` K=${g.p.K} HFA=${g.p.HFA} REG=${g.p.REGRESSION.toFixed(2)} SCALE=${g.p.SCALE} | ajuste ${g.tune.logloss.toFixed(4)} | teste ${t.logloss.toFixed(4)} ${(t.acc * 100).toFixed(1)}%`);
}
const noMov = evaluate({ ...old, MOV: false, K: 28 }, TUNE);
console.log(`\nSem margem de vitória (K=28): ajuste ${noMov.logloss.toFixed(4)} vs com margem ${evaluate(old, TUNE).logloss.toFixed(4)}`);

console.log('\nMelhor vantagem de mando por período (demais parâmetros anteriores):');
for (const w of [[2005, 2012], [2013, 2019], [2020, 2025]]) {
  let bestH = null;
  for (const HFA of [0, 10, 20, 30, 40, 48, 55, 65]) { const m = evaluate({ ...old, HFA }, w); if (!bestH || m.logloss < bestH.m.logloss) bestH = { HFA, m }; }
  let hw = 0, hn = 0; for (const g of games) if (g.season >= w[0] && g.season <= w[1] && g.homeScore !== null && !g.neutral && g.homeScore !== g.awayScore) { hn++; if (g.homeScore > g.awayScore) hw++; }
  console.log(` ${w.join('-')}: melhor HFA=${bestH.HFA} · mandante vence ${(hw / hn * 100).toFixed(1)}% dos jogos`);
}

const best = grid[0].p;
console.log('\nADOTADO', JSON.stringify(DEFAULTS));
console.log('  ajuste', fmt(evaluate(DEFAULTS, TUNE))); console.log('  teste ', fmt(evaluate(DEFAULTS, TEST))); console.log('  2026  ', fmt(evaluate(DEFAULTS, LIVE)));
console.log('\nMELHOR DO AJUSTE', JSON.stringify(best));
console.log('  ajuste', fmt(evaluate(best, TUNE))); console.log('  teste ', fmt(evaluate(best, TEST))); console.log('  2026  ', fmt(evaluate(best, LIVE)));
console.log('  (anterior em 2026)', fmt(evaluate(old, LIVE)));
const bins = []; evaluate(best, TEST, bins);
console.log('\nConfiabilidade (melhor do ajuste) no teste, previsto vs real:');
bins.forEach((b, i) => b && console.log(` ${i * 10}-${i * 10 + 10}%: previsto ${(b.p / b.n * 100).toFixed(1)}% · real ${(b.w / b.n * 100).toFixed(1)}% · ${b.n} jogos`));
await writeFile(new URL('../calibration.json', import.meta.url), JSON.stringify({ adotado: DEFAULTS, adotado_ajuste: evaluate(DEFAULTS, TUNE), adotado_teste: evaluate(DEFAULTS, TEST), adotado_2026: evaluate(DEFAULTS, LIVE), anterior: { params: old, teste: evaluate(old, TEST), ao_vivo_2026: evaluate(old, LIVE) } }, null, 2));
