import { useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Monitor } from "lucide-react";
import { listSessions, revokeSession, logoutAll, type SessionInfo } from "../../api/auth.js";
import { useToast } from "../../components/use-toast.js";
import { Button } from "../../components/ui.js";
import { SpeakButton } from "../../components/SpeakButton.js";

/**
 * Lists the account's active sessions (refresh tokens) and lets the user revoke
 * individual sessions or log out of all devices.
 */
export function ProfileSessionsPanel(): React.ReactElement {
  const { t } = useTranslation();
  const { notify } = useToast();
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSessions();
      setSessions(res.sessions);
    } catch {
      notify("error", t("profile.sessions.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRevoke = async (id: string) => {
    setBusyId(id);
    try {
      await revokeSession(id);
      notify("success", t("profile.sessions.revoked"));
      await load();
    } catch {
      notify("error", t("profile.sessions.revokeFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const handleLogoutAll = async () => {
    setBusyId("*");
    try {
      await logoutAll();
      notify("success", t("profile.sessions.logoutAllSuccess"));
      await load();
    } catch {
      notify("error", t("profile.sessions.logoutAllFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <section className="ph-section">
      <div className="ph-section__header">
        <h2 className="ph-section__title">{t("profile.sessions.title")} <SpeakButton labelKey="profile.sessions.title" /></h2>
        <p className="ph-section__sub">
          {t("profile.sessions.subtitle")} <SpeakButton labelKey="profile.sessions.subtitle" />
        </p>
      </div>

      <div className="stack" style={{ gap: "0.75rem" }}>
        {loading ? (
          <p className="muted">{t("profile.sessions.loading")} <SpeakButton labelKey="profile.sessions.loading" /></p>
        ) : sessions.length === 0 ? (
          <p className="muted">{t("profile.sessions.none")} <SpeakButton labelKey="profile.sessions.none" /></p>
        ) : (
          sessions.map((s) => (
            <div
              key={s.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
                padding: "0.6rem 0.9rem",
                border: "1px solid var(--line)",
                borderRadius: "var(--radius)",
                background: "var(--surface)",
              }}
            >
              <div>
                <div style={{ fontSize: "0.9rem", fontWeight: 600 }}>
                  <Monitor size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> {s.deviceName ?? t("profile.sessions.unknownDevice")}
                </div>
                <div className="muted" style={{ fontSize: "0.75rem" }}>
                  {t("profile.sessions.meta", {
                    signedIn: formatDate(s.createdAt),
                    expires: formatDate(s.expiresAt),
                  })}
                </div>
              </div>
              <Button
                variant="ghost"
                onClick={() => handleRevoke(s.id)}
                busy={busyId === s.id}
              >
                {t("profile.sessions.revoke")}
              </Button>
            </div>
          ))
        )}

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="secondary" onClick={handleLogoutAll} busy={busyId === "*"}>
            {t("profile.sessions.logoutAll")}
          </Button>
        </div>
      </div>
    </section>
  );
}
