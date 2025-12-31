// server/bot.js

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function runBotIfNeeded(game) {
  if (game.mode !== "BOT") return;
  if (game.phase === "MATCH_END") return;

  if (game.turn !== "P2") return;

  // если нужно выбрать карту при доборе
  if (game.phase === "DRAW_CHOOSE" && game.pendingDrawChoice?.playerId === "P2") {
    const id = pickRandom(game.pendingDrawChoice.optionIds);
    game.chooseDrawMatch({ playerId: "P2", tableCardId: id });
    return;
  }

  if (game.phase !== "PLAY") return;

  // ход бота состоит из HAND -> DRAW
  if (game.turnStep === "HAND") {
    const hand = game.hands.P2;
    if (hand.length === 0) return;

    // попробуем забрать пару, если можно
    for (const hc of hand) {
      const matches = game.table.filter(tc => tc.sign === hc.sign);
      if (matches.length > 0) {
        const chosen = pickRandom(matches);
        game.playHand({ playerId: "P2", handCardId: hc.id, tableCardId: chosen.id });
        return;
      }
    }

    // иначе положить (если есть место)
    const any = hand[0];
    try {
      game.playHand({ playerId: "P2", handCardId: any.id, tableCardId: null });
    } catch {
      // если места нет — попробуем всё-таки забрать, или пропустим (крайний случай)
      const hc = hand[0];
      const matches = game.table.filter(tc => tc.sign === hc.sign);
      if (matches.length > 0) {
        game.playHand({ playerId: "P2", handCardId: hc.id, tableCardId: matches[0].id });
      }
    }
    return;
  }

  if (game.turnStep === "DRAW") {
    game.drawFromDeck({ playerId: "P2" });
    return;
  }
}
