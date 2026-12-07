import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Trash2,
  Volume2
} from "lucide-react";
import type {
  AppData,
  Book,
  BookStudy,
  StudyMode,
  Word,
  WordStatus
} from "../types";
import { getTodayReading, readingWordIds, statusOf } from "../lib/study";
import { speakWord } from "../lib/utils";

interface LongListViewProps {
  book: Book;
  planId: string;
  study: BookStudy;
  dailyReading: AppData["dailyReading"];
  dailyWordGoal: number;
  defaultMode: StudyMode;
  onChangeMode: (mode: StudyMode) => void;
  onBack: () => void;
  onMark: (wordId: string, status: WordStatus) => void;
  onHardDelete: (wordId: string) => void;
  onProgress: (scrollTop: number, visibleIndex: number) => void;
}

export function LongListView({
  book,
  planId,
  study,
  dailyReading,
  dailyWordGoal,
  defaultMode,
  onChangeMode,
  onBack,
  onMark,
  onHardDelete,
  onProgress
}: LongListViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef(false);
  const initialScrollTop = useRef(study.scrollTop);
  const progressTimer = useRef<number | null>(null);
  const onProgressRef = useRef(onProgress);
  const latestProgress = useRef({
    scrollTop: study.scrollTop,
    visibleIndex: study.lastVisibleIndex
  });
  const [mode, setMode] = useState<StudyMode>(defaultMode);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [visibleIndex, setVisibleIndex] = useState(study.lastVisibleIndex);

  const wordMap = useMemo(() => new Map(book.words.map((word) => [word.id, word])), [book.words]);
  const words = useMemo(
    () =>
      readingWordIds(book, study)
        .map((id) => wordMap.get(id))
        .filter(Boolean) as Word[],
    [book, study, wordMap]
  );

  const rowHeight = mode === "reading" ? 116 : 92;
  const virtualizer = useVirtualizer({
    count: words.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    getItemKey: (index) => words[index]?.id ?? index
  });

  useEffect(() => {
    let cancelled = false;
    let timeout = 0;
    let attempts = 0;
    const target = initialScrollTop.current;

    const restore = () => {
      if (cancelled) return;
      const element = scrollRef.current;
      attempts += 1;
      if (!element || attempts > 30) {
        if (element) restoreRef.current = true;
        return;
      }

      element.scrollTop = target;
      const maxScrollTop = Math.max(0, element.scrollHeight - element.clientHeight);
      if (
        Math.abs(element.scrollTop - target) < 4 ||
        target <= maxScrollTop + 1
      ) {
        restoreRef.current = true;
        setVisibleIndex(
          Math.min(
            Math.max(0, words.length - 1),
            Math.max(0, Math.floor(element.scrollTop / rowHeight))
          )
        );
        return;
      }
      timeout = window.setTimeout(restore, 50);
    };

    const frame = window.requestAnimationFrame(restore);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (timeout) window.clearTimeout(timeout);
    };
    // The target is captured once per mounted book; live scroll updates must not reset the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    return () => {
      if (progressTimer.current) window.clearTimeout(progressTimer.current);
      onProgressRef.current(
        latestProgress.current.scrollTop,
        latestProgress.current.visibleIndex
      );
    };
  }, []);

  useEffect(() => {
    setVisibleIndex((current) => Math.min(current, Math.max(0, words.length - 1)));
  }, [words.length]);

  const handleScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    if (!restoreRef.current) return;
    const firstVisibleIndex = Math.min(
      Math.max(0, words.length - 1),
      Math.max(0, Math.floor(element.scrollTop / rowHeight))
    );
    setVisibleIndex(firstVisibleIndex);
    latestProgress.current = {
      scrollTop: element.scrollTop,
      visibleIndex: firstVisibleIndex
    };

    if (progressTimer.current) window.clearTimeout(progressTimer.current);
    progressTimer.current = window.setTimeout(() => {
      onProgress(element.scrollTop, firstVisibleIndex);
    }, 120);
  };

  const todayReading = getTodayReading(dailyReading, planId);
  const todayWords = todayReading?.wordsRead ?? 0;
  const dailyProgress = Math.min(
    100,
    dailyWordGoal > 0 ? (todayWords / dailyWordGoal) * 100 : 0
  );

  return (
    <div className="long-study-screen">
      <header className="long-study-header">
        <button className="round-icon-button" type="button" aria-label="返回首页" onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <div className="long-study-title">
          <strong>{book.title}</strong>
          <span>
            第 {words.length ? visibleIndex + 1 : 0} / {words.length} 词 · 自动保存
          </span>
        </div>
        <div className="long-study-tools">
          <div className="mode-switch">
            <button
              className={mode === "reading" ? "active" : ""}
              type="button"
              onClick={() => {
                setMode("reading");
                onChangeMode("reading");
              }}
            >
              <Eye size={16} />
              阅读
            </button>
            <button
              className={mode === "memory" ? "active" : ""}
              type="button"
              onClick={() => {
                setMode("memory");
                onChangeMode("memory");
              }}
            >
              <EyeOff size={16} />
              自测
            </button>
          </div>
          <div className="compact-daily-progress" title={`今日 ${todayWords} / ${dailyWordGoal} 词`}>
            <div
              className="daily-goal-ring compact"
              style={
                {
                  "--daily-progress": `${dailyProgress * 3.6}deg`
                } as CSSProperties
              }
            >
              <span>{todayWords}</span>
            </div>
            <span>/ {dailyWordGoal}</span>
          </div>
        </div>
      </header>

      <div className="virtual-list" ref={scrollRef} onScroll={handleScroll}>
        <div
          className="virtual-list-inner"
          style={{ height: `${virtualizer.getTotalSize()}px` }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const word = words[virtualRow.index];
            const status = statusOf(study, word.id).status;
            const isRevealed = mode === "reading" || revealed.has(word.id);
            return (
              <div
                className="virtual-row-wrap"
                key={word.id}
                style={{
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`
                }}
              >
                <article
                  className={`long-word-row ${mode} ${status !== "new" ? `is-${status}` : ""}`}
                  onClick={() => {
                    if (mode === "memory" && !isRevealed) {
                      setRevealed((current) => new Set(current).add(word.id));
                    }
                  }}
                >
                  <span className="long-word-number">
                    {String(virtualRow.index + 1).padStart(3, "0")}
                  </span>
                  <div className="long-word-main">
                    <div className="long-word-heading">
                      <h2>{word.word}</h2>
                      <button
                        className="audio-button"
                        type="button"
                        aria-label={`播放 ${word.word} 的美式发音`}
                        title="播放美音"
                        onClick={(event) => {
                          event.stopPropagation();
                          speakWord(word.word);
                        }}
                      >
                        <Volume2 size={15} />
                      </button>
                      <span>{word.phonetic}</span>
                    </div>
                    {isRevealed ? (
                      <p className="long-word-definition">{word.definition}</p>
                    ) : (
                      <button
                        className="long-word-reveal"
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setRevealed((current) => new Set(current).add(word.id));
                        }}
                      >
                        <Eye size={15} />
                        点击显示释义
                      </button>
                    )}
                  </div>
                  <div className="long-word-actions">
                    <button
                      className={status === "familiar" ? "familiar active" : "familiar"}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onMark(word.id, status === "familiar" ? "new" : "familiar");
                      }}
                    >
                      {status === "familiar" ? <RotateCcw size={15} /> : <Check size={15} />}
                      {status === "familiar" ? "取消熟悉" : "熟悉"}
                    </button>
                    <button
                      className="remove"
                      type="button"
                      title="从词库中彻底删除"
                      onClick={(event) => {
                        event.stopPropagation();
                        const confirmed = window.confirm(
                          `彻底删除“${word.word}”？删除后不会再出现在任何列表或轮次中。`
                        );
                        if (confirmed) onHardDelete(word.id);
                      }}
                    >
                      <Trash2 size={15} />
                      彻底删除
                    </button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>

      <footer className="long-study-footer">
        <span>
          <BadgeCheck size={15} />
          阅读位置已自动记录
        </span>
        <span>向下滚动继续，不需要翻页</span>
      </footer>
    </div>
  );
}
