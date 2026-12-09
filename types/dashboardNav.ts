export type DashboardMenuKey =
  | "dashboard"
  | "users"
  | "org"
  | "iper"
  | "artp"
  | "docs"
  | "apr"
  | "techDocs"
  | "processSafety";

/** URL propia de cada módulo; cada una tiene su carpeta en app/(platform)/. */
export const DASHBOARD_MENU_PATHS: Record<DashboardMenuKey, string> = {
  dashboard: "/inicio",
  iper: "/miper",
  artp: "/artp",
  docs: "/planificacion-gestion-preventiva",
  techDocs: "/documentacion-tecnica",
  processSafety: "/seguridad-procesos",
  apr: "/apr-virtual",
  users: "/usuarios",
  org: "/estructura-organizacional",
};

export function getMenuKeyFromPath(pathname: string | null): DashboardMenuKey {
  const entry = Object.entries(DASHBOARD_MENU_PATHS).find(([, path]) => pathname === path);
  return (entry?.[0] as DashboardMenuKey | undefined) ?? "dashboard";
}

/** Configuración de cuenta: reemplaza el sidebar principal (Figma › Configuración). */
export const ACCOUNT_SETTINGS_PATH = "/configuracion/cuenta";

export function isAccountSettingsPath(pathname: string | null): boolean {
  return pathname?.startsWith("/configuracion") ?? false;
}

export function isDashboardPath(pathname: string | null): boolean {
  return Object.values(DASHBOARD_MENU_PATHS).includes(pathname ?? "") || isAccountSettingsPath(pathname);
}

/** Módulos de la sección Gestión técnica del sidebar */
export const TECHNICAL_MANAGEMENT_MENU_KEYS: DashboardMenuKey[] = [
  "iper",
  "artp",
  "docs",
  "techDocs",
  "apr",
];

export function isTechnicalManagementMenu(key: DashboardMenuKey): boolean {
  return TECHNICAL_MANAGEMENT_MENU_KEYS.includes(key);
}
