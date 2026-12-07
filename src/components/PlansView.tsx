import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Plus,
  Settings2,
  Trash2,
  X
} from "lucide-react";
import type { AppData, StudyPlan } from "../types";
import { books, getBook } from "../data";
import { activeWordIds, familiarWordIds } from "../lib/study";

interface PlansViewProps {
  data: AppData;
  onCreate: (bookId: string) => void;
  onDelete: (planId: string) => void;
  onManage: (planId: string) => void;
  onOpenLibrary: () => void;
  onSettings: (planId: string) => void;
  onStart: (planId: string) => void;
  onSwitch: (planId: string) => void;
}

export function PlansView({
  data,
  onCreate,
  onDelete,
  onManage,
  onOpenLibrary,
  onSettings,
  onStart,
  onSwitch
}: PlansViewProps) {
  const [creating, setCreating] = useState(false);

  return (
    <div className="view plans-view">
      <header className="view-heading">
        <div>
          <p className="eyebrow">学习计划</p>
          <h2>词库不变，计划可以随时切换。</h2>
          <p className="heading-description">
            同一个词库可以创建多个计划，每个计划分别保存目标、进度和阅读位置。
          </p>
        </div>
        <button className="solid-button plan-create-button" type="button" onClick={() => setCreating(true)}>
          <Plus size={17} />
          新建计划
        </button>
      </header>

      <div className="plans-grid">
        {data.plans.map((plan) => (
          <PlanCard
            active={data.activePlanId === plan.id}
            canDelete={data.plans.length > 1}
            data={data}
            key={plan.id}
            onDelete={() => onDelete(plan.id)}
            onManage={() => onManage(plan.id)}
            onSettings={() => onSettings(plan.id)}
            onStart={() => onStart(plan.id)}
            onSwitch={() => onSwitch(plan.id)}
            plan={plan}
          />
        ))}
      </div>

      {creating ? (
        <CreatePlanModal
          onClose={() => setCreating(false)}
          onCreate={(bookId) => {
            onCreate(bookId);
            setCreating(false);
          }}
          onOpenLibrary={() => {
            setCreating(false);
            onOpenLibrary();
          }}
        />
      ) : null}
    </div>
  );
}

interface PlanCardProps {
  plan: StudyPlan;
  data: AppData;
  active: boolean;
  canDelete: boolean;
  onSwitch: () => void;
  onStart: () => void;
  onSettings: () => void;
  onDelete: () => void;
  onManage: () => void;
}

function PlanCard({
  plan,
  data,
  active,
  canDelete,
  onSwitch,
  onStart,
  onSettings,
  onDelete,
  onManage
}: PlanCardProps) {
  const book = getBook(plan.bookId);
  const study = data.books[plan.id];
  const activeWords = activeWordIds(book, study).length;
  const familiar = familiarWordIds(book, study).length;
  const finished = book.words.length - activeWords;
  const percent = Math.round((finished / book.words.length) * 100);
  const goal = study.dailyWordGoal ?? 30;
  const days = activeWords ? Math.ceil(activeWords / goal) : 0;

  return (
    <article className={`plan-card ${active ? "active" : ""}`}>
      <div className="plan-card-head">
        <span className="plan-book-mark" style={{ background: book.accent }}>
          <BookOpen size={20} />
        </span>
        <div>
          <p className="eyebrow">{active ? "当前计划" : "已暂停"}</p>
          <h3>{plan.name}</h3>
          <span>{book.title}</span>
        </div>
        <span className="plan-percent">{percent}%</span>
      </div>

      <div className="plan-progress-track">
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="plan-facts">
        <div>
          <span>每日目标</span>
          <strong>{goal} 词</strong>
        </div>
        <div>
          <span>预计完成</span>
          <strong>{days ? `${days} 天` : "已完成"}</strong>
        </div>
        <div>
          <span>剩余未掌握</span>
          <strong>{activeWords} 词</strong>
        </div>
      </div>

      <div className="plan-meta">
        <span>
          <CalendarDays size={14} />
          熟悉 {familiar} · 每轮重新乱序
        </span>
        {active ? (
          <span className="active-flag">
            <Check size={13} />
            使用中
          </span>
        ) : null}
      </div>

      <div className="plan-actions">
        <button className="icon-button subtle" type="button" title="计划设置" onClick={onSettings}>
          <Settings2 size={17} />
        </button>
        <button className="icon-button subtle" type="button" title="查看词表" onClick={onManage}>
          <BookOpen size={17} />
        </button>
        <button
          className="icon-button subtle danger"
          type="button"
          title={canDelete ? "删除计划" : "至少保留一个计划"}
          disabled={!canDelete}
          onClick={onDelete}
        >
          <Trash2 size={17} />
        </button>
        <button
          className="solid-button plan-action-main"
          type="button"
          onClick={active ? onStart : onSwitch}
        >
          {active ? "继续学习" : "切换到此计划"}
          <ArrowRight size={15} />
        </button>
      </div>
    </article>
  );
}

function CreatePlanModal({
  onClose,
  onCreate,
  onOpenLibrary
}: {
  onClose: () => void;
  onCreate: (bookId: string) => void;
  onOpenLibrary: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="create-plan-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-plan-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">新建学习计划</p>
            <h2 id="create-plan-title">选择一本词汇书</h2>
            <span>词库只是一个内容来源，学习目标属于计划。</span>
          </div>
          <button className="round-icon-button light" type="button" aria-label="关闭" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="create-plan-list">
          {books.map((book) => (
            <button className="create-plan-option" type="button" key={book.id} onClick={() => onCreate(book.id)}>
              <span style={{ background: book.accent }}>
                <BookOpen size={19} />
              </span>
              <div>
                <strong>{book.title}</strong>
                <small>
                  {book.words.length} 词 · {book.source}
                </small>
              </div>
              <ArrowRight size={17} />
            </button>
          ))}
        </div>
        <div className="modal-foot">
          <span>需要更多词库？</span>
          <button className="soft-button" type="button" onClick={onOpenLibrary}>
            查看词库
          </button>
        </div>
      </div>
    </div>
  );
}
