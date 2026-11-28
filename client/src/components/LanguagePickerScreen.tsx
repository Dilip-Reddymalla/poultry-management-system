import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/use-auth.js";

/**
 * First-run language selection.
 *
 * Replaces the small EN/తె/हि toggle in the header as the primary language
 * control: a new user sees three large buttons before any app screen loads.
 * The choice is persisted to localStorage (mirroring i18nextLng) and, once the
 * account preference API is in place (S3), patched to the user's profile.
 *
 * Accessibility: buttons are 48px tall with visible text in each language, so
 * a semi-literate user can pick by reading the word in their own script.
 */
export function LanguagePickerScreen(): React.ReactElement {
  const { i18n, t } = useTranslation();
  const { user } = useAuth();

  const choose = (code: string): void => {
    i18n.changeLanguage(code);
    try {
      localStorage.setItem("i18nextLng", code);
      localStorage.setItem("poultryops_language_chosen", "1");
    } catch {
      // ignore storage errors
    }

    if (user?.id) {
      // S3: persist the choice to the account. The endpoint is created with the
      // server work; failures degrade gracefully to the local preference.
      void fetch("/api/auth/language", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage: code }),
      }).catch(() => {
        /* local preference already saved */
      });
    }
  };

  const languages = [
    { code: "en", label: "English" },
    { code: "te", label: "తెలుగు" },
    { code: "hi", label: "हिंदी" },
  ] as const;

  return (
    <div className="lang-picker">
      <div className="lang-picker__card">
        <p className="lang-picker__title">{t("language.choose")}</p>
        <p className="lang-picker__sub">{t("language.chooseHint")}</p>
        <div className="lang-picker__options">
          {languages.map(({ code, label }) => (
            <button
              key={code}
              type="button"
              className="lang-picker__option"
              onClick={() => choose(code)}
            >
              <span className="lang-picker__option-label">{label}</span>
              <span className="lang-picker__option-native">
                {code === "en" ? "English" : ""}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
