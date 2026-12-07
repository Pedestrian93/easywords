#!/usr/bin/env python3
"""Build 1K–15K COCA frequency bands from the checked-in source snapshots."""

from __future__ import annotations

import csv
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
COCA_WORDS = ROOT / "data" / "sources" / "COCA_20000.txt"
COCA_TRANSLATIONS = ROOT / "data" / "sources" / "COCA_with_translation.txt"
COLLINS = ROOT / "data" / "sources" / "collins.csv"
OUTPUT = ROOT / "src" / "data" / "books.json"

COLORS = [
    "#e8b94f",
    "#cd7358",
    "#5d8272",
    "#b99055",
    "#728f9e",
    "#b57c83",
    "#879566",
    "#c29362",
    "#6f8b75",
    "#a17e9a",
    "#8e9d79",
    "#c77b5c",
    "#65868c",
    "#ad8a51",
    "#7a8872",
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


def main() -> None:
    collins = load_collins()
    fallback = load_translation_fallback()
    ranked_words = load_ranked_words()
    books = []
    missing_definitions: list[str] = []

    for band_index in range(15):
        band = ranked_words[band_index * 1000 : (band_index + 1) * 1000]
        if len(band) != 1000:
            raise RuntimeError(f"COCA {band_index + 1}K has only {len(band)} words")

        words = []
        for offset, surface_word in enumerate(band, start=1):
            key = surface_word.lower()
            lexical = collins.get(key)
            definition = (
                lexical["translation"].strip()
                if lexical
                else fallback.get(key, "").strip()
            )
            if not definition:
                definition = "释义待补充"
                missing_definitions.append(surface_word)
            words.append(
                {
                    "id": f"coca-{band_index + 1}k-{offset}",
                    "word": surface_word,
                    "phonetic": lexical["phonetic"].strip() if lexical else "",
                    "definition": definition,
                    "rank": band_index * 1000 + offset,
                }
            )

        start = band_index * 1000 + 1
        end = (band_index + 1) * 1000
        books.append(
            {
                "id": f"coca-{band_index + 1}k",
                "title": f"COCA {band_index + 1}K",
                "subtitle": f"COCA 词频第 {start:,}–{end:,} 词",
                "eyebrow": f"COCA 第 {band_index + 1} 阶",
                "level": f"{band_index + 1}K",
                "accent": COLORS[band_index],
                "source": "COCA 20K · Collins/ECDICT",
                "rankStart": start,
                "rankEnd": end,
                "words": words,
            }
        )

    OUTPUT.write_text(
        json.dumps(
            {
                "generatedAt": __import__("datetime").datetime.now().astimezone().isoformat(),
                "wordsPerBook": 1000,
                "bands": 15,
                "missingDefinitions": missing_definitions,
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
                "bands": len(books),
                "wordsPerBand": [len(book["words"]) for book in books],
                "first": [book["words"][0]["word"] for book in books],
                "last": [book["words"][-1]["word"] for book in books],
                "missingDefinitions": len(missing_definitions),
                "outputBytes": OUTPUT.stat().st_size,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
