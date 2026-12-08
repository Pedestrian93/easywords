import type { CSSProperties } from "react";
import {
  ArrowRight,
  BookOpen,
  Database,
  Plus,
  SlidersHorizontal
} from "lucide-react";
import type { Book } from "../types";
import { books } from "../data";

interface LibraryViewProps {
  onCreatePlan: (bookId: string) => void;
  onOpenData: () => void;
}

export function LibraryView({ onCreatePlan, onOpenData }: LibraryViewProps) {
  return (
    <div className="view library-view">
      <header className="view-heading">
        <div>
          <p className="eyebrow">词库</p>
          <h2>词库是内容，学习计划才是进度。</h2>
          <p className="heading-description">
            词库本身保持固定；选择一本词库新建计划后，再设置目标、开始学习。
          </p>
        </div>
        <div className="library-heading-actions">
          <span className="source-chip">
            <BookOpen size={16} />
            22 个词库
          </span>
          <button className="source-chip" type="button" onClick={onOpenData}>
            <Database size={16} />
            数据与备份
          </button>
        </div>
      </header>

      <div className="library-grid">
        {books.map((book) => (
          <VocabularyBookCard
            book={book}
            key={book.id}
            onCreatePlan={() => onCreatePlan(book.id)}
          />
        ))}
      </div>

      <section className="library-tip">
        <span className="tip-index">01</span>
        <div>
          <h3>同一本词库，可以开多个计划。</h3>
          <p>
            例如用同一本核心词汇书分别做“每天 20 词”和“每天 50 词”两个计划，进度互不影响。
          </p>
        </div>
        <SlidersHorizontal size={26} />
      </section>
    </div>
  );
}

function VocabularyBookCard({
  book,
  onCreatePlan
}: {
  book: Book;
  onCreatePlan: () => void;
}) {
  const style = { "--book-accent": book.accent } as CSSProperties;
  return (
    <article className="book-card vocabulary-book-card" style={style}>
      <div className="book-cover">
        <span className="book-cover-index">
          {book.level}
        </span>
        <span className="book-cover-level">{book.level}</span>
        <div className="cover-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="cover-title">
          <small>SHICI / {book.words.length}</small>
          <strong>{book.title}</strong>
        </div>
      </div>

      <div className="book-body">
        <div className="book-heading">
          <div>
            <p className="eyebrow">{book.eyebrow}</p>
            <h3>{book.title}</h3>
            <p>{book.subtitle}</p>
          </div>
        </div>

        <div className="book-summary">
          <div className="book-word-count">
            <strong>{book.words.length.toLocaleString()}</strong>
          </div>
          <div className="book-meta">
            <span>{book.level}</span>
            <span>{book.source}</span>
          </div>
        </div>

        <div className="vocabulary-book-note">
          <span>固定词库</span>
          <p>只提供单词、音标和释义，不记录学习进度。</p>
        </div>

        <div className="book-actions single-action">
          <button className="solid-button" type="button" onClick={onCreatePlan}>
            <Plus size={15} />
            用此书新建计划
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
