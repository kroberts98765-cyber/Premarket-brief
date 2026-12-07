/**
 * APP IDENTITY: change the name here and it updates everywhere (header, login, browser tab).
 * The logo shows `kicker` as a small word before `name` (e.g. "THE Market Brief").
 */
export const APP = {
  name: "Market Brief",
  /** Small word shown above/before the name in the logo. Empty string to hide it. */
  kicker: "The",
  tagline: "Calm, top-down market research",
  footer: "Research tool only, not financial advice.",
};

/** Full name for the browser tab, Home Screen and screen readers, e.g. "The Market Brief". */
export const APP_FULL_NAME = [APP.kicker, APP.name].filter(Boolean).join(" ");
