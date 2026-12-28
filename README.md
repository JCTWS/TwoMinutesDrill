# Two-Minute Drill (Node.js)

Previsões da NFL: Drill Rating (sistema Elo adaptado; no código, `elo.js`) + simulação Monte Carlo. Sem dependências (Node 18+).

    node server.js        # http://localhost:8000 (atualiza a cada 6h)
    node scripts/snapshot.js snapshot.html   # página única com dados de hoje

Endpoints: /api/status /api/playoffs /api/ratings /api/upcoming

Limitações: desempates simplificados; o Drill Rating ignora lesões/QB; empates ignorados no record final; MVP pendente.

## Novidades (v0.3)
- Palpites: placar acertos-erros da temporada, escolha de semana, compartilhar como imagem (Web Share API; fallback: imagem para segurar/salvar + texto)
- Destaques: favoritos (Elo), calendário restante, líderes por posição, índice experimental de MVP (pesos escolhidos, não validados)
- Dados de jogadores: nflverse stats_player (totais da temporada regular)

## v0.4
- Logos em `public/logos/` (arquivos enviados por você; Cardinals = `AZ.webp`)
- Aba Chaveamento: playoffs interativos (seeds projetados pelo modelo, reseeding no divisional)
- Aba MVP: escolha do seu MVP entre candidatos ou nome livre

## v0.5
- Menu lateral esquerdo com ícones (barra compacta no celular; menu com rótulos em telas largas)
- Logo (cronômetro + bola) em `public/logo.svg` e wordmark em Barlow Condensed (Google Fonts)

## Calibração do modelo (v0.6)
`node scripts/calibrate.js` — validação walk-forward (cada jogo é previsto antes de atualizar o Elo), dados nflverse 1999-2026.
Ajuste em 2005-2019, teste em 2020-2025, conferência nos jogos já disputados de 2026.

Resultados (logloss: menor é melhor; moeda = 0,693):
| Versão | Ajuste 05-19 | Teste 20-25 | 2026 (ao vivo) |
|---|---|---|---|
| Anterior (K20, mando 48) | 0,6250 | 0,6402 | 0,6104 |
| Adotada (K20, mando 35)  | 0,6261 | 0,6384 | 0,6082 |

Achados:
- Usar a margem de vitória é a única escolha que pesa de verdade (logloss 0,6349 sem margem vs 0,6250 com).
- K, regressão à média e escala da probabilidade: diferenças ≤ 0,001 entre as melhores combinações, dentro do ruído. A melhor do ajuste (K24, mando 55, regressão 0,5) ficou PIOR no teste, então não foi adotada.
- A vantagem de mando caiu: mandante vencia ~57% até 2019 e ~53% de 2020 a 2026. Por isso mando 48 → 35 (compromisso; ver README do script). Jogos em campo neutro agora não recebem mando.
- Franquias que mudaram de sigla (OAK, SD, STL) são unificadas; aquecimento do Elo desde 1999.
Limites: acerto ≈ 64-65% por jogo; a confiabilidade no teste mostrou leve excesso de confiança nas faixas extremas (poucos jogos); o modelo ignora lesões e quarterback titular.

## Publicar no GitHub Pages (v0.7)
1. Crie um repositório PÚBLICO vazio no GitHub e suba o CONTEÚDO desta pasta (inclusive a pasta oculta `.github`).
2. Settings → Pages → Source: "GitHub Actions".
3. Aba Actions → "Atualizar site" → Run workflow. O site atualiza sozinho a cada 6 horas.
Se a atualização parar (repositório público sem atividade por 60 dias desliga tarefas agendadas), reative em Actions.
Todo início de temporada: mudar `SEASON` em `src/model.js`.
