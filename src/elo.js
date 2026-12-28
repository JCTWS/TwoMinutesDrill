// Elo estilo FiveThirtyEight. Valores padrão calibrados com scripts/calibrate.js (ver README).
// HFA 35: compromisso entre o histórico (≈55 em 2005-2019) e os últimos anos (≈20-35). Ver README / scripts/calibrate.js.
export const DEFAULTS = { START: 1500, K: 20, HFA: 35, REGRESSION: 1 / 3, MOV: true, SCALE: 400 };

export const winProb = (eloHome, eloAway, hfa = DEFAULTS.HFA, scale = DEFAULTS.SCALE) =>
  1 / (1 + Math.pow(10, -(eloHome + hfa - eloAway) / scale));

// Probabilidade de o mandante vencer; jogos em campo neutro não recebem vantagem de mando.
export const gameProb = (ratings, g, p = DEFAULTS) =>
  winProb(ratings[g.home], ratings[g.away], g.neutral ? 0 : p.HFA, p.SCALE);

const movMult = (margin, eloDiffWinner) =>
  Math.log(Math.abs(margin) + 1) * 2.2 / (eloDiffWinner * 0.001 + 2.2);

// onGame(g, probMandante) é chamado ANTES de atualizar os ratings (usado na calibração).
export function buildRatings(games, currentSeason, p = DEFAULTS, onGame = null) {
  const ratings = {}, records = {};
  let season = null;
  for (const g of games) {
    if (g.homeScore === null) continue;
    if (g.season !== season) {
      if (season !== null) for (const t in ratings) ratings[t] = p.START + (ratings[t] - p.START) * (1 - p.REGRESSION);
      season = g.season;
    }
    for (const t of [g.home, g.away]) {
      ratings[t] ??= p.START;
      if (season === currentSeason) records[t] ??= [0, 0, 0];
    }
    const eh = ratings[g.home], ea = ratings[g.away], hfa = g.neutral ? 0 : p.HFA;
    const prob = winProb(eh, ea, hfa, p.SCALE), margin = g.homeScore - g.awayScore;
    if (onGame) onGame(g, prob);
    let actual = 0.5, mult = 1;
    if (margin !== 0) {
      actual = margin > 0 ? 1 : 0;
      if (p.MOV) mult = movMult(margin, margin > 0 ? eh + hfa - ea : ea - eh - hfa);
    }
    const delta = p.K * mult * (actual - prob);
    ratings[g.home] = eh + delta; ratings[g.away] = ea - delta;
    if (season === currentSeason) {
      const h = records[g.home], a = records[g.away];
      if (margin > 0) { h[0]++; a[1]++; } else if (margin < 0) { a[0]++; h[1]++; } else { h[2]++; a[2]++; }
    }
  }
  return { ratings, records };
}
