import rawData from "./books.json";
import type { Book } from "../types";

export const books = rawData.books as Book[];
export const bookMap = new Map(books.map((book) => [book.id, book]));
export const vocabularySource = {
  name: "cd155/collins-vocabulary",
  url: "https://github.com/cd155/collins-vocabulary",
  license: "MIT License",
  description: " Collins 星级词汇，包含音标与中文释义。"
};

export function getBook(bookId: string): Book {
  return bookMap.get(bookId) ?? books[0];
}
