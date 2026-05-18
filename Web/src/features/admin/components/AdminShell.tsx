import type { ReactNode } from "react";

import { roleLabels } from "@/lib/school";
import type { Profile } from "@/lib/types";
import { views } from "../constants";
import type { ViewKey } from "../types";

type AdminShellProps = {
  activeView: ViewKey;
  children: ReactNode;
  error: string;
  isLoading: boolean;
  notice: string;
  onRefresh: () => void;
  onSignOut: () => void;
  profile: Profile;
  setView: (view: ViewKey) => void;
};

export function AdminShell({
  activeView,
  children,
  error,
  isLoading,
  notice,
  onRefresh,
  onSignOut,
  profile,
  setView,
}: AdminShellProps) {
  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1 className="brand-title">Quran School</h1>
          <p className="brand-subtitle">
            {profile.full_name} - {roleLabels[profile.role]}
          </p>
        </div>

        <nav className="nav-list" aria-label="Admin navigation">
          {views.map((item) => (
            <button
              className={`nav-button ${activeView === item.key ? "active" : ""}`}
              key={item.key}
              onClick={() => setView(item.key)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="button secondary" onClick={onRefresh} type="button">
            Refresh data
          </button>
          <button className="button danger" onClick={onSignOut} type="button">
            Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h2 className="page-title">
              {views.find((item) => item.key === activeView)?.label}
            </h2>
            <p className="muted">Director and administration workspace</p>
          </div>
          {isLoading ? <span className="badge">Loading</span> : null}
        </div>

        {notice ? <div className="notice">{notice}</div> : null}
        {error ? <div className="notice error">{error}</div> : null}

        {children}
      </main>
    </div>
  );
}
