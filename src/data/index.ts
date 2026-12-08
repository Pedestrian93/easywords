import rawData from "./books.json";
import type { Book } from "../types";

interface RawBook extends Omit<Book, "words"> {
  wordIds: string[];
}

const catalog = rawData.catalog as Book["words"];
const catalogMap = new Map(catalog.map((word) => [word.id, word]));

export const books = (rawData.books as RawBook[]).map(({ wordIds, ...meta }) => ({
  ...meta,
  words: wordIds
    .map((wordId) => catalogMap.get(wordId))
    .filter((word): word is Book["words"][number] => Boolean(word))
})) as Book[];
export const bookMap = new Map(books.map((book) => [book.id, book]));
export const vocabularySource = {
  name: "COCA 20K + General American IPA + Collins/ECDICT",
  url: "https://github.com/open-dict-data/ipa-dict",
  license: "COCA ranking · MIT IPA & definitions",
  description: "COCA 词频排序；美音采用 CMU 派生 IPA 的学习词典化显示。"
};

export function getBook(bookId: string): Book {
  return bookMap.get(bookId) ?? books[0];
}
