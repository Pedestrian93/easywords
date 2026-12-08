import { useEffect, useMemo, useState } from "react";
import { AppShell } from "./components/AppShell";
import { BookSettingsModal } from "./components/BookSettingsModal";
import { HistoryView } from "./components/HistoryView";
import { HomeView } from "./components/HomeView";
import { LibraryView } from "./components/LibraryView";
import { LongListView } from "./components/LongListView";
import { ManageBookModal } from "./components/ManageBookModal";
import { PlansView } from "./components/PlansView";
import { SettingsView } from "./components/SettingsView";
import { Toast, type ToastState } from "./components/Toast";
import { bookMap, getBook } from "./data";
import { primeSpeechVoices } from "./lib/utils";
import {
  STORAGE_KEY,
  activeWordIds,
  createPlan,
  dateKey,
  deletePlan,
  getActivePlan,
  getPlan,
  loadData,
  markWordKnown,
  resetPlanProgress,
  restoreData,
  startNextRound,
  statusOf,
  switchPlan,
  updatePlanGoal,
  updatePlanMode,
  updateReadingProgress,
  updateWordStatus
} from "./lib/study";
import type {
  AppData,
  StudyMode,
  ViewName,
  WordStatus
} from "./types";

const APP_NAME = "佳词";
const APP_NAME_EN = "JiaWords";
const LAST_ROUTE_KEY = "jiawords.lastRoute";

function routeFromHash(hash: string): { view: ViewName; planId?: string } | null {
  const path = hash.replace(/^#\/?/, "").replace(/\/+$/, "");
  if (!path || path === "today") return { view: "home" };
  if (path === "plans") return { view: "plans" };
  if (path === "library") return { view: "library" };
  if (path === "history") return { view: "history" };
  if (path === "data") return { view: "settings" };
  if (path.startsWith("study/")) {
    return { view: "study", planId: decodeURIComponent(path.slice(6)) };
  }
  return null;
}

function initialRoute(): { view: ViewName; planId?: string } {
  const fromHash = window.location.hash ? routeFromHash(window.location.hash) : null;
  if (fromHash) return fromHash;
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_ROUTE_KEY) ?? "null") as {
      view?: ViewName;
      planId?: string;
    } | null;
    if (saved?.view) return { view: saved.view, planId: saved.planId };
  } catch {
    // Ignore malformed route state.
  }
  return { view: "home" };
}

function routeFor(view: ViewName, planId: string): string {
  if (view === "study") return `#/study/${encodeURIComponent(planId)}`;
  if (view === "settings") return "#/data";
  if (view === "home") return "#/today";
  return `#/${view}`;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function App() {
  const [launchRoute] = useState(initialRoute);
  const [data, setData] = useState<AppData>(() => {
    const loaded = loadData();
    return launchRoute.planId && getPlan(loaded, launchRoute.planId)
      ? switchPlan(loaded, launchRoute.planId)
      : loaded;
  });
  const [view, setView] = useState<ViewName>(() => {
    if (launchRoute.view === "study" && !getPlan(data, launchRoute.planId ?? "")) {
      return "home";
    }
    return launchRoute.view;
  });
  const [managePlanId, setManagePlanId] = useState<string | null>(null);
  const [settingsPlanId, setSettingsPlanId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const dataCompatible =
    Array.isArray(data.plans) &&
    data.plans.length > 0 &&
    data.plans.every((plan) => bookMap.has(plan.bookId));
  const currentData = dataCompatible ? data : loadData();

  const activePlan = useMemo(() => getActivePlan(currentData)!, [currentData]);
  const book = useMemo(() => getBook(activePlan.bookId), [activePlan.bookId]);
  const study = currentData.books[activePlan.id];

  useEffect(() => {
    if (!dataCompatible) {
      setData(loadData());
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, dataCompatible]);

  useEffect(() => {
    const route = routeFor(view, activePlan.id);
    if (window.location.hash !== route) {
      window.history.replaceState(null, "", route);
    }
    localStorage.setItem(
      LAST_ROUTE_KEY,
      JSON.stringify({ view, planId: activePlan.id })
    );
  }, [activePlan.id, view]);

  useEffect(() => {
    const restoreRoute = () => {
      const route = routeFromHash(window.location.hash);
      if (!route) return;
      if (route.planId) {
        setData((current) =>
          getPlan(current, route.planId!) ? switchPlan(current, route.planId!) : current
        );
      }
      setView(route.view);
    };
    window.addEventListener("popstate", restoreRoute);
    window.addEventListener("hashchange", restoreRoute);
    return () => {
      window.removeEventListener("popstate", restoreRoute);
      window.removeEventListener("hashchange", restoreRoute);
    };
  }, []);

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
  }, []);

  useEffect(() => {
    primeSpeechVoices();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 6200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const titles: Record<ViewName, string> = {
      home: `${APP_NAME} · ${APP_NAME_EN}`,
      plans: `学习计划 · ${APP_NAME}`,
      library: `词库 · ${APP_NAME}`,
      history: `学习记录 · ${APP_NAME}`,
      settings: `数据与备份 · ${APP_NAME}`,
      study: `学习 · ${APP_NAME}`
    };
    document.title = titles[view];
  }, [view]);

  const showToast = (
    message: string,
    actionLabel?: string,
    onAction?: () => void
  ) => {
    setToast({ id: Date.now(), message, actionLabel, onAction });
  };

  const startStudy = (planId = data.activePlanId) => {
    setData((current) => switchPlan(current, planId));
    setView("study");
  };

  const handleSwitchPlan = (planId: string) => {
    setData((current) => switchPlan(current, planId));
    setView("home");
    showToast(`已切换到「${getPlan(data, planId)?.name ?? "学习计划"}」`);
  };

  const handleCreatePlan = (bookId: string) => {
    const next = createPlan(data, bookId);
    setData(next);
    setSettingsPlanId(next.activePlanId);
    setView("plans");
    showToast(`已创建「${getPlan(next, next.activePlanId)?.name}」`);
  };

  const handleDeletePlan = (planId: string) => {
    const plan = getPlan(data, planId);
    if (!plan) return;
    const confirmed = window.confirm(`删除「${plan.name}」？该计划的阅读进度也会删除。`);
    if (!confirmed) return;
    setData((current) => deletePlan(current, planId));
    showToast("学习计划已删除");
  };

  const handleMark = (wordId: string, status: WordStatus) => {
    const targetPlanId = activePlan.id;
    const previous = statusOf(study, wordId).status;
    setData((current) =>
      status === "familiar"
        ? markWordKnown(current, wordId, targetPlanId)
        : updateWordStatus(current, wordId, status, targetPlanId)
    );
    if (status === "deleted" && previous !== "deleted") {
      const word = book.words.find((item) => item.id === wordId)?.word ?? "这个词";
      showToast(`${word} 已删除，完成本份后不再出现`, "撤销", () => {
        setData((current) => updateWordStatus(current, wordId, "new", targetPlanId));
      });
    }
  };

  const handleNextRound = () => {
    const nextRound = study.currentRound + 1;
    setData((current) => startNextRound(current, current.activePlanId));
    setView("home");
    showToast(`第 ${nextRound} 轮已开始，只保留未掌握词`);
  };

  const handleModeChange = (mode: StudyMode) => {
    setData((current) => updatePlanMode(current, current.activePlanId, mode));
  };

  const handleExport = () => {
    const exportData = {
      ...data,
      exportedAt: new Date().toISOString(),
      app: APP_NAME_EN,
      storageVersion: data.version
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `jiawords-backup-${dateKey()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast("完整备份已导出");
  };

  const handleImport = async (file: File) => {
    try {
      const raw = await file.text();
      const restored = restoreData(JSON.parse(raw));
      if (!restored) {
        showToast("无法导入：文件格式或版本不匹配");
        return;
      }
      if (!window.confirm("恢复备份会覆盖当前全部学习计划，确认继续吗？")) return;
      restored.updatedAt = new Date().toISOString();
      setData(restored);
      setView("home");
      showToast("备份已恢复");
    } catch {
      showToast("无法导入：这不是有效的 JSON 备份");
    }
  };

  const handleReset = () => {
    if (!window.confirm(`清空「${activePlan.name}」的全部进度？`)) return;
    setData((current) => resetPlanProgress(current, current.activePlanId));
    showToast("当前计划进度已清空");
  };

  const handleInstall = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") showToast(`${APP_NAME}已添加到你的设备`);
      setInstallPrompt(null);
      return;
    }
    showToast("浏览器菜单中选择「安装应用」或「添加到主屏幕」即可");
  };

  const handlePersistentStorage = async () => {
    if (!navigator.storage?.persist) {
      showToast("当前浏览器不支持持久存储申请");
      return;
    }
    const persisted = await navigator.storage.persist();
    showToast(persisted ? "浏览器已允许持久保存数据" : "浏览器暂未授予持久存储权限");
  };

  const handleRestoreWord = (wordId: string) => {
    if (!managePlanId) return;
    setData((current) => updateWordStatus(current, wordId, "new", managePlanId));
    showToast("单词已恢复到未掌握");
  };

  const handleReadingProgress = (
    planId: string,
    scrollTop: number,
    visibleIndex: number
  ) => {
    setData((current) => {
      const currentStudy = current.books[planId];
      const today = current.dailyReading.find(
        (entry) => entry.planId === planId && entry.date === dateKey()
      );
      if (
        currentStudy?.scrollTop === Math.round(scrollTop) &&
        currentStudy?.lastVisibleIndex === Math.round(visibleIndex) &&
        today
      ) {
        return current;
      }
      return updateReadingProgress(current, planId, scrollTop, visibleIndex);
    });
  };

  const page = (() => {
    if (view === "plans") {
      return (
        <PlansView
          data={currentData}
          onCreate={handleCreatePlan}
          onDelete={handleDeletePlan}
          onManage={setManagePlanId}
          onOpenLibrary={() => setView("library")}
          onSettings={setSettingsPlanId}
          onStart={startStudy}
          onSwitch={handleSwitchPlan}
        />
      );
    }
    if (view === "library") {
      return (
        <LibraryView
          onCreatePlan={handleCreatePlan}
          onOpenData={() => setView("settings")}
        />
      );
    }
    if (view === "history") return <HistoryView data={currentData} />;
    if (view === "settings") {
      return (
        <SettingsView
          canInstall={Boolean(installPrompt)}
          data={currentData}
          onExport={handleExport}
          onImport={handleImport}
          onInstall={handleInstall}
          onRequestPersistentStorage={handlePersistentStorage}
          onReset={handleReset}
        />
      );
    }
    return (
      <HomeView
        book={book}
        data={currentData}
        plan={activePlan}
        study={study}
        onChangeMode={handleModeChange}
        onNextRound={handleNextRound}
        onOpenLibrary={() => setView("plans")}
        onStart={() => startStudy()}
      />
    );
  })();

  const managedPlan = managePlanId ? getPlan(currentData, managePlanId) : null;
  const managedBook = managedPlan ? getBook(managedPlan.bookId) : null;
  const managedStudy = managePlanId ? currentData.books[managePlanId] : null;
  const settingsPlan = settingsPlanId ? getPlan(currentData, settingsPlanId) : null;
  const settingsBook = settingsPlan ? getBook(settingsPlan.bookId) : null;
  const settingsStudy = settingsPlanId ? currentData.books[settingsPlanId] : null;

  return (
    <>
      {view === "study" ? (
        <LongListView
          key={activePlan.id}
          book={book}
          dailyReading={currentData.dailyReading}
          dailyWordGoal={study.dailyWordGoal ?? 30}
          defaultMode={study.defaultMode}
          planId={activePlan.id}
          study={study}
          onChangeMode={handleModeChange}
          onBack={() => setView("home")}
          onMark={handleMark}
          onProgress={(scrollTop, visibleIndex) =>
            handleReadingProgress(activePlan.id, scrollTop, visibleIndex)
          }
        />
      ) : (
        <AppShell currentView={view} onNavigate={setView}>
          {page}
        </AppShell>
      )}

      {managedPlan && managedBook && managedStudy ? (
        <ManageBookModal
          book={managedBook}
          study={managedStudy}
          onClose={() => setManagePlanId(null)}
          onRestore={handleRestoreWord}
        />
      ) : null}

      {settingsPlan && settingsBook && settingsStudy ? (
        <BookSettingsModal
          activeWords={activeWordIds(settingsBook, settingsStudy).length}
          book={settingsBook}
          plan={settingsPlan}
          study={settingsStudy}
          onClose={() => setSettingsPlanId(null)}
          onGoalChange={(goal) => {
            setData((current) => updatePlanGoal(current, settingsPlan.id, goal));
          }}
          onModeChange={(mode) => {
            setData((current) => updatePlanMode(current, settingsPlan.id, mode));
          }}
        />
      ) : null}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

export default App;
