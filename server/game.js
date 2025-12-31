// server/game.js

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function takeTop(deck) {
  return deck.shift() ?? null;
}

function removeById(list, cardId) {
  const idx = list.findIndex((c) => c && c.id === cardId);
  if (idx === -1) return null;
  return list.splice(idx, 1)[0];
}

function levelToTarget(level) {
  const lv = Math.min(10, Math.max(1, Number(level || 1)));
  if (lv === 10) return 10000;
  return lv * 100;
}

// ⚠️ если у тебя “файл очков” уже настроен — можешь заменить только значения, ключи оставь
export const COLLECTION_SCORES = {
  Simple10: 100,
  Air3: 80,
  Fire3: 80,
  Water3: 80,
  Earth3: 80,
  Triangle3: 120,
  Square3: 90,
  Square4: 150,
  Pentagon3: 110,
  Pentagon4: 160,
  Pentagon5: 220,
  Sorceress3: 200,
  Sorceress4: 260,
  Sorceress5: 350,
};

export function computeCollections(capturedCards) {
  const counts = {
    simpleCount: 0, // прогресс /24 (у тебя всего 24 простых)
    sorcCount: 0,
    elements: { air: 0, fire: 0, water: 0, earth: 0 },
    shapes: { triangle: 0, square: 0, pentagon: 0 },
    collectedSorceressNames: [],
  };

  const sorcNamesSet = new Set();

  for (const c of capturedCards) {
    if (!c) continue;

    if (c.kind === "simple") counts.simpleCount++;

    if (c.element && counts.elements[c.element] != null) counts.elements[c.element]++;

    if (c.shape && counts.shapes[c.shape] != null) counts.shapes[c.shape]++;

    if (c.isSorceress) {
      counts.sorcCount++;
      if (c.sorceressName) sorcNamesSet.add(c.sorceressName);
    }
  }

  counts.collectedSorceressNames = Array.from(sorcNamesSet);

  const collected = {
    Simple10: counts.simpleCount >= 10,

    Air3: counts.elements.air >= 3,
    Fire3: counts.elements.fire >= 3,
    Water3: counts.elements.water >= 3,
    Earth3: counts.elements.earth >= 3,

    Triangle3: counts.shapes.triangle >= 3,

    Square3: counts.shapes.square >= 3,
    Square4: counts.shapes.square >= 4,

    Pentagon3: counts.shapes.pentagon >= 3,
    Pentagon4: counts.shapes.pentagon >= 4,
    Pentagon5: counts.shapes.pentagon >= 5,

    Sorceress3: counts.sorcCount >= 3,
    Sorceress4: counts.sorcCount >= 4,
    Sorceress5: counts.sorcCount >= 5,
  };

  return { collected, counts };
}

export function computeScoreFromDeclared(declared) {
  let score = 0;

  if (declared.Simple10) score += COLLECTION_SCORES.Simple10;

  if (declared.Air3) score += COLLECTION_SCORES.Air3;
  if (declared.Fire3) score += COLLECTION_SCORES.Fire3;
  if (declared.Water3) score += COLLECTION_SCORES.Water3;
  if (declared.Earth3) score += COLLECTION_SCORES.Earth3;

  if (declared.Triangle3) score += COLLECTION_SCORES.Triangle3;

  if (declared.Square4) score += COLLECTION_SCORES.Square4;
  else if (declared.Square3) score += COLLECTION_SCORES.Square3;

  if (declared.Pentagon5) score += COLLECTION_SCORES.Pentagon5;
  else if (declared.Pentagon4) score += COLLECTION_SCORES.Pentagon4;
  else if (declared.Pentagon3) score += COLLECTION_SCORES.Pentagon3;

  if (declared.Sorceress5) score += COLLECTION_SCORES.Sorceress5;
  else if (declared.Sorceress4) score += COLLECTION_SCORES.Sorceress4;
  else if (declared.Sorceress3) score += COLLECTION_SCORES.Sorceress3;

  return score;
}

// 8 слотов вокруг колоды
const TABLE_SLOTS_COUNT = 8;

// чтобы добор/стол всегда работали в “позициях”
function makeEmptyTableSlots() {
  return new Array(TABLE_SLOTS_COUNT).fill(null);
}

function firstEmptySlotIndex(tableSlots) {
  return tableSlots.findIndex((x) => x == null);
}

function findMatchingSlotIndexes(tableSlots, sign) {
  const idxs = [];
  for (let i = 0; i < tableSlots.length; i++) {
    const c = tableSlots[i];
    if (c && c.sign === sign) idxs.push(i);
  }
  return idxs;
}

function removeCardFromTableById(tableSlots, cardId) {
  for (let i = 0; i < tableSlots.length; i++) {
    const c = tableSlots[i];
    if (c && c.id === cardId) {
      tableSlots[i] = null;
      return c;
    }
  }
  return null;
}

function removeCardFromTableBySlot(tableSlots, slotIndex) {
  if (slotIndex < 0 || slotIndex >= tableSlots.length) return null;
  const c = tableSlots[slotIndex];
  tableSlots[slotIndex] = null;
  return c;
}

function normalizeUniqueIds(deckCards) {
  // гарантируем уникальные id даже если в исходнике повторяются
  const used = new Set();
  let n = 1;

  return deckCards.map((c) => {
    const base = String(c.id ?? c.filename ?? c.name ?? "card");
    let id = base;
    while (used.has(id)) {
      id = `${base}__${n++}`;
    }
    used.add(id);
    return { ...c, id };
  });
}

export class GameState {
  constructor({ roomId, mode, level, deckCards }) {
    this.roomId = roomId;
    this.mode = mode; // BOT | PVP

    this.level = Math.min(10, Math.max(1, Number(level || 1)));
    this.targetScore = levelToTarget(this.level);

    this.players = [
      { id: "P1", name: "Игрок P1", socketId: null },
      { id: "P2", name: mode === "BOT" ? "Бот" : "Игрок P2", socketId: null },
    ];

    // колода: 48 карт, все уникальны
    const normalized = normalizeUniqueIds(deckCards.map((c) => ({ ...c })));
    this.deck = shuffle(normalized);

    // стол: 8 фиксированных позиций
    this.tableSlots = makeEmptyTableSlots();

    this.hands = { P1: [], P2: [] };

    this.captured = { P1: [], P2: [] };
    this.declared = { P1: {}, P2: {} };
    this.scores = { P1: 0, P2: 0 };

    this.round = 0;

    this.phase = "PLAY"; // PLAY | DRAW_CHOOSE | DECLARE_PROMPT | MATCH_END
    this.turn = "P1"; // P1 | P2
    this.turnStep = "HAND"; // HAND | DRAW

    this.pendingDrawChoice = null; // { playerId, drawnCard, optionIds:[cardId...], optionSlots:[idx...] }
    this.declarePrompt = null; // { playerId, offeredCollections }

    // “что сейчас произошло” — для UI “карта, которую тянет/кладёт/забирает”
    this.lastActions = { P1: null, P2: null };
    this.actionLog = [];

    this.dealNewRound();
  }

  pushAction(playerId, action) {
    this.lastActions[playerId] = action;
    this.actionLog.push({ t: Date.now(), playerId, ...action });
    if (this.actionLog.length > 12) this.actionLog.shift();
  }

  dealNewRound() {
    // если колода закончилась — конец матча
    if (this.deck.length < 1) {
      this.phase = "MATCH_END";
      return;
    }

    this.round += 1;
    this.phase = "PLAY";
    this.turn = "P1";
    this.turnStep = "HAND";
    this.pendingDrawChoice = null;
    this.declarePrompt = null;

    this.hands.P1 = [];
    this.hands.P2 = [];
    this.tableSlots = makeEmptyTableSlots();

    // раздаём по 10
    for (let i = 0; i < 10; i++) {
      const c1 = takeTop(this.deck);
      if (c1) this.hands.P1.push(c1);
      const c2 = takeTop(this.deck);
      if (c2) this.hands.P2.push(c2);
    }

    // 8 открытых на стол (по слотам)
    for (let i = 0; i < TABLE_SLOTS_COUNT; i++) {
      const c = takeTop(this.deck);
      if (!c) break;
      this.tableSlots[i] = c;
    }

    // слегка перемешаем позиции на столе, чтобы не было “все слева направо”
    const filled = this.tableSlots.filter(Boolean);
    shuffle(filled);
    this.tableSlots = makeEmptyTableSlots();
    for (let i = 0; i < filled.length && i < TABLE_SLOTS_COUNT; i++) {
      this.tableSlots[i] = filled[i];
    }
  }

  // старый список table (на случай если фронт где-то ожидает array)
  get table() {
    return this.tableSlots.filter(Boolean);
  }

  getPublicState(forPlayerId) {
    const p1View = forPlayerId === "P1";

    const c1 = computeCollections(this.captured.P1);
    const c2 = computeCollections(this.captured.P2);

    return {
      roomId: this.roomId,
      mode: this.mode,

      level: this.level,
      targetScore: this.targetScore,

      round: this.round,
      phase: this.phase,
      turn: this.turn,
      turnStep: this.turnStep,

      deckCount: this.deck.length,

      // ✅ новый правильный формат
      tableSlots: this.tableSlots,

      // ✅ совместимость со старым
      table: this.table,

      you: forPlayerId,
      hands: {
        P1: p1View ? this.hands.P1 : this.hands.P1.map(() => ({ hidden: true })),
        P2: p1View ? this.hands.P2.map(() => ({ hidden: true })) : this.hands.P2,
      },

      scores: this.scores,

      collections: {
        P1: {
          computed: c1,
          declared: this.declared.P1,
          collectedSorceressNames: c1.counts.collectedSorceressNames,
        },
        P2: {
          computed: c2,
          declared: this.declared.P2,
          collectedSorceressNames: c2.counts.collectedSorceressNames,
        },
      },

      pendingDrawChoice: this.pendingDrawChoice,
      declarePrompt: this.declarePrompt,

      lastActions: this.lastActions,
      actionLog: this.actionLog,
    };
  }

  ensureTurn(playerId) {
    if (this.phase !== "PLAY" && this.phase !== "DRAW_CHOOSE") throw new Error("Сейчас нельзя ходить.");
    if (this.turn !== playerId) throw new Error("Не твой ход.");
  }

  // Шаг 1: карта из руки (забрать пару или положить)
  // tableCardId: если игрок кликает по совпавшей карте на столе
  playHand({ playerId, handCardId, tableCardId }) {
    this.ensureTurn(playerId);
    if (this.phase !== "PLAY") throw new Error("Сейчас нельзя играть карту из руки.");
    if (this.turnStep !== "HAND") throw new Error("Сначала нужно добрать карту (клик по колоде).");

    const hand = this.hands[playerId];
    const card = removeById(hand, handCardId);
    if (!card) throw new Error("Карты нет в руке.");

    if (tableCardId != null) {
      const tableCard = removeCardFromTableById(this.tableSlots, tableCardId);
      if (!tableCard) {
        hand.push(card);
        throw new Error("Карты нет на столе.");
      }
      if (tableCard.sign !== card.sign) {
        hand.push(card);
        // вернём карту обратно на стол в первый пустой слот, чтобы не потерять
        const e = firstEmptySlotIndex(this.tableSlots);
        if (e !== -1) this.tableSlots[e] = tableCard;
        else {
          // крайне маловероятно (стол был полный, но мы сняли карту) — вернём в тот же слот нельзя, т.к. его не знаем
          // просто игнор, карта не должна пропасть в норме
        }
        throw new Error("Нельзя забрать: знак не совпадает.");
      }

      this.captured[playerId].push(card, tableCard);

      this.pushAction(playerId, {
        type: "HAND_CAPTURE",
        mainCard: card,
        tableCard,
      });
    } else {
      // положить на стол — в первый свободный слот
      const empty = firstEmptySlotIndex(this.tableSlots);
      if (empty === -1) {
        hand.push(card);
        throw new Error("На столе нет свободного места.");
      }
      this.tableSlots[empty] = card;

      this.pushAction(playerId, {
        type: "HAND_PLACE",
        mainCard: card,
      });
    }

    // теперь ждём клик по колоде (вторая часть хода)
    this.turnStep = "DRAW";
  }

  // Шаг 2: клик по колоде (добор)
  drawFromDeck({ playerId }) {
    this.ensureTurn(playerId);
    if (this.phase !== "PLAY") throw new Error("Сейчас нельзя тянуть карту.");
    if (this.turnStep !== "DRAW") throw new Error("Сначала нужно сыграть карту из руки.");

    const drawn = takeTop(this.deck);
    if (!drawn) {
      this.phase = "MATCH_END";
      return;
    }

    // показать всем, что игрок вытянул
    this.pushAction(playerId, {
      type: "DRAW",
      mainCard: drawn,
    });

    const matchSlots = findMatchingSlotIndexes(this.tableSlots, drawn.sign);

    if (matchSlots.length === 0) {
      const empty = firstEmptySlotIndex(this.tableSlots);
      if (empty !== -1) {
        this.tableSlots[empty] = drawn;
        this.pushAction(playerId, {
          type: "DRAW_PLACE",
          mainCard: drawn,
        });
      } else {
        // стол полный — некуда класть (в идеале не должно быть часто)
        this.pushAction(playerId, {
          type: "DRAW_DISCARD_FULL",
          mainCard: drawn,
        });
      }

      this.endTurn();
      return;
    }

    if (matchSlots.length === 1) {
      const tableCard = removeCardFromTableBySlot(this.tableSlots, matchSlots[0]);
      this.captured[playerId].push(drawn, tableCard);

      this.pushAction(playerId, {
        type: "DRAW_CAPTURE",
        mainCard: drawn,
        tableCard,
      });

      this.endTurn();
      return;
    }

    // 2+ совпадений — игрок выбирает, какую забрать
    this.phase = "DRAW_CHOOSE";
    const optionIds = matchSlots
      .map((idx) => this.tableSlots[idx])
      .filter(Boolean)
      .map((c) => c.id);

    this.pendingDrawChoice = {
      playerId,
      drawnCard: drawn,
      optionIds,
      optionSlots: matchSlots,
    };

    this.pushAction(playerId, {
      type: "DRAW_MULTI_CHOICE",
      mainCard: drawn,
    });
  }

  chooseDrawMatch({ playerId, tableCardId }) {
    if (this.phase !== "DRAW_CHOOSE" || !this.pendingDrawChoice) throw new Error("Сейчас нет выбора добора.");
    if (this.pendingDrawChoice.playerId !== playerId) throw new Error("Выбор не твой.");

    const { drawnCard, optionIds } = this.pendingDrawChoice;
    if (!optionIds.includes(tableCardId)) throw new Error("Эту карту нельзя выбрать.");

    const tableCard = removeCardFromTableById(this.tableSlots, tableCardId);
    if (!tableCard) throw new Error("Карты нет на столе.");

    this.captured[playerId].push(drawnCard, tableCard);

    this.pushAction(playerId, { type: "DRAW_CAPTURE_CHOSEN", mainCard: drawnCard, tableCard });

    this.pendingDrawChoice = null;
    this.phase = "PLAY";

    this.endTurn();
  }

  // объявление коллекций — подтверждение ТОЛЬКО игроком (оппонент не влияет)
  requestDeclarePrompt({ playerId }) {
    this.ensureTurn(playerId);
    if (this.phase !== "PLAY") throw new Error("Сейчас нельзя объявлять коллекции.");
    if (this.turnStep !== "HAND") throw new Error("Нельзя объявлять в середине хода. Заверши ход.");

    const computed = computeCollections(this.captured[playerId]).collected;
    const already = this.declared[playerId];

    const offer = {};
    for (const [k, v] of Object.entries(computed)) {
      if (v && !already[k]) offer[k] = true;
    }

    if (Object.keys(offer).length === 0) throw new Error("Нет коллекций, которые можно объявить сейчас.");

    this.phase = "DECLARE_PROMPT";
    this.declarePrompt = { playerId, offeredCollections: offer };
  }

  respondDeclarePrompt({ playerId, accept }) {
    if (this.phase !== "DECLARE_PROMPT" || !this.declarePrompt) throw new Error("Нет активного объявления.");
    if (this.declarePrompt.playerId !== playerId) throw new Error("Это не твоё объявление.");

    if (!accept) {
      this.phase = "PLAY";
      this.declarePrompt = null;
      return;
    }

    const offered = this.declarePrompt.offeredCollections;

    this.declared[playerId] = { ...this.declared[playerId], ...offered };
    const gained = computeScoreFromDeclared(offered);
    this.scores[playerId] += gained;

    this.pushAction(playerId, {
      type: "DECLARE",
      mainCard: null,
      extraCard: { gained, offered },
    });

    this.declarePrompt = null;

    // победа уровня?
    if (this.scores[playerId] >= this.targetScore) {
      this.phase = "MATCH_END";
      return;
    }

    // иначе новый раунд
    this.dealNewRound();
  }

  endTurn() {
    // окончание раунда по пустым рукам
    const p1Empty = this.hands.P1.length === 0;
    const p2Empty = this.hands.P2.length === 0;

    if (p1Empty && p2Empty) {
      // если никто не объявил коллекцию — ничья раунда, просто новый
      this.dealNewRound();
      return;
    }

    this.turn = this.turn === "P1" ? "P2" : "P1";
    this.turnStep = "HAND";
  }
}
