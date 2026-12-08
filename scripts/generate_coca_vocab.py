#!/usr/bin/env python3
"""Build shared vocabulary records plus COCA, exam, AWL and AVL libraries."""

from __future__ import annotations

import csv
import hashlib
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "data" / "sources"
COCA_WORDS = SOURCES / "COCA_20000.txt"
COCA_TRANSLATIONS = SOURCES / "COCA_with_translation.txt"
COLLINS = SOURCES / "collins.csv"
US_IPA = SOURCES / "en_US.txt"
AWL_WORDS = SOURCES / "awl_570.txt"
AVL_KEYS = SOURCES / "avl_keys.js"
OUTPUT = ROOT / "src" / "data" / "books.json"

COCA_COLORS = [
    "#d97757",
    "#c8a66e",
    "#a7836c",
    "#8b8177",
    "#b9765d",
    "#c59d74",
    "#978d7e",
    "#ad806a",
    "#c6ab82",
    "#9c8578",
    "#b98f76",
    "#837c73",
    "#c49b72",
    "#a77763",
    "#b3a18a",
]


def load_collins() -> dict[str, dict[str, str]]:
    output: dict[str, dict[str, str]] = {}
    with COLLINS.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            output[row["word"].strip().lower()] = row
    return output


def load_translation_fallback() -> dict[str, str]:
    output: dict[str, str] = {}
    current_word: str | None = None
    definition_lines: list[str] = []

    def commit() -> None:
        nonlocal current_word, definition_lines
        if current_word and definition_lines:
            output[current_word.lower()] = "；".join(
                line for line in definition_lines if line.strip()
            )
        current_word = None
        definition_lines = []

    for raw_line in COCA_TRANSLATIONS.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if line == "————————————————":
            commit()
        elif current_word is None:
            current_word = line
        elif line:
            definition_lines.append(line)
    commit()
    return output


def load_ranked_words() -> list[str]:
    seen: set[str] = set()
    output: list[str] = []
    for raw_line in COCA_WORDS.read_text(encoding="utf-8").splitlines():
        word = raw_line.strip()
        key = word.lower()
        if not word or key in seen:
            continue
        seen.add(key)
        output.append(word)
    return output


def load_us_ipa() -> dict[str, str]:
    output: dict[str, str] = {}
    for raw_line in US_IPA.read_text(encoding="utf-8").splitlines():
        if "\t" not in raw_line:
            continue
        word, pronunciation = raw_line.split("\t", 1)
        primary = learner_us_ipa(pronunciation.split(", /")[0].strip())
        output.setdefault(word.strip().lower(), primary)
    return output


def learner_us_ipa(pronunciation: str) -> str:
    """Convert CMU-derived IPA to a familiar American learner-dictionary style."""
    display = (
        pronunciation.replace("ɹ", "r")
        .replace("ɝ", "ɜr")
        .replace("ɚ", "ər")
        .replace("ɫ", "l")
        .replace("ɡ", "g")
    )
    if len(re.findall(r"[aeiouɑæʌəɛɜɪʊɔɐɞɘɵo]+", display)) <= 1:
        display = display.replace("ˈ", "").replace("ˌ", "")
    return display


def load_avl_words() -> list[str]:
    text = AVL_KEYS.read_text(encoding="utf-8")
    values = re.findall(r"'([^']*)'", text)
    seen: set[str] = set()
    output: list[str] = []
    for value in values:
        key = value.lower()
        if not value or key in seen:
            continue
        seen.add(key)
        output.append(value)
    return output


def lemma_forms(word: str) -> list[str]:
    forms = [word]
    if word.endswith("ies") and len(word) > 4:
        forms.append(f"{word[:-3]}y")
    if word.endswith("es") and len(word) > 4:
        forms.append(word[:-2])
    if word.endswith("s") and len(word) > 3:
        forms.append(word[:-1])
    if word.endswith("ed") and len(word) > 4:
        forms.extend([word[:-2], word[:-1]])
    if word.endswith("ing") and len(word) > 5:
        forms.extend([word[:-3], f"{word[:-3]}e"])
    if word.endswith("ly") and len(word) > 5:
        forms.append(word[:-2])
    return list(dict.fromkeys(forms))


def main() -> None:
    collins = load_collins()
    fallback = load_translation_fallback()
    ranked_words = load_ranked_words()
    us_ipa = load_us_ipa()
    catalog: list[dict] = []
    catalog_by_key: dict[str, dict] = {}

    def lexical_definition(key: str) -> str:
        for form in lemma_forms(key):
            if form in collins:
                return collins[form]["translation"].strip()
            if form in fallback:
                return fallback[form].strip()
        return ""

    def ensure_entry(surface_word: str, preferred_id: str | None = None) -> dict:
        key = surface_word.lower()
        if key in catalog_by_key:
            return catalog_by_key[key]
        lexical = collins.get(key)
        definition = (
            lexical["translation"].strip() if lexical else lexical_definition(key)
        )
        if not definition:
            definition = "释义待补充"
        digest = hashlib.sha1(key.encode("utf-8")).hexdigest()[:8]
        entry = {
            "id": preferred_id or f"ext-{digest}",
            "word": surface_word,
            "phonetic": us_ipa.get(key, ""),
            "definition": definition,
            "tags": lexical["tags"].split() if lexical else [],
        }
        catalog.append(entry)
        catalog_by_key[key] = entry
        return entry

    books: list[dict] = []
    coca_ranks: dict[str, int] = {}

    for band_index in range(15):
        band = ranked_words[band_index * 1000 : (band_index + 1) * 1000]
        if len(band) != 1000:
            raise RuntimeError(f"COCA {band_index + 1}K has only {len(band)} words")
        word_ids = []
        for offset, surface_word in enumerate(band, start=1):
            rank = band_index * 1000 + offset
            entry = ensure_entry(surface_word, f"coca-{band_index + 1}k-{offset}")
            entry["rank"] = rank
            coca_ranks[surface_word.lower()] = rank
            word_ids.append(entry["id"])

        start = band_index * 1000 + 1
        end = (band_index + 1) * 1000
        books.append(
            {
                "id": f"coca-{band_index + 1}k",
                "title": f"COCA {band_index + 1}K",
                "subtitle": f"COCA 词频第 {start:,}–{end:,} 词",
                "eyebrow": f"COCA 第 {band_index + 1} 阶",
                "level": f"{band_index + 1}K",
                "accent": COCA_COLORS[band_index],
                "source": "COCA 20K · US IPA · Collins/ECDICT",
                "wordIds": word_ids,
            }
        )

    exam_specs = [
        ("cet4", "CET-4 四级", "大学英语四级考试范围", "cet4", "#d97757"),
        ("cet6", "CET-6 六级", "大学英语六级考试范围", "cet6", "#b9765d"),
        ("ielts", "IELTS 雅思", "雅思阅读与写作场景词", "ielts", "#c8a66e"),
        ("toefl", "TOEFL 托福", "托福学术场景词汇", "toefl", "#a7836c"),
        ("gre", "GRE", "GRE 高阶词汇", "gre", "#8b8177"),
    ]
    for book_id, title, subtitle, tag, color in exam_specs:
        tagged = [
            row
            for row in collins.values()
            if tag in row["tags"].split()
        ]
        tagged.sort(
            key=lambda row: (
                coca_ranks.get(row["word"].lower(), 10**9),
                row["word"].lower(),
            )
        )
        word_ids = [ensure_entry(row["word"])["id"] for row in tagged]
        books.append(
            {
                "id": book_id,
                "title": title,
                "subtitle": subtitle,
                "eyebrow": "考试场景",
                "level": tag.upper(),
                "accent": color,
                "source": "Collins/ECDICT 考试标签",
                "wordIds": word_ids,
            }
        )

    awl_words = [
        line.strip()
        for line in AWL_WORDS.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    books.append(
        {
            "id": "awl",
            "title": "AWL 学术词表",
            "subtitle": "Academic Word List 570 个学术词目",
            "eyebrow": "学术写作",
            "level": "AWL",
            "accent": "#a77763",
            "source": "Coxhead AWL · Simple Wiktionary",
            "wordIds": [ensure_entry(word)["id"] for word in awl_words],
        }
    )

    avl_words = load_avl_words()
    books.append(
        {
            "id": "avl",
            "title": "AVL 学术词表",
            "subtitle": "Academic Vocabulary List 开放词形",
            "eyebrow": "学术阅读",
            "level": "AVL",
            "accent": "#b98f76",
            "source": "AVL · lpmi-13/avl-api",
            "wordIds": [ensure_entry(word)["id"] for word in avl_words],
        }
    )

    missing_definition = sum(
        1 for entry in catalog if entry["definition"] == "释义待补充"
    )
    OUTPUT.write_text(
        json.dumps(
            {
                "generatedAt": __import__("datetime").datetime.now().astimezone().isoformat(),
                "catalog": catalog,
                "books": books,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + "\n",
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "books": len(books),
                "catalogWords": len(catalog),
                "bookCounts": {book["id"]: len(book["wordIds"]) for book in books},
                "missingDefinitions": missing_definition,
                "missingUsPhonetics": sum(
                    1 for entry in catalog if not entry["phonetic"]
                ),
                "outputBytes": OUTPUT.stat().st_size,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
