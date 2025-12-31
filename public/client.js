const socket = io();

let roomId = null;
let playerId = null;
let lastState = null;

// выбранная карта из руки
let pickedHandCardId = null;

const el = (id) => document.getElementById(id);

const lobby = el("lobby");
const game = el("game");
const status = el("status");
const hint = el("hint");

const nameInput = el("name");
const roomInput = el("roomId");
const levelSelect = el("level");

const roomLabel = el("roomLabel");
const turnLabel = el("turnLabel");
const stepLabel = el("stepLabel");
const deckLabel = el("deckLabel");
const levelLabel = el("levelLabel");
const targetLabel = el("targetLabel");
const phaseLabel = el("phaseLabel");

const btnBot = el("btnBot");
const btnCreatePvp = el("btnCreatePvp");
const btnJoin = el("btnJoin");

const btnDeclare = el("btnDeclare");
const btnCancelPick = el("btnCancelPick");

const scoreP1 = el("scoreP1");
const scoreP2 = el("scoreP2");

const p1Title = el("p1Title");
const p2Title = el("p2Title");
const panelP1 = el("panelP1");
const panelP2 = el("panelP2");

const handEl = el("hand");
const tableGrid = el("tableGrid");

const actWhoP1 = el("actWhoP1");
const actWhoP2 = el("actWhoP2");
const actCardsP1 = el("actCardsP1");
const actCardsP2 = el("actCardsP2");

function setStatus(msg) { status.textContent = msg || ""; }
function setHint(msg) { hint.textContent = msg || ""; }

function showGameUI() {
  lobby.classList.add("hidden");
  game.classList.remove("hidden");
}

function mkCardNodeSmall(card) {
  const d = document.createElement("div");
  d.className = "mini-card";
  if (!card) return d;

  const img = document.createElement("img");
  img.src = card.img || "assets/card-back.png";
  d.appendChild(img);

  const lab = document.createElement("div");
  lab.className = "lab";
  lab.textContent = card.sign || "";
  d.appendChild(lab);

  return d;
}

function mkHandCardNode(card, isSelected) {
  const d = document.createElement("div");
  d.className = "card" + (isSelected ? " selected" : "");
  const img = document.createElement("img");
  img.src = card.img || "assets/card-back.png";
  d.appendChild(img);

  const label = document.createElement("div");
  label.className = "label";
  label.textContent = card.sign || "";
  d.appendChild(label);

  return d;
}

/* ===========================
   Collection Panel UI
=========================== */

const COLLECTION_LAYOUT = {
  Air3: [
    { x: 58.98, y: 20.15 },
    { x: 64.48, y: 14.05 },
    { x: 86.73, y: 13.00 },
  ],
  Triangle3: [
    { x: 23.09, y: 18.71 },
    { x: 9.74,  y: 30.10 },
    { x: 39.73, y: 29.18 },
  ],
  Fire3: [
    { x: 69.99, y: 27.10 },
    { x: 54.64, y: 37.82 },
    { x: 83.62, y: 37.50 },
  ],
  Square4: [
    { x: 9.15,  y: 42.70 },
    { x: 33.79, y: 40.52 },
    { x: 40.42, y: 50.58 },
    { x: 14.25, y: 52.86 },
  ],
  Water3: [
    { x: 59.24, y: 51.69 },
    { x: 74.60, y: 51.29 },
    { x: 73.29, y: 57.75 },
  ],
  Pentagon5: [
    { x: 12.27, y: 60.55 },
    { x: 33.24, y: 59.14 },
    { x: 44.87, y: 65.50 },
    { x: 28.22, y: 72.85 },
    { x: 10.66, y: 69.00 },
  ],
  Earth3: [
    { x: 60.25, y: 75.45 },
    { x: 71.57, y: 72.19 },
    { x: 83.79, y: 67.74 },
  ],
  SorceressSlots5: [
    { x: 35.53, y: 84.69 },
    { x: 44.87, y: 88.74 },
    { x: 41.30, y: 95.29 },
    { x: 29.76, y: 95.29 },
    { x: 26.19, y: 88.74 },
  ],
  SimpleCountPos: { x: 31.8, y: 11.2 }
};

function progressToStarCounts(counts) {
  return {
    Air3: Math.min(3, counts?.elements?.air ?? 0),
    Fire3: Math.min(3, counts?.elements?.fire ?? 0),
    Water3: Math.min(3, counts?.elements?.water ?? 0),
    Earth3: Math.min(3, counts?.elements?.earth ?? 0),

    Triangle3: Math.min(3, counts?.shapes?.triangle ?? 0),
    Square4: Math.min(4, counts?.shapes?.square ?? 0),
    Pentagon5: Math.min(5, counts?.shapes?.pentagon ?? 0),

    Simple: Math.min(24, counts?.simpleCount ?? 0),
    Sorceress: Math.min(5, counts?.sorcCount ?? 0),
  };
}

function sorceressPortraitUrl(name) {
  return `assets/sorceress/${name}.png`;
}

function buildCollectionPanel(container) {
  container.innerHTML = "";

  const bg = document.createElement("img");
  bg.className = "bg";
  bg.src = "assets/collections_panel.png";
  container.appendChild(bg);

  const simpleEl = document.createElement("div");
  simpleEl.className = "cp-simple-count";
  simpleEl.style.left = COLLECTION_LAYOUT.SimpleCountPos.x + "%";
  simpleEl.style.top  = COLLECTION_LAYOUT.SimpleCountPos.y + "%";
  simpleEl.textContent = "0";
  container.appendChild(simpleEl);

  const stars = [];
  const addStars = (key, points) => {
    points.forEach((p, idx) => {
      const img = document.createElement("img");
      img.className = "cp-star";
      img.src = "assets/star.png";
      img.style.left = p.x + "%";
      img.style.top = p.y + "%";
      img.dataset.key = key;
      img.dataset.idx = String(idx);
      container.appendChild(img);
      stars.push(img);
    });
  };

  addStars("Air3", COLLECTION_LAYOUT.Air3);
  addStars("Triangle3", COLLECTION_LAYOUT.Triangle3);
  addStars("Fire3", COLLECTION_LAYOUT.Fire3);
  addStars("Square4", COLLECTION_LAYOUT.Square4);
  addStars("Water3", COLLECTION_LAYOUT.Water3);
  addStars("Pentagon5", COLLECTION_LAYOUT.Pentagon5);
  addStars("Earth3", COLLECTION_LAYOUT.Earth3);

  const sorcSlots = COLLECTION_LAYOUT.SorceressSlots5.map((p) => {
    const d = document.createElement("div");
    d.className = "cp-sorc";
    d.style.left = p.x + "%";
    d.style.top = p.y + "%";
    container.appendChild(d);
    return d;
  });

  return { simpleEl, stars, sorcSlots };
}

const panelUI = {
  P1: buildCollectionPanel(panelP1),
  P2: buildCollectionPanel(panelP2)
};

function updateCollectionPanel(playerKey, state) {
  const ui = panelUI[playerKey];
  const counts = state.collections[playerKey]?.computed?.counts;
  const prog = progressToStarCounts(counts);

  ui.simpleEl.textContent = String(prog.Simple);

  for (const s of ui.stars) {
    const key = s.dataset.key;
    const idx = Number(s.dataset.idx);
    const onCount = prog[key] ?? 0;
    s.classList.toggle("on", idx < onCount);
  }

  const names = state.collections[playerKey]?.collectedSorceressNames || [];
  for (let i = 0; i < ui.sorcSlots.length; i++) {
    const slot = ui.sorcSlots[i];
    slot.innerHTML = "";
    if (i < names.length) {
      const img = document.createElement("img");
      img.src = sorceressPortraitUrl(names[i]);
      slot.appendChild(img);
      slot.style.opacity = "1";
    } else {
      slot.style.opacity = "0.18";
    }
  }
}

/* ===========================
   Table UI (3x3 with deck center)
=========================== */

const TABLE_SLOT_INDEXES = [0,1,2,3,5,6,7,8];

function renderTable(state) {
  tableGrid.innerHTML = "";

  const myHand = state.hands[state.you] || [];
  const picked = myHand.find(c => c.id === pickedHandCardId) || null;

  // режим выбора при доборе
  const drawChoosing = state.phase === "DRAW_CHOOSE" && state.pendingDrawChoice?.playerId === state.you;
  const drawCard = drawChoosing ? state.pendingDrawChoice.drawnCard : null;

  // совпадения для выбранной карты (HAND step)
  const matchesHand = new Set();
  if (picked) {
    for (const c of state.table) if (c.sign === picked.sign) matchesHand.add(c.id);
  }

  // совпадения для карты добора (DRAW_CHOOSE)
  const matchesDraw = new Set();
  if (drawCard) {
    for (const c of state.table) if (c.sign === drawCard.sign) matchesDraw.add(c.id);
  }

  for (let gridIndex = 0; gridIndex < 9; gridIndex++) {
    const slot = document.createElement("div");
    slot.className = "slot";

    // центр — колода
    if (gridIndex === 4) {
      slot.classList.add("deck");

      const img = document.createElement("img");
      img.src = "assets/card-back.png";
      slot.appendChild(img);

      // клик по колоде доступен только в свой ход, в PLAY, и на шаге DRAW
      const canDraw =
        state.phase === "PLAY" &&
        state.turn === state.you &&
        state.turnStep === "DRAW";

      if (canDraw) {
        slot.classList.add("clickable");
        slot.addEventListener("click", () => {
          socket.emit("draw", { roomId: state.roomId, playerId: state.you });
          setStatus("");
          setHint("");
        });
      }

      tableGrid.appendChild(slot);
      continue;
    }

    const outerSlotIdx = TABLE_SLOT_INDEXES.indexOf(gridIndex);
    const card = (outerSlotIdx >= 0) ? (state.table[outerSlotIdx] || null) : null;

    if (card) {
      const img = document.createElement("img");
      img.src = card.img;
      slot.appendChild(img);

      const label = document.createElement("div");
      label.className = "label";
      label.textContent = card.sign;
      slot.appendChild(label);

      // 1) если сейчас выбор после добора — кликаем по совпадающей карте
      if (drawChoosing && matchesDraw.has(card.id)) {
        slot.classList.add("match");
        slot.addEventListener("click", () => {
          socket.emit("chooseDraw", {
            roomId: state.roomId,
            playerId: state.you,
            tableCardId: card.id
          });
          setStatus("");
          setHint("");
        });
      }

      // 2) если выбранная карта из руки и это совпадение — кликаем чтобы забрать пару
      const canPlayHand =
        picked &&
        state.phase === "PLAY" &&
        state.turn === state.you &&
        state.turnStep === "HAND";

      if (canPlayHand && matchesHand.has(card.id)) {
        slot.classList.add("match");
        slot.addEventListener("click", () => {
          socket.emit("playHand", {
            roomId: state.roomId,
            playerId: state.you,
            handCardId: pickedHandCardId,
            tableCardId: card.id
          });
          pickedHandCardId = null;
          setStatus("");
          setHint("");
        });
      }

    } else {
      // пустой слот
      slot.classList.add("empty");

      const canPlace =
        picked &&
        state.phase === "PLAY" &&
        state.turn === state.you &&
        state.turnStep === "HAND";

      if (canPlace) {
        slot.classList.add("placeable");
        slot.addEventListener("click", () => {
          socket.emit("playHand", {
            roomId: state.roomId,
            playerId: state.you,
            handCardId: pickedHandCardId,
            tableCardId: null
          });
          pickedHandCardId = null;
          setStatus("");
          setHint("");
        });
      }
    }

    tableGrid.appendChild(slot);
  }
}

/* ===========================
   Action panel (what opponent did)
=========================== */

function renderActionPanel(state) {
  actWhoP1.textContent = "P1";
  actWhoP2.textContent = "P2";

  actCardsP1.innerHTML = "";
  actCardsP2.innerHTML = "";

  const a1 = state.lastActions?.P1 || null;
  const a2 = state.lastActions?.P2 || null;

  const renderAct = (container, act) => {
    if (!act) return;

    // main card
    if (act.mainCard) container.appendChild(mkCardNodeSmall(act.mainCard));
    // table card (taken)
    if (act.tableCard) container.appendChild(mkCardNodeSmall(act.tableCard));

    // если это DECLARE — покажем “пустышку” не надо, просто ничего
  };

  renderAct(actCardsP1, a1);
  renderAct(actCardsP2, a2);
}

/* ===========================
   MAIN RENDER
=========================== */

function render(state) {
  lastState = state;

  roomLabel.textContent = state.roomId;
  turnLabel.textContent = state.turn;
  stepLabel.textContent = state.turnStep;
  deckLabel.textContent = String(state.deckCount);

  levelLabel.textContent = String(state.level);
  targetLabel.textContent = String(state.targetScore);

  scoreP1.textContent = String(state.scores.P1);
  scoreP2.textContent = String(state.scores.P2);
  phaseLabel.textContent = state.phase;

  p1Title.textContent = "Игрок P1";
  p2Title.textContent = (state.mode === "BOT") ? "Бот (P2)" : "Игрок P2";

  updateCollectionPanel("P1", state);
  updateCollectionPanel("P2", state);

  renderActionPanel(state);

  // кнопки
  btnDeclare.disabled = !(state.phase === "PLAY" && state.turn === state.you && state.turnStep === "HAND");

  // подсказки
  if (state.phase === "DRAW_CHOOSE" && state.pendingDrawChoice?.playerId === state.you) {
    setHint("Ты вытянула карту, и на столе несколько совпадений. Выбери карту на столе, которую забрать.");
  } else if (state.phase === "PLAY" && state.turn === state.you && state.turnStep === "DRAW") {
    setHint("Шаг 2: кликни по колоде в центре, чтобы вытянуть карту.");
  } else if (pickedHandCardId && state.phase === "PLAY" && state.turn === state.you && state.turnStep === "HAND") {
    setHint("Клик по совпадающей карте на столе — забрать пару. Клик по светящемуся пустому слоту — положить карту.");
  } else {
    setHint("");
  }

  // стол
  renderTable(state);

  // рука
  handEl.innerHTML = "";
  const yourHand = state.hands[state.you] || [];
  yourHand.forEach((c) => {
    const node = mkHandCardNode(c, pickedHandCardId === c.id);
    node.addEventListener("click", () => {
      // выбирать карту можно только в свой ход и на шаге HAND
      if (!(state.phase === "PLAY" && state.turn === state.you && state.turnStep === "HAND")) {
        setStatus("Выбирать карту из руки можно только в свой ход (шаг 1).");
        return;
      }
      pickedHandCardId = c.id;
      setStatus("");
      render(lastState);
    });
    handEl.appendChild(node);
  });
}

/* ===========================
   UI handlers
=========================== */

btnBot.addEventListener("click", () => {
  socket.emit("create_bot_room", {
    name: nameInput.value,
    level: Number(levelSelect.value)
  });
});

btnCreatePvp.addEventListener("click", () => {
  socket.emit("create_pvp_room", {
    name: nameInput.value,
    level: Number(levelSelect.value)
  });
});

btnJoin.addEventListener("click", () => {
  socket.emit("join_room", { roomId: roomInput.value, name: nameInput.value });
});

btnDeclare.addEventListener("click", () => {
  if (!roomId || !playerId) return;
  socket.emit("declarePrompt", { roomId, playerId });
});

btnCancelPick.addEventListener("click", () => {
  pickedHandCardId = null;
  setStatus("");
  setHint("");
  if (lastState) render(lastState);
});

/* ===========================
   socket events
=========================== */

socket.on("room_joined", (data) => {
  roomId = data.roomId;
  playerId = data.playerId;
  showGameUI();
  setStatus(`Подключено. Room: ${roomId}, Player: ${playerId}, Mode: ${data.mode}`);
});

socket.on("state", (state) => {
  render(state);

  // если пришёл prompt объявления — спрашиваем подтверждение у игрока
  if (state.phase === "DECLARE_PROMPT" && state.declarePrompt?.playerId === state.you) {
    const list = Object.keys(state.declarePrompt.offeredCollections).join(", ");
    const ok = confirm(`Объявить коллекции и закончить раунд?\n\n${list}`);
    socket.emit("declareRespond", { roomId: state.roomId, playerId: state.you, accept: ok });
  }
});

socket.on("error_msg", ({ message }) => {
  setStatus(message || "Ошибка.");
});
