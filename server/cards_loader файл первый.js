// server/cards_loader.js
import fs from "fs";
import path from "path";

const SIGN_SET = new Set([
  "aries","taurus","gemini","cancer","leo","virgo",
  "libra","scorpio","sagittarius","capricorn","aquarius","pisces"
]);

export function loadCardsFromPublic(publicDirAbs) {
  const cardsDir = path.join(publicDirAbs, "assets", "cards");
  const files = fs.readdirSync(cardsDir).filter(f => f.toLowerCase().endsWith(".png"));

  const cards = [];
  let id = 1;

  for (const file of files) {
    const meta = parseCardFilename(file);
    if (!meta) continue;

    cards.push({
      id: id++,
      file,
      img: `assets/cards/${file}`,
      ...meta
    });
  }

  if (cards.length === 0) {
    throw new Error("Не найдено ни одной карты в public/assets/cards");
  }

  return cards;
}

export function parseCardFilename(file) {
  const base = file.replace(/\.png$/i, "");
  const parts = base.split("-").filter(Boolean);

  if (parts.length < 2) return null;

  const prefix = parts[0].toLowerCase();
  const last = parts[parts.length - 1].toLowerCase();

  if (!SIGN_SET.has(last)) {
    // Если вдруг у тебя есть файлы с другими хвостами — их пропускаем
    return null;
  }

  const sign = last;

  // simple-virgo-1
  if (prefix === "simple") {
    return {
      sign,
      kind: "simple",           // для логики “10 простых”
      element: null,
      shape: null,
      isSorceress: false,
      sorceressName: null
    };
  }

  // triple-aries / square-cancer / fifth-scorpio
  if (prefix === "triple" || prefix === "square" || prefix === "fifth") {
    return {
      sign,
      kind: "shape",
      element: null,
      shape: prefix,            // triple|square|fifth
      isSorceress: false,
      sorceressName: null
    };
  }

  // air-*, fire-*, water-*, earth-* (и возможные чародейки внутри)
  if (prefix === "air" || prefix === "fire" || prefix === "water" || prefix === "earth") {
    const element = prefix;
    // если частей 3+ => это чародейка: earth-Will-capricorn / air-Hay-Lin-gemini
    const isSorceress = parts.length >= 3;
    const sorceressName = isSorceress ? parts.slice(1, -1).join("-") : null;

    return {
      sign,
      kind: "element",
      element,                  // air|fire|water|earth
      shape: null,
      isSorceress,
      sorceressName
    };
  }

  // неизвестные префиксы — пропускаем
  return null;
}
