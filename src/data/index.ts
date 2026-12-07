import rawData from "./books.json";
import type { Book } from "../types";

export const books = rawData.books as Book[];
export const bookMap = new Map(books.map((book) => [book.id, book]));
export const vocabularySource = {
  name: "COCA 20K + Collins/ECDICT",
  url: "https://github.com/mahavivo/english-wordlists",
  license: "COCA ranking · MIT definitions",
  description: "COCA 词频排序，中文释义和音标优先来自 MIT 许可的 Collins/ECDICT。"
};

export function getBook(bookId: string): Book {
  return bookMap.get(bookId) ?? books[0];
}
