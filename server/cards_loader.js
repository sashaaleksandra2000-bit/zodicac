// server/cards_loader.js
import fs from "fs";
import path from "path";

const SIGN_SET = new Set([
  "aries","taurus","gemini","cancer","leo","virgo",
  "libra","scorpio","sagittarius","capricorn","aquarius","pisces"
]);

function toSignCanonical(signLower) {
  const m = {
    aries: "Aries",
    taurus: "Taurus",
    gemini: "Gemini",
    cancer: "Cancer",
    leo: "Leo",
    virgo: "Virgo",
    libra: "Libra",
    scorpio: "Scorpio",
    sagittarius: "Sagittarius",
    capricorn: "Capricorn",
    aquarius: "Aquarius",
    pisces: "Pisces"
  };
  return m[signLower] || null;
}

function normalizeShape(prefixLower) {
  // triple -> triangle, fifth -> pentagon
  if (prefixLower === "triple") return "triangle";
  if (prefixLower === "square") return "square";
  if (prefixLower === "fifth")  return "pentagon";
  return null;
}

export function loadCardsFromPublic(publicDirAbs) {
  const cardsDir = path.join(publicDirAbs, "assets", "cards");
  if (!fs.existsSync(cardsDir)) {
    throw new Error(`Нет папки с картами: ${cardsDir}`);
  }

  const files = fs.readdirSync(cardsDir).filter(f => f.toLowerCase().endsWith(".png"));

  const cards = [];
  let id = 1;

  for (const file of files) {
    const meta = parseCardFilename(file);
    if (!meta) continue;

    cards.push({
      id: id++,
      img: `assets/cards/${file}`,
      file,
      ...meta
    });
  }

  if (cards.length === 0) {
    throw new Error("Не найдено ни одной карты *.png в public/assets/cards");
  }

  const simpleCount = cards.filter(c => c.kind === "simple").length;
  if (simpleCount !== 24) {
    console.warn(`[WARN] Simple-карт найдено ${simpleCount}, ожидается 24.`);
  }

  return cards;
}

/**
 * Поддерживаем имена:
 * simple-virgo-1.png
 * air-aquarius.png
 * earth-Will-capricorn.png (чародейка)
 * triple-aries.png
 * square-cancer.png
 * fifth-scorpio.png
 */
export function parseCardFilename(file) {
  const base = file.replace(/\.png$/i, "");
  const parts = base.split("-").filter(Boolean);
  if (parts.length < 2) return null;

  const prefix = parts[0].toLowerCase();
  const signLower = parts[parts.length - 1].toLowerCase();
  if (!SIGN_SET.has(signLower)) return null;

  const sign = toSignCanonical(signLower);
  if (!sign) return null;

  // simple-virgo-1
  if (prefix === "simple") {
    return {
      sign,
      kind: "simple",
      element: null,
      shape: null,
      isSorceress: false,
      sorceressName: null
    };
  }

  // фигуры: triple/square/fifth
  const shp = normalizeShape(prefix);
  if (shp) {
    return {
      sign,
      kind: "shape",
      element: null,
      shape: shp, // triangle|square|pentagon
      isSorceress: false,
      sorceressName: null
    };
  }

  // стихии: air/fire/water/earth (+ чародейки по имени)
  if (prefix === "air" || prefix === "fire" || prefix === "water" || prefix === "earth") {
    const element = prefix; // air|fire|water|earth

    const isSorceress = parts.length >= 3;
    const sorceressName = isSorceress ? parts.slice(1, -1).join("-") : null;

    return {
      sign,
      kind: "element",
      element,
      shape: null,
      isSorceress,
      sorceressName
    };
  }

  return null;
}
