import { useMemo, useState } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import type { Book, BookStudy } from "../types";
import { statusOf } from "../lib/study";

interface ManageBookModalProps {
  book: Book;
  study: BookStudy;
  onClose: () => void;
  onRestore: (wordId: string) => void;
}

type ManageTab = "new" | "familiar" | "removed";

const tabs: Array<{ id: ManageTab; label: string }> = [
  { id: "new", label: "未掌握" },
  { id: "familiar", label: "已熟悉" },
  { id: "removed", label: "永久删除" }
];

export function ManageBookModal({
  book,
  study,
  onClose,
  onRestore
}: ManageBookModalProps) {
  const [tab, setTab] = useState<ManageTab>("new");
  const [query, setQuery] = useState("");
  const hardDeletedIds = study.hardDeletedIds ?? [];
  const words = useMemo(
    () =>
      book.words.filter((word) => {
        const status = statusOf(study, word.id).status;
        const matchesTab =
          tab === "removed"
            ? hardDeletedIds.includes(word.id)
            : status === tab && !hardDeletedIds.includes(word.id);
        const normalized = query.trim().toLowerCase();
        const matchesQuery =
          !normalized ||
          word.word.toLowerCase().includes(normalized) ||
          word.definition.includes(normalized);
        return matchesTab && matchesQuery;
      }),
    [book.words, query, study, tab]
  );

  const counts = {
    new: book.words.filter(
      (word) =>
        statusOf(study, word.id).status === "new" &&
        !hardDeletedIds.includes(word.id)
    ).length,
    familiar: book.words.filter((word) => statusOf(study, word.id).status === "familiar")
      .length,
    removed: hardDeletedIds.length
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="manage-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">词库详情</p>
            <h2 id="manage-title">{book.title}</h2>
            <span>{book.subtitle}</span>
          </div>
          <button className="round-icon-button light" type="button" aria-label="关闭" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-tools">
          <div className="modal-tabs">
            {tabs.map((item) => (
              <button
                className={tab === item.id ? "active" : ""}
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
              >
                {item.label}
                <span>{counts[item.id]}</span>
              </button>
            ))}
          </div>
          <label className="search-field">
            <Search size={16} />
            <input
              value={query}
              type="search"
              placeholder="搜索单词或释义"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>

        <div className="manage-list">
          {words.length ? (
            words.map((word) => (
              <article className="manage-word" key={word.id}>
                <div>
                  <strong>{word.word}</strong>
                  <span>{word.phonetic}</span>
                </div>
                <p>{word.definition}</p>
                {tab === "familiar" ? (
                  <button type="button" onClick={() => onRestore(word.id)}>
                    <RotateCcw size={15} />
                    恢复
                  </button>
                ) : tab === "new" ? (
                  <span className="learning-label">待学习</span>
                ) : (
                  <span className="learning-label">永久移除</span>
                )}
              </article>
            ))
          ) : (
            <div className="manage-empty">
              <Search size={24} />
              <p>这里还没有词。</p>
            </div>
          )}
        </div>

        <div className="modal-foot">
          <span>“永久删除”的词不会再进入列表，也不能从界面恢复。</span>
          <button className="solid-button" type="button" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
