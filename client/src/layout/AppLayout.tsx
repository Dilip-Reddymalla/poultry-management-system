import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/use-auth.js";
import { Home, User, ClipboardList, Camera } from "lucide-react";
import { MenuIcon, SignOutIcon } from "../components/icons.js";
import { Button } from "../components/ui.js";
import { useToast } from "../components/use-toast.js";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher.js";
import { InstallButton } from "../pwa/InstallButton.js";
import { OfflineNotice } from "../pwa/OfflineNotice.js";
import { NotificationBell } from "../components/NotificationBell.js";
import { SaveStateChip } from "../components/SaveStateChip.js";
import { AttendanceAvatar } from "../features/attendance/AttendanceAvatar.js";
import { Sidebar } from "./Sidebar.js";

export function AppLayout(): React.ReactElement {
  const { t } = useTranslation();
  const { user, can, signOut } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isExecutive = Boolean(
    user?.isSystemAdmin || user?.scope.level === "COMPANY" || user?.role === "Company Admin",
  );

  // Listen for push notifications forwarded by service worker
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    function handleSwMessage(event: MessageEvent) {
      if (event.data && event.data.type === "PUSH_NOTIFICATION_RECEIVED") {
        const payload = event.data.payload || {};
        // Play notification chime
        try {
          const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(587.33, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
          gain.gain.setValueAtTime(0.18, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.45);
        } catch {
          // ignore audio failure
        }
        notify("info", `${payload.title || "Notification"}: ${payload.body || "New update received"}`);
      }
    }

    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
    };
  }, [notify]);

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);

    try {
      await signOut();
      notify("info", t("common.signedOut"));
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className={drawerOpen ? "shell shell--drawer-open" : "shell"}>
      <aside className="shell__sidebar">
        <Sidebar
          onNavigate={() => {
            setDrawerOpen(false);
          }}
        />
      </aside>

      <button
        type="button"
        className="shell__scrim"
        aria-label={t("nav.closeMenu")}
        onClick={() => {
          setDrawerOpen(false);
        }}
      />

      <div className="shell__main">
        <header className="topbar">
          <button
            type="button"
            className="topbar__menu"
            onClick={() => {
              setDrawerOpen((open) => !open);
            }}
          >
            <MenuIcon />
            <span className="visually-hidden">{t("nav.menu")}</span>
          </button>

          <div className="topbar__spacer" />

          <SaveStateChip />

          <LanguageSwitcher />

          <NotificationBell />

          <InstallButton />

          <div className="topbar__user">
            <AttendanceAvatar
              photoUrl={user?.employee.photoUrl ?? null}
              name={user?.employee.name ?? ""}
              type="EMPLOYEE"
              size={32}
            />
            <span className="topbar__identity">
              <span className="topbar__name">{user?.employee.name}</span>
              <span className="topbar__email">{user?.email}</span>
            </span>
          </div>

          <Button
            variant="ghost"
            onClick={handleSignOut}
            busy={signingOut}
            aria-label={t("nav.signOut")}
          >
            <SignOutIcon className="button__icon" />
            <span className="button__label">{t("nav.signOut")}</span>
          </Button>
        </header>

        <main className="content">
          <OfflineNotice />
          <Outlet />
        </main>

        {!isExecutive ? (
          <nav className="mobile-tabbar" aria-label="Quick navigation">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                isActive ? "mobile-tabbar__item mobile-tabbar__item--active" : "mobile-tabbar__item"
              }
            >
              <Home size={20} aria-hidden="true" />
              <span>{t("nav.dashboard")}</span>
            </NavLink>
            {can("attendance:create") ? (
              <NavLink
                to="/attendance/face"
                className={({ isActive }) =>
                  isActive ? "mobile-tabbar__item mobile-tabbar__item--active" : "mobile-tabbar__item"
                }
              >
                <Camera size={20} aria-hidden="true" />
                <span>{t("nav.faceAttendance")}</span>
              </NavLink>
            ) : null}
            {can("attendance:view") ? (
              <NavLink
                to="/attendance"
                end
                className={({ isActive }) =>
                  isActive ? "mobile-tabbar__item mobile-tabbar__item--active" : "mobile-tabbar__item"
                }
              >
                <ClipboardList size={20} aria-hidden="true" />
                <span>{t("nav.attendanceList")}</span>
              </NavLink>
            ) : null}
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                isActive ? "mobile-tabbar__item mobile-tabbar__item--active" : "mobile-tabbar__item"
              }
            >
              <User size={20} aria-hidden="true" />
              <span>{t("nav.myProfile")}</span>
            </NavLink>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
