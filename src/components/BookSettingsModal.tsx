import { useEffect, useState } from "react";
import { BookOpenText, Minus, Plus, X } from "lucide-react";
import type { Book, BookStudy, StudyMode, StudyPlan } from "../types";

interface BookSettingsModalProps {
  book: Book;
  plan: StudyPlan;
  study: BookStudy;
  activeWords: number;
  onClose: () => void;
  onGoalChange: (goal: number) => void;
  onModeChange: (mode: StudyMode) => void;
}

export function BookSettingsModal({
  book,
  plan,
  study,
  activeWords,
  onClose,
  onGoalChange,
  onModeChange
}: BookSettingsModalProps) {
  const goal = study.dailyWordGoal ?? 30;
  const days = activeWords ? Math.ceil(activeWords / goal) : 0;
  const [draftGoal, setDraftGoal] = useState(String(goal));

  useEffect(() => {
    setDraftGoal(String(goal));
  }, [goal]);

  const commitGoal = () => {
    const value = Number(draftGoal);
    const nextGoal = Number.isFinite(value)
      ? Math.min(200, Math.max(5, Math.round(value)))
      : goal;
    setDraftGoal(String(nextGoal));
    if (nextGoal !== goal) onGoalChange(nextGoal);
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="book-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-settings-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">学习计划设置</p>
            <h2 id="book-settings-title">{plan.name}</h2>
            <span>{book.title} · {book.subtitle}</span>
          </div>
          <button className="round-icon-button light" type="button" aria-label="关闭" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="book-settings-body">
          <div className="book-plan-summary">
            <span className="settings-icon yellow">
              <BookOpenText size={20} />
            </span>
            <div>
              <span>剩余未掌握</span>
              <strong>{activeWords} 词</strong>
            </div>
            <div>
              <span>按当前目标</span>
              <strong>{days ? `约 ${days} 天` : "已完成"}</strong>
            </div>
          </div>

          <div className="book-setting-row">
            <div>
              <strong>每日目标词数</strong>
              <span>只影响这个学习计划，超过目标也会继续记录</span>
            </div>
            <div className="book-settings-stepper">
              <button
                type="button"
                aria-label="减少每日目标"
                disabled={goal <= 5}
                onClick={() => onGoalChange(Math.max(5, goal - 5))}
              >
                <Minus size={16} />
              </button>
              <span>
                <input
                  aria-label="每日目标词数"
                  inputMode="numeric"
                  max={200}
                  min={5}
                  type="number"
                  value={draftGoal}
                  onBlur={commitGoal}
                  onChange={(event) => setDraftGoal(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      commitGoal();
                      event.currentTarget.blur();
                    }
                  }}
                />
                <small>词/天</small>
              </span>
              <button
                type="button"
                aria-label="增加每日目标"
                disabled={goal >= 200}
                onClick={() => onGoalChange(Math.min(200, goal + 5))}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          <div className="book-setting-row">
            <div>
              <strong>默认模式</strong>
              <span>打开这本词汇书时使用哪种模式</span>
            </div>
            <div className="segmented settings-segment">
              <button
                className={study.defaultMode === "reading" ? "active" : ""}
                type="button"
                onClick={() => onModeChange("reading")}
              >
                阅读
              </button>
              <button
                className={study.defaultMode === "memory" ? "active" : ""}
                type="button"
                onClick={() => onModeChange("memory")}
              >
                自测
              </button>
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <span>设置会立即保存在本地。</span>
          <button className="solid-button" type="button" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
