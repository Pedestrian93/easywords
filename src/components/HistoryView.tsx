import { ArrowUpRight, BookOpen, CalendarDays, Flame, Layers3, Sparkles } from "lucide-react";
import type { AppData } from "../types";
import { familiarWordIds, getPlan, getPlanBook, getStreak } from "../lib/study";
import { getBook } from "../data";
import { formatShortDate } from "../lib/utils";

interface HistoryViewProps {
  data: AppData;
}

function dayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function HistoryView({ data }: HistoryViewProps) {
  const dailyReading = data.dailyReading ?? [];
  const streak = getStreak(dailyReading);
  const totalReviewed = dailyReading.reduce(
    (total, item) => total + item.wordsRead,
    0
  );
  const totalFamiliar = Object.entries(data.books).reduce(
    (total, [planId, study]) =>
      total + familiarWordIds(getPlanBook(data, planId), study).length,
    0
  );
  const latestPosition = dailyReading.reduce(
    (latest, item) => Math.max(latest, item.visibleIndex + 1),
    0
  );

  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const key = dayKey(date);
    const entries = dailyReading.filter((record) => record.date === key);
    return {
      key,
      label: new Intl.DateTimeFormat("zh-CN", { weekday: "short" })
        .format(date)
        .replace("周", ""),
      dateLabel: `${date.getMonth() + 1}/${date.getDate()}`,
      count: entries.reduce((total, record) => total + record.wordsRead, 0),
      sessions: entries.length
    };
  });
  const maxCount = Math.max(10, ...days.map((day) => day.count));

  return (
    <div className="view history-view">
      <header className="view-heading">
        <div>
          <p className="eyebrow">学习记录</p>
          <h2>每一段阅读，都算数。</h2>
          <p className="heading-description">这里记录每天最后停下的位置，数据只保存在本机。</p>
        </div>
        <span className="streak-pill large">
          <Flame size={17} />
          连续 {streak} 天
        </span>
      </header>

      <div className="history-overview">
        <section className="chart-card">
          <div className="chart-heading">
            <div>
              <p className="eyebrow">最近 7 天</p>
              <h3>学习词数</h3>
            </div>
            <span>
              <CalendarDays size={16} />
              本周
            </span>
          </div>
          <div className="bar-chart">
            {days.map((day, index) => (
              <div className={`bar-column ${index === 6 ? "today" : ""}`} key={day.key}>
                <span className="bar-value">{day.count || ""}</span>
                <div className="bar-track">
                  <span
                    className="bar-fill"
                    style={{
                      height: day.count ? `${Math.max(9, (day.count / maxCount) * 100)}%` : "3px"
                    }}
                  />
                </div>
                <strong>{day.label}</strong>
                <small>{day.dateLabel}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="history-numbers">
          <div>
            <span className="stat-icon yellow">
              <Layers3 size={19} />
            </span>
            <p>累计读词</p>
            <strong>{totalReviewed}</strong>
            <small>词次</small>
          </div>
          <div>
            <span className="stat-icon green">
              <Sparkles size={19} />
            </span>
            <p>今日位置</p>
            <strong>{latestPosition}</strong>
            <small>个词</small>
          </div>
          <div>
            <span className="stat-icon coral">
              <BookOpen size={19} />
            </span>
            <p>已熟悉</p>
            <strong>{totalFamiliar}</strong>
            <small>个词</small>
          </div>
        </section>
      </div>

      <section className="record-section">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">完成记录</p>
            <h3>每天的阅读位置</h3>
          </div>
          <span className="record-count">{dailyReading.length} 天</span>
        </div>

        {dailyReading.length ? (
          <div className="record-list">
            {dailyReading.slice(0, 30).map((record) => {
              const book = getBook(record.bookId);
              const plan = getPlan(data, record.planId);
              return (
                <article className="record-row" key={`${record.date}-${record.planId}`}>
                  <span className="record-book" style={{ background: book.accent }}>
                    {book.title.slice(0, 1)}
                  </span>
                  <div className="record-main">
                    <strong>{plan?.name ?? book.title}</strong>
                    <span>
                      {formatShortDate(record.date)} · {book.title}
                    </span>
                  </div>
                  <div className="record-tags">
                    <span>今日读了 {record.wordsRead} 词</span>
                    <span>已自动记录</span>
                  </div>
                  <time>
                    {new Intl.DateTimeFormat("zh-CN", {
                      hour: "2-digit",
                      minute: "2-digit"
                    }).format(new Date(record.updatedAt))}
                  </time>
                  <ArrowUpRight size={17} />
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-record">
            <span>
              <BookOpen size={28} />
            </span>
            <h3>第一次阅读还在等你。</h3>
            <p>打开长列表并滚动后，每日位置会记录在这里。</p>
          </div>
        )}
      </section>
    </div>
  );
}
