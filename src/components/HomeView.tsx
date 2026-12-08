import type { CSSProperties } from "react";
import {
  ArrowRight,
  BookMarked,
  Check,
  ChevronRight,
  CircleDashed,
  Layers3,
  Sparkles,
  TimerReset
} from "lucide-react";
import type { AppData, Book, BookStudy, StudyMode, StudyPlan } from "../types";
import {
  activeWordIds,
  familiarWordIds,
  getStreak,
  getTodayReading,
  readingWordIds
} from "../lib/study";
import { formatLongDate, getGreeting } from "../lib/utils";

interface HomeViewProps {
  data: AppData;
  book: Book;
  plan: StudyPlan;
  study: BookStudy;
  onStart: () => void;
  onOpenLibrary: () => void;
  onNextRound: () => void;
  onChangeMode: (mode: StudyMode) => void;
}

export function HomeView({
  data,
  book,
  plan,
  study,
  onStart,
  onOpenLibrary,
  onNextRound,
  onChangeMode
}: HomeViewProps) {
  const words = readingWordIds(book, study);
  const total = study.queue.length;
  const todayReading = getTodayReading(data.dailyReading, plan.id);
  const visibleIndex = todayReading?.visibleIndex ?? study.lastVisibleIndex;
  const position = total ? Math.min(total, Math.max(1, visibleIndex + 1)) : 0;
  const progress = total ? (position / total) * 100 : 0;
  const todayWords = todayReading?.wordsRead ?? 0;
  const dailyWordGoal = study.dailyWordGoal ?? 30;
  const dailyProgress = Math.min(
    100,
    dailyWordGoal > 0 ? (todayWords / dailyWordGoal) * 100 : 0
  );
  const goalRemaining = Math.max(0, dailyWordGoal - todayWords);
  const active = activeWordIds(book, study).length;
  const familiar = familiarWordIds(book, study).length;
  const streak = getStreak(data.dailyReading);
  const completedMarkers = progress >= 100 ? 10 : Math.min(9, Math.floor(progress / 10));
  const currentMarker = progress >= 100 ? 10 : completedMarkers;
  const heroStyle = { "--book-accent": book.accent } as CSSProperties;

  return (
    <div className="view home-view">
      <header className="view-heading home-heading">
        <div>
          <p className="date-line">{formatLongDate()}</p>
          <h2>{getGreeting()}，今天从上次停下的地方继续。</h2>
        </div>
        <div className="heading-meta">
          <span className="streak-pill">
            <Sparkles size={15} />
            连续 {streak} 天
          </span>
          <span className="local-badge">
            <span />
            位置已保存
          </span>
        </div>
      </header>

      <div className="home-layout">
        <div className="home-primary">
          <section className="hero-card" style={heroStyle}>
            <div className="hero-grain" aria-hidden="true" />
            <div className="hero-copy">
              <div className="hero-kicker">
                <span>SCROLL {String(position).padStart(3, "0")}</span>
                <span className="kicker-line" />
                <span>第 {study.currentRound} 轮</span>
              </div>
              <h1>
                {total === 0 ? (
                  <>
                    这本书
                    <br />
                    已经读完了。
                  </>
                ) : todayWords > 0 ? (
                  <>
                    今天已经读了
                    <br />
                    {todayWords} 个词。
                  </>
                ) : position <= 1 ? (
                  <>
                    从这一本书
                    <br />
                    开始往下读。
                  </>
                ) : (
                  <>
                    继续从第 {position}
                    <br />
                    个词往下读。
                  </>
                )}
              </h1>
              <p>
                {total === 0
                  ? "没有剩余的未掌握词，可以换一本词书。"
                  : `每日目标 ${dailyWordGoal} 词，今天还差 ${goalRemaining} 词。超过目标也会继续记录。`}
              </p>
              <button
                className="primary-button light"
                type="button"
                disabled={total === 0}
                onClick={onStart}
              >
                {position <= 1 ? "开始阅读" : "继续阅读"}
                <ArrowRight size={18} />
              </button>
            </div>

            <div className="hero-visual" aria-hidden="true">
              <div className="hero-progress-orbit">
                <div
                  className="orbit-ring"
                  style={{ "--progress": `${dailyProgress * 3.6}deg` } as CSSProperties}
                >
                  <div className="orbit-center">
                    <strong>{todayWords}</strong>
                    <span>/ {dailyWordGoal}</span>
                  </div>
                </div>
                <span className="orbit-label top">TODAY</span>
                <span className="orbit-label bottom">DAILY GOAL</span>
              </div>
              <div className="floating-word floating-word-one">read</div>
              <div className="floating-word floating-word-two">recall</div>
              <div className="hero-leaf leaf-one" />
              <div className="hero-leaf leaf-two" />
            </div>
          </section>

          <section className="plan-section">
            <div className="section-title-row">
              <div>
                <p className="eyebrow">本轮阅读进度</p>
                <h3>滚到哪里，今天就记录到哪里</h3>
              </div>
              <button className="text-button" type="button" onClick={onOpenLibrary}>
                管理计划
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="round-plan-card">
              <div className="round-plan-head">
                <div className="round-copy">
                  <span className="round-number">R{study.currentRound}</span>
                  <div>
                    <strong>{book.title}</strong>
                    <span>{plan.name} · 阅读位置自动保存</span>
                  </div>
                </div>
                <span className="round-count">
                  {position} / {total} · {Math.round(progress)}%
                </span>
              </div>

              <div className="day-track">
                {Array.from({ length: 10 }, (_, index) => {
                  const complete = index < completedMarkers;
                  const current = index === currentMarker && progress < 100;
                  return (
                    <div className="day-step" key={index}>
                      <span
                        className={`day-dot ${complete ? "complete" : ""} ${
                          current ? "current" : ""
                        }`}
                      >
                        {complete ? <Check size={13} /> : String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="day-caption">
                        {complete ? "已读" : current ? "这里" : "待读"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="round-stats">
                <div>
                  <span>今日已读</span>
                  <strong>{todayWords}</strong>
                </div>
                <div>
                  <span>每日目标</span>
                  <strong>{dailyWordGoal}</strong>
                </div>
                <div>
                  <span>未掌握</span>
                  <strong>{active}</strong>
                </div>
                <div>
                  <span>已熟悉</span>
                  <strong>{familiar}</strong>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside className="home-rail">
          <section className="today-card">
            <div className="rail-title">
              <span className="rail-icon coral">
                <Layers3 size={18} />
              </span>
              <div>
                <p className="eyebrow">今日进度</p>
                <h3>
                  {todayWords} / {dailyWordGoal} 词
                </h3>
              </div>
            </div>

            <div className="mini-stack" aria-hidden="true">
              <span className="stack-card stack-back" />
              <span className="stack-card stack-middle" />
              <span className="stack-card stack-front">
                <span className="stack-word">
                  {book.words.find((word) => words.includes(word.id))?.word ?? "done"}
                </span>
                <span className="stack-line" />
                <span className="stack-line short" />
              </span>
            </div>

            <div className="mode-mini">
              <span>默认模式</span>
              <div className="segmented tiny">
                <button
                  className={study.defaultMode === "reading" ? "active" : ""}
                  type="button"
                  onClick={() => onChangeMode("reading")}
                >
                  阅读
                </button>
                <button
                  className={study.defaultMode === "memory" ? "active" : ""}
                  type="button"
                  onClick={() => onChangeMode("memory")}
                >
                  自测
                </button>
              </div>
            </div>

            <div className="today-goal-meter">
              <span style={{ width: `${dailyProgress}%` }} />
            </div>
            <p className="today-goal-caption">
              {todayWords >= dailyWordGoal
                ? `今天已达标，额外多读了 ${todayWords - dailyWordGoal} 词`
                : `今天还差 ${goalRemaining} 词，超过也没关系`}
            </p>

            <button className="wide-outline-button" type="button" onClick={onStart}>
              {position <= 1 ? "开始阅读" : "继续阅读"}
              <ChevronRight size={17} />
            </button>
          </section>

          <section className="next-round-card">
            <div className="rail-title">
              <span className="rail-icon green">
                <TimerReset size={18} />
              </span>
              <div>
                <p className="eyebrow">下一轮</p>
                <h3>准备下一轮</h3>
              </div>
            </div>
            <p>
              新一轮会重新打乱未掌握词。已熟悉的词和彻底删除的词不会再出现。
            </p>
            <div className="next-round-meter">
              <span style={{ width: `${Math.max(4, progress)}%` }} />
            </div>
            <div className="next-round-stats">
              <span>
                <CircleDashed size={14} />
                下一轮 <strong>{active}</strong> 词
              </span>
              {active > 0 ? (
                <button className="inline-action" type="button" onClick={onNextRound}>
                  开始下一轮
                </button>
              ) : null}
            </div>
          </section>

          <button className="library-mini-card" type="button" onClick={onOpenLibrary}>
            <span className="mini-book" style={{ background: book.accent }}>
              <BookMarked size={21} />
            </span>
            <span>
              <small>正在阅读</small>
              <strong>{book.title}</strong>
            </span>
            <ChevronRight size={18} />
          </button>
        </aside>
      </div>
    </div>
  );
}
