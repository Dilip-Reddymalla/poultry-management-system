import { useTranslation } from "react-i18next";

/**
 * First-run language selection.
 *
 * Replaces the small EN/తె/हि toggle in the header as the primary language
 * control: a new user sees three large buttons before any app screen loads.
 * The choice is persisted to localStorage (mirroring i18nextLng).
 *
 * Accessibility: buttons are 48px tall with visible text in each language, so
 * a semi-literate user can pick by reading the word in their own script.
 */
export function LanguagePickerScreen(): React.ReactElement {
  const { i18n, t } = useTranslation();

  const choose = (code: string): void => {
    i18n.changeLanguage(code);
    try {
      localStorage.setItem("i18nextLng", code);
      localStorage.setItem("poultryops_language_chosen", "1");
    } catch {
      // ignore storage errors
    }
    // The language choice is read once at App mount, so a plain state update will
    // not leave the picker. Force a full navigation to the login page, which
    // reloads the app and re-evaluates the stored language flag.
    window.location.assign("/login");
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
