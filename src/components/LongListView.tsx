import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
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
import {
  activeWordIds,
  getTodayReading,
  readingEntries,
  statusOf
} from "../lib/study";
import { playWordPronunciation } from "../lib/utils";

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
  onProgress: (scrollTop: number, visibleIndex: number) => void;
}

const PART_OF_SPEECH =
  /^(n|v|vt|vi|a|adj|adv|prep|pron|conj|num|art|interj|int|aux|modal|abbr|phr)\.\s*/i;

function parseSenses(definition: string) {
  const senses = definition
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(PART_OF_SPEECH);
      return {
        pos: match?.[1].toLowerCase() ?? "",
        text: match ? part.slice(match[0].length).trim() : part
      };
    })
    .filter((sense) => sense.text);

  return senses.length
    ? senses.slice(0, 3)
    : [{ pos: "", text: definition }];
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
  onProgress
}: LongListViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef(false);
  const initialVisibleIndex = useRef(study.lastVisibleIndex);
  const progressTimer = useRef<number | null>(null);
  const onProgressRef = useRef(onProgress);
  const latestProgress = useRef({
    scrollTop: study.scrollTop,
    visibleIndex: study.lastVisibleIndex
  });
  const [mode, setMode] = useState<StudyMode>(defaultMode);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [visibleIndex, setVisibleIndex] = useState(study.lastVisibleIndex);
  const [pendingKnown, setPendingKnown] = useState<Record<string, number>>({});
  const [clock, setClock] = useState(() => Date.now());
  const onMarkRef = useRef(onMark);
  const animateReflowRef = useRef(false);
  const previousPositionsRef = useRef<Map<string, number>>(new Map());
  const previousScrollTopRef = useRef(0);
  const processedKnownRef = useRef<Set<string>>(new Set());
  const pendingAnchorIndexRef = useRef<number | null>(null);
  const pendingAnchorAlignRef = useRef<"auto" | "start">("auto");
  const suppressScrollProgressRef = useRef(false);

  const wordMap = useMemo(() => new Map(book.words.map((word) => [word.id, word])), [book.words]);
  const entries = useMemo(
    () =>
      readingEntries(book, study)
        .map((entry) => ({ ...entry, word: wordMap.get(entry.wordId) }))
        .filter(
          (
            entry
          ): entry is {
            wordId: string;
            position: number;
            word: Word;
          } => Boolean(entry.word)
        ),
    [book, study, wordMap]
  );
  const words = useMemo(() => entries.map((entry) => entry.word), [entries]);
  const totalWords = Math.max(study.queue.length, entries.length);

  const rowHeight = mode === "reading" ? 96 : 82;
  const virtualizer = useVirtualizer({
    count: words.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    getItemKey: (index) => entries[index]?.wordId ?? index
  });

  useEffect(() => {
    let cancelled = false;
    let timeout = 0;
    let attempts = 0;
    const targetPosition = initialVisibleIndex.current;
    const targetIndex = Math.max(
      0,
      entries.findIndex((entry) => entry.position >= targetPosition)
    );

    const restore = () => {
      if (cancelled) return;
      attempts += 1;
      virtualizer.scrollToIndex(targetIndex, { align: "start" });
      if (attempts >= 4) {
        restoreRef.current = true;
        return;
      }
      timeout = window.setTimeout(restore, 70);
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
    onMarkRef.current = onMark;
  }, [onMark]);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 40);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const expired = Object.entries(pendingKnown)
      .filter(
        ([wordId, deadline]) =>
          deadline <= clock && !processedKnownRef.current.has(wordId)
      )
      .map(([wordId]) => wordId);
    if (!expired.length) return;
    expired.forEach((wordId) => processedKnownRef.current.add(wordId));
    previousPositionsRef.current = new Map(
      virtualizer
        .getVirtualItems()
        .map((item) => [entries[item.index]?.wordId, item.start] as const)
        .filter((entry): entry is [string, number] => Boolean(entry[0]))
    );
    previousScrollTopRef.current = scrollRef.current?.scrollTop ?? 0;
    animateReflowRef.current = true;
    expired.forEach((wordId) => onMarkRef.current(wordId, "familiar"));
    window.setTimeout(() => {
      setPendingKnown((current) => {
        const next = { ...current };
        expired.forEach((wordId) => delete next[wordId]);
        return next;
      });
      expired.forEach((wordId) => processedKnownRef.current.delete(wordId));
    }, 80);
  }, [clock, pendingKnown]);

  useLayoutEffect(() => {
    if (!animateReflowRef.current || !scrollRef.current) return;
    scrollRef.current.scrollTop = previousScrollTopRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const currentRows = virtualizer.getVirtualItems();

    currentRows.forEach((item, visibleOrder) => {
      const wordId = entries[item.index]?.wordId;
      const previousY = wordId ? previousPositionsRef.current.get(wordId) : undefined;
      if (!wordId || previousY === undefined || Math.abs(previousY - item.start) < 2) return;
      const row = scrollRef.current?.querySelector(
        `.long-word-row[data-word-id="${wordId}"]`
      );
      if (!(row instanceof HTMLElement)) return;

      if (!reduceMotion) {
        const offset = previousY - item.start;
        row.animate(
          [
            { transform: `translateY(${offset}px)` },
            { transform: "translateY(0)" }
          ],
          {
            duration: 460,
            delay: Math.min(visibleOrder * 8, 48),
            easing: "cubic-bezier(0.16, 1, 0.3, 1)"
          }
        );
      }
    });
    animateReflowRef.current = false;
  }, [entries.length, virtualizer]);

  useLayoutEffect(() => {
    const targetIndex = pendingAnchorIndexRef.current;
    if (targetIndex === null) return;
    const align = pendingAnchorAlignRef.current;
    pendingAnchorIndexRef.current = null;
    let settleTimer = 0;
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        virtualizer.scrollToIndex(targetIndex, { align });
        if (align === "start" && scrollRef.current) {
          scrollRef.current.scrollTop += 3;
        }
        settleTimer = window.setTimeout(() => {
          virtualizer.scrollToIndex(targetIndex, { align });
          suppressScrollProgressRef.current = false;
        }, 90);
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
      if (settleTimer) window.clearTimeout(settleTimer);
    };
  }, [mode, revealed, virtualizer]);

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
    if (suppressScrollProgressRef.current) return;
    const firstVisibleItem = virtualizer
      .getVirtualItems()
      .find((item) => item.end > element.scrollTop + 1);
    const firstVisibleIndex =
      entries[firstVisibleItem?.index ?? 0]?.position ?? 0;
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
  const remainingWords = activeWordIds(book, study).length;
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
            第 {Math.max(1, visibleIndex + 1)} / {totalWords} 词 · 剩余 {remainingWords}
          </span>
        </div>
        <div className="long-study-tools">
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
            <span className="daily-goal-copy">/ {dailyWordGoal}</span>
          </div>
          <button
            className={`mode-eye-button ${mode}`}
            type="button"
            aria-label={mode === "reading" ? "隐藏释义，切换到自测" : "显示释义，切换到阅读"}
            title={mode === "reading" ? "隐藏释义" : "显示释义"}
            onClick={() => {
              const nextMode = mode === "reading" ? "memory" : "reading";
              const firstVisibleItem = virtualizer
                .getVirtualItems()
                .find(
                  (item) =>
                    item.end > (scrollRef.current?.scrollTop ?? 0) + 1
                );
              pendingAnchorIndexRef.current = Math.max(
                0,
                firstVisibleItem?.index ?? 0
              );
              pendingAnchorAlignRef.current = "start";
              suppressScrollProgressRef.current = true;
              setMode(nextMode);
              onChangeMode(nextMode);
            }}
          >
            {mode === "reading" ? <Eye size={23} /> : <EyeOff size={23} />}
          </button>
        </div>
      </header>

      <div className="virtual-list" ref={scrollRef} onScroll={handleScroll}>
        <div
          className="virtual-list-inner"
          style={{ height: `${virtualizer.getTotalSize()}px` }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const entry = entries[virtualRow.index];
            if (!entry) return null;
            const word = entry.word;
            const status = statusOf(study, word.id).status;
            const isRevealed = mode === "reading" || revealed.has(word.id);
            const knownDeadline = pendingKnown[word.id];
            const knownSeconds = knownDeadline
              ? Math.max(1, Math.ceil((knownDeadline - clock) / 1000))
              : 0;
            return (
              <div
                className="virtual-row-wrap"
                key={word.id}
                ref={virtualizer.measureElement}
                data-index={virtualRow.index}
                style={{
                  transform: `translateY(${virtualRow.start}px)`
                }}
              >
                <article
                  data-word-id={word.id}
                  data-word-number={entry.position + 1}
                  className={`long-word-row ${mode} ${
                    status !== "new" ? `is-${status}` : ""
                  } ${knownDeadline ? "pending-known" : ""}`}
                  onClick={() => {
                    if (mode === "memory") {
                      pendingAnchorIndexRef.current = virtualRow.index;
                      pendingAnchorAlignRef.current = "auto";
                      suppressScrollProgressRef.current = true;
                      setRevealed((current) => {
                        const next = new Set(current);
                        if (next.has(word.id)) next.delete(word.id);
                        else next.add(word.id);
                        return next;
                      });
                    }
                  }}
                  onKeyDown={(event) => {
                    if (
                      mode === "memory" &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      pendingAnchorIndexRef.current = virtualRow.index;
                      pendingAnchorAlignRef.current = "auto";
                      suppressScrollProgressRef.current = true;
                      setRevealed((current) => {
                        const next = new Set(current);
                        if (next.has(word.id)) next.delete(word.id);
                        else next.add(word.id);
                        return next;
                      });
                    }
                  }}
                  tabIndex={mode === "memory" ? 0 : -1}
                >
                  <span className="long-word-number">
                    {String(entry.position + 1).padStart(3, "0")}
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
                          playWordPronunciation(word.word);
                        }}
                      >
                        <Volume2 size={15} />
                      </button>
                      <span className="us-phonetic">
                        <b>US</b>
                        {word.phonetic || "—"}
                      </span>
                    </div>
                    {isRevealed ? (
                      <div className="definition-senses">
                        {parseSenses(word.definition).map((sense, senseIndex) => (
                          <span className="definition-sense" key={`${sense.pos}-${senseIndex}`}>
                            {sense.pos ? (
                              <b className="sense-pos">{sense.pos}.</b>
                            ) : null}
                            <span className="sense-text">{sense.text}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="definition-reserved-line" aria-hidden="true" />
                    )}
                  </div>
                  <div className="long-word-actions">
                    <button
                      className={knownDeadline ? "known pending" : "known"}
                      type="button"
                      aria-label={
                        knownDeadline
                          ? `撤销认识，${knownSeconds} 秒后移除`
                          : `标记 ${word.word} 为认识`
                      }
                      title={knownDeadline ? "撤销认识" : "标记为认识"}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (knownDeadline) {
                          setPendingKnown((current) => {
                            const next = { ...current };
                            delete next[word.id];
                            return next;
                          });
                        } else {
                          setPendingKnown((current) => ({
                            ...current,
                            [word.id]: Date.now() + 3000
                          }));
                        }
                      }}
                    >
                      {knownDeadline ? (
                        <>
                          <span>撤销</span>
                          <strong>{knownSeconds}s</strong>
                        </>
                      ) : (
                        <Check size={22} strokeWidth={2.5} />
                      )}
                    </button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
