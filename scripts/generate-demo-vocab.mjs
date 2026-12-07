import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = "https://raw.githubusercontent.com/cd155/collins-vocabulary/master/lists";

const sources = [
  {
    id: "core",
    file: "collins_5_star.txt",
    title: "核心高频",
    subtitle: "把日常表达说得更自然",
    eyebrow: "建议从这本开始",
    level: "高频",
    accent: "#e8b94f",
    sourceName: "Collins 5 星词",
    offset: 0.02
  },
  {
    id: "growth",
    file: "collins_4_star.txt",
    title: "进阶表达",
    subtitle: "阅读与写作常用词",
    eyebrow: "上一层表达",
    level: "进阶",
    accent: "#cd7358",
    sourceName: "Collins 4 星词",
    offset: 0.08
  },
  {
    id: "reading",
    file: "collins_3_star.txt",
    title: "阅读扩展",
    subtitle: "把阅读中的拦路词收进来",
    eyebrow: "扩大阅读舒适区",
    level: "拓展",
    accent: "#5d8272",
    sourceName: "Collins 3 星词",
    offset: 0.12
  }
];

async function fetchText(url) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }
  throw lastError;
}

function parseWord(line) {
  const [word, phonetic = "", ...definitionParts] = line.split("\t");
  const definition = definitionParts.join(" ").trim();
  if (!/^[a-z]{3,16}$/.test(word)) return null;
  if (!/[\u3400-\u9fff]/.test(definition)) return null;
  if (/人名|地名|商标|网络/.test(definition)) return null;
  return {
    word,
    phonetic: phonetic.trim(),
    definition: definition.replace(/\s+/g, " ")
  };
}

function sampleWords(text, count, offset, usedWords) {
  const candidates = text
    .split(/\r?\n/)
    .map(parseWord)
    .filter(Boolean)
    .filter((entry) => !usedWords.has(entry.word));

  const liked = [];
  const start = Math.floor(candidates.length * offset);
  const available = candidates.slice(start);
  for (let index = 0; index < count; index += 1) {
    const position = Math.min(
      available.length - 1,
      Math.floor(((index + 0.5) * available.length) / count)
    );
    const entry = available[position];
    if (!entry || liked.some((item) => item.word === entry.word)) continue;
    liked.push(entry);
  }

  if (liked.length < count) {
    for (const entry of candidates) {
      if (liked.length >= count) break;
      if (!liked.some((item) => item.word === entry.word)) liked.push(entry);
    }
  }

  liked.forEach((entry) => usedWords.add(entry.word));
  return liked;
}

const usedWords = new Set();
const books = [];

for (const spec of sources) {
  const text = await fetchText(`${BASE}/${spec.file}`);
  const words = sampleWords(text, 100, spec.offset, usedWords).map((entry, index) => ({
    id: `${spec.id}-${index + 1}`,
    ...entry
  }));

  books.push({
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    eyebrow: spec.eyebrow,
    level: spec.level,
    accent: spec.accent,
    source: spec.sourceName,
    words
  });
  console.log(`${spec.title}: ${words.length} words`);
}

await mkdir(path.join(ROOT, "src", "data"), { recursive: true });
await writeFile(
  path.join(ROOT, "src", "data", "books.json"),
  `${JSON.stringify({ generatedAt: new Date().toISOString(), books }, null, 2)}\n`
);
