import type { ReactNode } from "react";
import {
  BarChart3,
  BookOpenText,
  CloudOff,
  Home,
  LibraryBig,
  ListChecks
} from "lucide-react";
import type { ViewName } from "../types";

interface AppShellProps {
  currentView: ViewName;
  children: ReactNode;
  onNavigate: (view: ViewName) => void;
}

const navItems = [
  { id: "home" as const, label: "今日", icon: Home },
  { id: "plans" as const, label: "计划", icon: ListChecks },
  { id: "library" as const, label: "词库", icon: LibraryBig },
  { id: "history" as const, label: "记录", icon: BarChart3 }
];

export function AppShell({ currentView, children, onNavigate }: AppShellProps) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => onNavigate("home")}>
          <span className="brand-mark" aria-hidden="true">
            <BookOpenText size={22} strokeWidth={2.2} />
          </span>
          <span>
            <strong>佳词</strong>
            <small>JiaWords</small>
          </span>
        </button>

        <nav className="side-nav" aria-label="主导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={currentView === item.id ? "active" : ""}
                key={item.id}
                onClick={() => onNavigate(item.id)}
                type="button"
              >
                <Icon size={19} strokeWidth={2} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-note">
          <CloudOff size={18} />
          <div>
            <strong>只在本机</strong>
            <span>进度自动保存，可随时导出</span>
          </div>
        </div>

        <div className="sidebar-footer">
          <span className="avatar">佳</span>
          <span>
            <strong>我的单词本</strong>
            <small>本地学习档案</small>
          </span>
        </div>
      </aside>

      <header className="mobile-header">
        <button className="brand compact" type="button" onClick={() => onNavigate("home")}>
          <span className="brand-mark" aria-hidden="true">
            <BookOpenText size={18} strokeWidth={2.2} />
          </span>
          <span>
            <strong>佳词</strong>
            <small>JiaWords</small>
          </span>
        </button>
        <span className="local-badge">
          <span />
          本地保存
        </span>
      </header>

      <main className="main-content">{children}</main>

      <nav className="bottom-nav" aria-label="移动端主导航">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              className={currentView === item.id ? "active" : ""}
              key={item.id}
              onClick={() => onNavigate(item.id)}
              type="button"
            >
              <Icon size={20} strokeWidth={2} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
