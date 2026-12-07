import { useRef } from "react";
import {
  BookOpenText,
  Database,
  Download,
  FileJson,
  HardDriveDownload,
  Info,
  MonitorDown,
  ShieldCheck,
  Upload
} from "lucide-react";
import type { AppData } from "../types";
import { vocabularySource } from "../data";

interface SettingsViewProps {
  data: AppData;
  canInstall: boolean;
  onInstall: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  onRequestPersistentStorage: () => void;
}

export function SettingsView({
  data,
  canInstall,
  onInstall,
  onExport,
  onImport,
  onReset,
  onRequestPersistentStorage
}: SettingsViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const storageBytes = new Blob([JSON.stringify(data)]).size;
  const storageLabel =
    storageBytes > 1024 * 1024
      ? `${(storageBytes / 1024 / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.round(storageBytes / 1024))} KB`;

  return (
    <div className="view settings-view">
      <header className="view-heading">
        <div>
          <p className="eyebrow">应用数据</p>
          <h2>备份、恢复与离线安装。</h2>
          <p className="heading-description">词汇书自己的每日目标，请到对应词汇书的设置里调整。</p>
        </div>
        <span className="source-chip">
          <ShieldCheck size={16} />
          Local first
        </span>
      </header>

      <div className="settings-grid">
        <section className="settings-card data-card">
          <div className="settings-title">
            <span className="settings-icon green">
              <Database size={20} />
            </span>
            <div>
              <h3>本地数据</h3>
              <p>不用登录，换设备时通过文件迁移</p>
            </div>
          </div>

          <div className="storage-visual">
            <div className="storage-ring">
              <HardDriveDownload size={25} />
            </div>
            <div>
              <span>当前备份大小</span>
              <strong>{storageLabel}</strong>
              <small>包含全部词库进度与学习记录</small>
            </div>
          </div>

          <button className="data-action" type="button" onClick={onExport}>
            <span className="data-action-icon">
              <Download size={19} />
            </span>
            <span>
              <strong>导出完整备份</strong>
              <small>生成可导入的 JSON 文件</small>
            </span>
            <FileJson size={18} />
          </button>

          <button className="data-action" type="button" onClick={() => inputRef.current?.click()}>
            <span className="data-action-icon">
              <Upload size={19} />
            </span>
            <span>
              <strong>从备份恢复</strong>
              <small>会覆盖当前浏览器里的学习数据</small>
            </span>
            <FileJson size={18} />
          </button>
          <input
            ref={inputRef}
            accept="application/json,.json"
            hidden
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImport(file);
              event.target.value = "";
            }}
          />

          <button className="link-row" type="button" onClick={onRequestPersistentStorage}>
            <ShieldCheck size={17} />
            请求浏览器持久保存数据
            <span>减少清理缓存导致的丢失</span>
          </button>
        </section>

        <section className="settings-card install-card">
          <span className="install-art" aria-hidden="true">
            <MonitorDown size={32} />
            <span />
          </span>
          <div>
            <p className="eyebrow">APP-LIKE</p>
            <h3>装到桌面，离线也能背。</h3>
            <p>
              拾词是 PWA。安装后可以全屏打开，断网时词库和本地进度仍然可用。
            </p>
          </div>
          <button className="soft-button" type="button" onClick={onInstall}>
            {canInstall ? "立即安装" : "查看安装方法"}
          </button>
        </section>

        <section className="settings-card about-card">
          <div className="settings-title">
            <span className="settings-icon coral">
              <BookOpenText size={20} />
            </span>
            <div>
              <h3>词库来源</h3>
              <p>演示词库共 3 本，每本 100 词</p>
            </div>
          </div>
          <div className="source-row">
            <span>
              <strong>{vocabularySource.name}</strong>
              <small>{vocabularySource.license} · 音标与中文释义</small>
            </span>
            <a href={vocabularySource.url} target="_blank" rel="noreferrer">
              查看来源
            </a>
          </div>
          <div className="warning-row">
            <Info size={17} />
            <span>
              当前是交互演示版。词库内容来自开源项目，词义可能存在机械词典痕迹，正式使用时可替换为自建词库。
            </span>
          </div>
          <button className="danger-text-button" type="button" onClick={onReset}>
            清空当前词库的学习进度
          </button>
        </section>
      </div>
    </div>
  );
}

