// server/game.js
export const ZODIAC = [
  "Aries","Taurus","Gemini","Cancer","Leo","Virgo",
  "Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"
];

// Стихии (пример: классика)
export const ELEMENT_BY_SIGN = {
  Aries: "Fire", Leo: "Fire", Sagittarius: "Fire",
  Taurus: "Earth", Virgo: "Earth", Capricorn: "Earth",
  Gemini: "Air", Libra: "Air", Aquarius: "Air",
  Cancer: "Water", Scorpio: "Water", Pisces: "Water"
};

// Фигуры (пример: чтобы прототип работал — можно поменять под твой дизайн)
export const SHAPE_BY_SIGN = {
  Aries: "Triangle", Leo: "Pentagon", Sagittarius: "Square",
  Taurus: "Triangle", Virgo: "Square", Capricorn: "Triangle",
  Gemini: "Pentagon", Libra: "Pentagon", Aquarius: "Pentagon",
  Cancer: "Square", Scorpio: "Pentagon", Pisces: "Square"
};

// “Чародейки”: 5 особых карт (в прототипе — привязка к знакам; поменяешь как нужно)
export const SORCERESS_SIGNS = new Set(["Aries","Taurus","Gemini","Capricorn","Pisces"]);

// Очки коллекций — поставил разумные значения-заглушки. Ты скажешь — заменим.
export const COLLECTION_SCORES = {
  Simple10: 40,
  Water3: 70,
  Fire3: 70,
  Air3: 70,
  Earth3: 70,
  Triangle3: 50,
  Square3: 40,
  Square4: 80,
  Pentagon3: 50,
  Pentagon4: 60,
  Pentagon5: 70,
  Sorceress3: 60,
  Sorceress4: 70,
  Sorceress5: 80
};

export function makeDeck() {
  // 48 карт: 12 знаков * 4 штуки
  // Тип карты: обычная/коллекционная — пока не разделяем физически,
  // потому что “коллекционность” у тебя определяется метками (стихия/фигура/чародейки).
  // Но поле есть: rarity/type.
  const deck = [];
  let id = 1;
  for (const sign of ZODIAC) {
    for (let i = 0; i < 4; i++) {
      deck.push({
        id: id++,
        sign,
        element: ELEMENT_BY_SIGN[sign],
        shape: SHAPE_BY_SIGN[sign],
        isSorceress: SORCERESS_SIGNS.has(sign),
        // path для клиента (можешь использовать свои имена файлов)
        img: `assets/cards/${sign.toLowerCase()}_${i+1}.png`
      });
    }
  }
  return deck;
}

export function shuffle(arr) {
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
  const idx = list.findIndex(c => c.id === cardId);
  if (idx === -1) return null;
  return list.splice(idx, 1)[0];
}

function findAnyMatchBySign(hand, sign) {
  return hand.find(c => c.sign === sign) || null;
}

function countBy(list, keyFn) {
  const m = new Map();
  for (const it of list) {
    const k = keyFn(it);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}

// Проверка “собрана ли коллекция” по текущим парам игрока.
// Пары: каждая пара = 2 карты одного знака. Мы храним пары как список карт (всё, что игрок “забрал”).
export function computeCollections(capturedCards) {
  // capturedCards — карты, которые игрок забрал с поля как пары (или иным способом)
  const bySign = countBy(capturedCards, c => c.sign);
  const pairsCount = Array.from(bySign.values()).reduce((acc, n) => acc + Math.floor(n / 2), 0);

  const collected = {
    // “10 простых карт” — в прототипе считаем как 10 “парных карт” (то есть 10 карт? или 10 простых карт?)
    // По твоему описанию: "10 простых карт" = коллекция из 10 карт.
    // Но так как “забор” идёт парами, естественнее считать по числу ЗАБРАННЫХ карт.
    // Я считаю по количеству capturedCards.
    Simple10: capturedCards.length >= 10
  };

  // Стихии: “три карты отмеченных стихией”. Считаем среди capturedCards.
  const byElement = countBy(capturedCards, c => c.element);
  collected.Water3 = (byElement.get("Water") || 0) >= 3;
  collected.Fire3  = (byElement.get("Fire") || 0) >= 3;
  collected.Air3   = (byElement.get("Air") || 0) >= 3;
  collected.Earth3 = (byElement.get("Earth") || 0) >= 3;

  // Фигуры
  const byShape = countBy(capturedCards, c => c.shape);
  collected.Triangle3 = (byShape.get("Triangle") || 0) >= 3;

  const squareCount = byShape.get("Square") || 0;
  collected.Square3 = squareCount >= 3;
  collected.Square4 = squareCount >= 4;

  const pentCount = byShape.get("Pentagon") || 0;
  collected.Pentagon3 = pentCount >= 3;
  collected.Pentagon4 = pentCount >= 4;
  collected.Pentagon5 = pentCount >= 5;

  // Чародейки (5 особых карт)
  const sorcCount = capturedCards.filter(c => c.isSorceress).length;
  collected.Sorceress3 = sorcCount >= 3;
  collected.Sorceress4 = sorcCount >= 4;
  collected.Sorceress5 = sorcCount >= 5;

  // Дополнительно отдаём счётчики (удобно для звёздочек)
  return {
    collected,
    counts: {
      capturedCards: capturedCards.length,
      pairsCount,
      byElement: Object.fromEntries(byElement),
      byShape: Object.fromEntries(byShape),
      sorcCount
    }
  };
}

export function computeScoreFromDeclared(declared) {
  // declared = { Simple10:true, Water3:true, ... } — только то, что игрок ОБЪЯВИЛ
  let score = 0;

  if (declared.Simple10) score += COLLECTION_SCORES.Simple10;
  if (declared.Water3) score += COLLECTION_SCORES.Water3;
  if (declared.Fire3) score += COLLECTION_SCORES.Fire3;
  if (declared.Air3) score += COLLECTION_SCORES.Air3;
  if (declared.Earth3) score += COLLECTION_SCORES.Earth3;
  if (declared.Triangle3) score += COLLECTION_SCORES.Triangle3;

  // Square: объявляется при 3 или 4
  if (declared.Square4) score += COLLECTION_SCORES.Square4;
  else if (declared.Square3) score += COLLECTION_SCORES.Square3;

  // Pentagon: 3/4/5
  if (declared.Pentagon5) score += COLLECTION_SCORES.Pentagon5;
  else if (declared.Pentagon4) score += COLLECTION_SCORES.Pentagon4;
  else if (declared.Pentagon3) score += COLLECTION_SCORES.Pentagon3;

  // Sorceress: 3/4/5
  if (declared.Sorceress5) score += COLLECTION_SCORES.Sorceress5;
  else if (declared.Sorceress4) score += COLLECTION_SCORES.Sorceress4;
  else if (declared.Sorceress3) score += COLLECTION_SCORES.Sorceress3;

  return score;
}

export class GameState {
  constructor({ roomId, mode }) {
    this.roomId = roomId;
    this.mode = mode; // "BOT" | "PVP"
    this.round = 1;

    this.players = [
      { id: "P1", name: "Игрок 1", socketId: null },
      { id: "P2", name: mode === "BOT" ? "Бот" : "Игрок 2", socketId: null }
    ];

    this.deck = shuffle(makeDeck());
    this.table = [];      // открытые карты на поле
    this.hands = { P1: [], P2: [] };
    this.captured = { P1: [], P2: [] }; // “забранные” карты (пары)
    this.declared = { P1: {}, P2: {} }; // объявленные коллекции
    this.scores = { P1: 0, P2: 0 };

    this.turn = "P1";
    this.phase = "PLAY"; // PLAY | OFFER_DECLARE | ROUND_END | MATCH_END

    this.pendingOffer = null; // { from:"P1", to:"P2", offeredCollections:{...} }

    this.dealNewRound();
  }

  dealNewRound() {
    this.phase = "PLAY";
    this.pendingOffer = null;

    // если колода мала — заканчиваем матч
    // (в твоих правилах может быть иначе; пока так)
    if (this.deck.length < 1) {
      this.phase = "MATCH_END";
      return;
    }

    // руки по 10
    this.hands.P1 = [];
    this.hands.P2 = [];

    for (let i = 0; i < 10; i++) {
      const c1 = takeTop(this.deck); if (c1) this.hands.P1.push(c1);
      const c2 = takeTop(this.deck); if (c2) this.hands.P2.push(c2);
    }

    // 8 открытых на стол
    this.table = [];
    for (let i = 0; i < 8; i++) {
      const c = takeTop(this.deck);
      if (c) this.table.push(c);
    }

    // кто ходит: по умолчанию P1
    this.turn = "P1";
    this.round += 1;
  }

  getPublicState(forPlayerId) {
    // скрываем руку оппонента
    const enemy = forPlayerId === "P1" ? "P2" : "P1";
    const p1View = forPlayerId === "P1";

    const collectionsP1 = computeCollections(this.captured.P1);
    const collectionsP2 = computeCollections(this.captured.P2);

    return {
      roomId: this.roomId,
      mode: this.mode,
      round: this.round,
      phase: this.phase,
      turn: this.turn,
      deckCount: this.deck.length,
      table: this.table,
      you: forPlayerId,
      hands: {
        P1: p1View ? this.hands.P1 : this.hands.P1.map(() => ({ hidden: true })),
        P2: p1View ? this.hands.P2.map(() => ({ hidden: true })) : this.hands.P2
      },
      capturedCounts: {
        P1: this.captured.P1.length,
        P2: this.captured.P2.length
      },
      collections: {
        P1: {
          computed: collectionsP1,
          declared: this.declared.P1
        },
        P2: {
          computed: collectionsP2,
          declared: this.declared.P2
        }
      },
      scores: this.scores,
      pendingOffer: this.pendingOffer
    };
  }

  // Игрок выбирает карту из руки и:
  // - либо забирает совпадающую карту со стола (пара)
  // - либо кладёт карту на стол
  playerActionPlay({ playerId, handCardId, tableCardIdOrNull }) {
    if (this.phase !== "PLAY") throw new Error("Сейчас нельзя ходить.");
    if (this.turn !== playerId) throw new Error("Не твой ход.");

    const hand = this.hands[playerId];
    const card = removeById(hand, handCardId);
    if (!card) throw new Error("Карты нет в руке.");

    // Если выбрали tableCardId — пытаемся забрать пару
    if (tableCardIdOrNull != null) {
      const tableCard = removeById(this.table, tableCardIdOrNull);
      if (!tableCard) throw new Error("Карты нет на столе.");
      if (tableCard.sign !== card.sign) {
        // откат: вернуть карты обратно
        hand.push(card);
        this.table.push(tableCard);
        throw new Error("Нельзя забрать: знак не совпадает.");
      }
      // забрали пару
      this.captured[playerId].push(card, tableCard);
    } else {
      // просто положили карту на стол
      this.table.push(card);
    }

    // обязательный добор 1 карты, и если совпадает — обязательный забор пары
    this.drawStep(playerId);

    // проверяем “карты закончились” => новый раунд / ничья раунда если никто не объявлял
    this.checkRoundEndConditions();

    // передача хода
    this.turn = (playerId === "P1") ? "P2" : "P1";
  }

  drawStep(playerId) {
    const drawn = takeTop(this.deck);
    if (!drawn) return;

    // если есть совпадение на столе — обязаны забрать пару
    const match = this.table.find(c => c.sign === drawn.sign);
    if (match) {
      removeById(this.table, match.id);
      this.captured[playerId].push(drawn, match);
    } else {
      // иначе кладём открытую на стол
      this.table.push(drawn);
    }
  }

  checkRoundEndConditions() {
    const p1Empty = this.hands.P1.length === 0;
    const p2Empty = this.hands.P2.length === 0;

    if (p1Empty || p2Empty) {
      // Если никто не объявил коллекцию в этом раунде — раунд “ничья” (по твоему описанию).
      // Мы трактуем так: если за раунд не было НИ ОДНОГО успешного объявления.
      // Для простоты: если declared обоих пусты — ничья раунда.
      const anyDeclared = Object.keys(this.declared.P1).length > 0 || Object.keys(this.declared.P2).length > 0;

      this.phase = "ROUND_END";

      if (!anyDeclared) {
        // ничья раунда — очки не меняем
      } else {
        // если объявляли — очки уже начислены при объявлении
      }

      // старт нового раунда
      this.dealNewRound();
    }
  }

  // Игрок инициирует предложение “объявить коллекцию”
  // Сервер формирует список доступных коллекций по computed-статусу, которых еще нет в declared.
  offerDeclare(playerId) {
    if (this.phase !== "PLAY") throw new Error("Сейчас нельзя объявлять коллекции.");
    // Можно разрешить объявлять не только в свой ход — но пока так проще:
    if (this.turn !== playerId) throw new Error("Объявлять можно только в свой ход.");

    const computed = computeCollections(this.captured[playerId]).collected;
    const already = this.declared[playerId];

    // предлагаем только то, что реально собрано и ещё не объявлено
    const offer = {};
    for (const [k, v] of Object.entries(computed)) {
      if (v && !already[k]) offer[k] = true;
    }

    if (Object.keys(offer).length === 0) {
      throw new Error("Нет коллекций, которые можно объявить сейчас.");
    }

    const enemy = (playerId === "P1") ? "P2" : "P1";
    this.phase = "OFFER_DECLARE";
    this.pendingOffer = { from: playerId, to: enemy, offeredCollections: offer };
  }

  respondToOffer(responderId, accept) {
    if (this.phase !== "OFFER_DECLARE" || !this.pendingOffer) throw new Error("Нет активного предложения.");
    if (this.pendingOffer.to !== responderId) throw new Error("Предложение не тебе.");

    if (accept) {
      const from = this.pendingOffer.from;
      // фиксируем объявленные коллекции
      this.declared[from] = { ...this.declared[from], ...this.pendingOffer.offeredCollections };

      // начисляем очки
      const gained = computeScoreFromDeclared(this.pendingOffer.offeredCollections);
      this.scores[from] += gained;

      // раунд завершается
      this.phase = "ROUND_END";
      this.pendingOffer = null;

      // новый раунд
      this.dealNewRound();
    } else {
      // отказ — игра продолжается
      this.phase = "PLAY";
      this.pendingOffer = null;
    }
  }
}
