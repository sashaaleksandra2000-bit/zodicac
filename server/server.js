// server/server.js
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";

import { loadCardsFromPublic } from "./cards_loader.js";
import { GameState } from "./game.js";
import { runBotIfNeeded } from "./bot.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const publicDir = path.join(__dirname, "..", "public");
app.use(express.static(publicDir));

// грузим карты из public/assets/cards
const deckCards = loadCardsFromPublic(publicDir);

const rooms = new Map(); // roomId -> GameState

function makeRoomId() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function emitState(game) {
  for (const p of game.players) {
    if (!p.socketId) continue;
    const socket = io.sockets.sockets.get(p.socketId);
    if (!socket) continue;
    socket.emit("state", game.getPublicState(p.id));
  }
}

function sendError(socket, message) {
  socket.emit("error_msg", { message });
}

io.on("connection", (socket) => {
  socket.on("create_bot_room", ({ name, level }) => {
    const roomId = makeRoomId();
    const game = new GameState({ roomId, mode: "BOT", level, deckCards });
    rooms.set(roomId, game);

    game.players[0].name = name || "Игрок P1";
    game.players[0].socketId = socket.id;

    socket.join(roomId);
    socket.emit("room_joined", { roomId, playerId: "P1", mode: "BOT" });
    emitState(game);
  });

  socket.on("create_pvp_room", ({ name, level }) => {
    const roomId = makeRoomId();
    const game = new GameState({ roomId, mode: "PVP", level, deckCards });
    rooms.set(roomId, game);

    game.players[0].name = name || "Игрок P1";
    game.players[0].socketId = socket.id;

    socket.join(roomId);
    socket.emit("room_joined", { roomId, playerId: "P1", mode: "PVP" });
    emitState(game);
  });

  socket.on("join_room", ({ roomId, name }) => {
    const game = rooms.get(roomId);
    if (!game) return sendError(socket, "Комната не найдена.");

    const p2 = game.players.find((p) => p.id === "P2");
    if (p2.socketId) return sendError(socket, "Комната уже заполнена.");

    p2.name = name || "Игрок P2";
    p2.socketId = socket.id;

    socket.join(roomId);
    socket.emit("room_joined", { roomId, playerId: "P2", mode: "PVP" });
    emitState(game);
  });

  // Шаг 1: сыграть карту из руки
  socket.on("playHand", ({ roomId, playerId, handCardId, tableCardId }) => {
    const game = rooms.get(roomId);
    if (!game) return sendError(socket, "Комната не найдена.");

    try {
      game.playHand({ playerId, handCardId, tableCardId: tableCardId ?? null });
      emitState(game);

      // бот ходит только когда его очередь
      runBotIfNeeded(game);
      emitState(game);
    } catch (e) {
      sendError(socket, e?.message || "Ошибка хода.");
      emitState(game);
    }
  });

  // Шаг 2: клик по колоде (добор)
  socket.on("draw", ({ roomId, playerId }) => {
    const game = rooms.get(roomId);
    if (!game) return sendError(socket, "Комната не найдена.");

    try {
      game.drawFromDeck({ playerId });
      emitState(game);

      runBotIfNeeded(game);
      emitState(game);
    } catch (e) {
      sendError(socket, e?.message || "Ошибка добора.");
      emitState(game);
    }
  });

  // Выбор совпадения при доборе (если 2+ совпадений)
  socket.on("chooseDraw", ({ roomId, playerId, tableCardId }) => {
    const game = rooms.get(roomId);
    if (!game) return sendError(socket, "Комната не найдена.");

    try {
      game.chooseDrawMatch({ playerId, tableCardId });
      emitState(game);

      runBotIfNeeded(game);
      emitState(game);
    } catch (e) {
      sendError(socket, e?.message || "Ошибка выбора.");
      emitState(game);
    }
  });

  socket.on("declarePrompt", ({ roomId, playerId }) => {
    const game = rooms.get(roomId);
    if (!game) return sendError(socket, "Комната не найдена.");

    try {
      game.requestDeclarePrompt({ playerId });
      emitState(game);
    } catch (e) {
      sendError(socket, e?.message || "Ошибка объявления.");
      emitState(game);
    }
  });

  socket.on("declareRespond", ({ roomId, playerId, accept }) => {
    const game = rooms.get(roomId);
    if (!game) return sendError(socket, "Комната не найдена.");

    try {
      game.respondDeclarePrompt({ playerId, accept: !!accept });
      emitState(game);

      runBotIfNeeded(game);
      emitState(game);
    } catch (e) {
      sendError(socket, e?.message || "Ошибка объявления.");
      emitState(game);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
