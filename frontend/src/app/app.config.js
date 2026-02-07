const appConfig = {
  appName: "MeetInsight",

  /**
   * IMPORTANT:
   * - MUST be relative path
   * - Allows Vite proxy to work
   * - Keeps cookies same-origin
   * - Fixes ALL 401 issues
   */
  apiBaseUrl: "/api",

  enableAuth: true,
  enableAI: true,
  defaultTheme: "dark",
};

export default appConfig;
