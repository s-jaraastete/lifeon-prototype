"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import clsx from "clsx";
import {
  LuHouse,
  LuFileText,
  LuAtom,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuMenu,
  LuSearch,
  LuBell,
  LuCircleHelp,
  LuSlidersHorizontal,
  LuUserRound,
  LuTable,
  LuFolderTree,
  LuFlame,
  LuBuilding2,
  LuLock,
  LuClipboardList,
  LuChartNoAxesColumnIncreasing,
  LuUsers,
} from "react-icons/lu";

import dynamic from "next/dynamic";
import { hasLifeOnAiSession } from "@/lib/auth/lifeonSessionClient";

import HomeView from "./components/home/HomeView";
import type { ArtpPrefillFromIper } from "./components/artp/ArtpHomeView";
import AprVirtualDrawer from "./components/aprVirtual/AprVirtualDrawer";
import AprVirtualSessionPrompt from "./components/AprVirtualSessionPrompt";

const IperMatrixView = dynamic(() => import("./components/IperMatrixView"), {
  loading: () => (
    <div className="p-8 text-sm text-gray-500">Cargando Matriz IPER…</div>
  ),
});
const ArtpHomeView = dynamic(() => import("./components/artp/ArtpHomeView"), {
  loading: () => <div className="p-8 text-sm text-gray-500">Cargando ARTP…</div>,
});
const PreventiveDocsView = dynamic(() => import("./components/PreventiveDocsView"), {
  loading: () => (
    <div className="p-8 text-sm text-gray-500">Cargando planificación…</div>
  ),
});
const AprVirtualView = dynamic(() => import("./components/AprVirtualView"));
const OrgStructureView = dynamic(() => import("./components/OrgStructureView"), {
  loading: () => (
    <div className="p-8 text-sm text-gray-500">Cargando estructura…</div>
  ),
});
const UsersView = dynamic(() => import("./components/UsersView"));
const ProcessSafetyView = dynamic(() => import("./components/processSafety/ProcessSafetyView"));
const TechnicalDocsView = dynamic(() => import("./components/TechnicalDocsView"), {
  loading: () => (
    <div className="p-8 text-sm text-gray-500">Cargando documentación…</div>
  ),
});
import InitialOnboardingWizard from "./components/onboarding/InitialOnboardingWizard";
import InteractivePlatformTour from "./components/onboarding/InteractivePlatformTour";
import SupabaseSyncModal from "./components/SupabaseSyncModal";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { useOrgStructure } from "@/hooks/useOrgStructure";
import { logoutActiveUser, resetTestAccount, isResetAllowedForUser, getScopedStorageKey } from "@/lib/auth/authService";
import { signOutLifeOn } from "@/lib/auth/lifeonAuth";
import { queryClient } from "@/providers/ReactQueryProvider";
import { clearDashboardQueryCache } from "@/lib/dashboard/clearDashboardCaches";
import {
  NotificationsDropdown,
  AlertsDropdown,
  UserProfileDropdown,
  GlobalSearchDropdown,
  HelpModal,
  FilterWorkplaceModal,
  AccountModal,
  SettingsModal,
  SubscriptionUpgradeModal,
  ResetAccountConfirmModal,
  NotificationItem,
} from "./components/TopBarModals";

import {
  type DashboardMenuKey,
  DASHBOARD_MENU_PATHS,
  getMenuKeyFromPath,
  isAccountSettingsPath,
  isTechnicalManagementMenu,
} from "@/types/dashboardNav";
import AccountSettingsSidebar from "./components/accountSettings/AccountSettingsSidebar";
import AccountSettingsView from "./components/accountSettings/AccountSettingsView";
import SetupGuide from "./components/onboarding/SetupGuide";
import SetupGuideCompanion from "./components/onboarding/SetupGuideCompanion";
import { useSetupGuideProgress } from "@/hooks/useSetupGuideProgress";
import type { SetupGuidePreferences } from "@/types/preferences";

type NavItemConfig = {
  key: DashboardMenuKey;
  label: string;
  title: string;
  icon: typeof LuHouse;
  showIaBadge?: boolean;
};

type NavSectionConfig = {
  id: string;
  title: string;
  items: NavItemConfig[];
};

// Orden y nombres según Figma "Plataforma LifeOn V2" › Sidebar.
const NAV_SECTIONS: NavSectionConfig[] = [
  {
    id: "tecnica",
    title: "",
    items: [
      { key: "dashboard", label: "Inicio", title: "Inicio", icon: LuHouse },
      { key: "iper", label: "Matriz IPER", title: "Matriz IPER", icon: LuTable },
      { key: "artp", label: "ARTP (Análisis de Riesgo)", title: "ARTP (Análisis de Riesgo)", icon: LuClipboardList },
      {
        key: "docs",
        label: "Planificación y Gestión Preventiva",
        title: "Planificación y Gestión Preventiva",
        icon: LuChartNoAxesColumnIncreasing,
      },
      { key: "techDocs", label: "Documentación Técnica", title: "Documentación Técnica", icon: LuFileText },
      { key: "processSafety", label: "Seguridad de Procesos", title: "Seguridad de Procesos", icon: LuFlame },
      { key: "apr", label: "APR Virtual", title: "APR Virtual", icon: LuAtom, showIaBadge: true },
    ],
  },
  {
    id: "config",
    title: "Configuración",
    items: [
      { key: "users", label: "Usuarios", title: "Usuarios", icon: LuUsers },
      { key: "org", label: "Estructura organizacional", title: "Estructura organizacional", icon: LuFolderTree },
    ],
  },
];

export default function DashboardShell() {
  const router = useRouter();
  const { data: session } = useSession();
  const { preferences, isLoaded, resetOnboarding, updatePreferences, currentUser } = useLifeOnPreferences();

  // Estado para el tutorial interactivo
  const [isTourOpen, setIsTourOpen] = useState(false);

  // Iniciar automáticamente el tutorial cuando el onboarding acaba de ser completado
  useEffect(() => {
    if (isLoaded && preferences.onboardingCompleted && !preferences.tourCompleted) {
      const timer = setTimeout(() => {
        setIsTourOpen(true);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isLoaded, preferences.onboardingCompleted, preferences.tourCompleted]);

  const [isSetupGuideOpen, setIsSetupGuideOpen] = useState(false);
  const {
    steps: setupGuideSteps,
    allComplete: setupGuideAllComplete,
    isProgressReady: setupGuideProgressReady,
  } = useSetupGuideProgress();
  const setupGuideDoneCount = setupGuideSteps.filter((s) => s.complete).length;

  const patchSetupGuide = (patch: Partial<SetupGuidePreferences>) => {
    const prev = preferences.setupGuide;
    updatePreferences({
      setupGuide: {
        completed: patch.completed ?? prev?.completed ?? false,
        dismissed: patch.dismissed ?? prev?.dismissed ?? false,
        completedAt: patch.completedAt !== undefined ? patch.completedAt : prev?.completedAt ?? null,
        technicalStartAcknowledged:
          patch.technicalStartAcknowledged ?? prev?.technicalStartAcknowledged ?? false,
        initialModalShown: patch.initialModalShown ?? prev?.initialModalShown ?? false,
        companionCollapsed: patch.companionCollapsed ?? prev?.companionCollapsed ?? false,
        userFinalized: patch.userFinalized ?? prev?.userFinalized ?? false,
      },
    });
  };

  const setupGuideActive =
    preferences.onboardingCompleted &&
    preferences.tourCompleted &&
    preferences.setupGuide?.userFinalized !== true;

  const technicalModulesLocked = setupGuideActive;

  const openSetupGuideModal = () => {
    setIsSetupGuideOpen(true);
    patchSetupGuide({ initialModalShown: true, companionCollapsed: false });
  };

  const tryOpenSetupGuideModalOnce = () => {
    if (!setupGuideActive) return;
    if (preferences.setupGuide?.initialModalShown) return;
    setTimeout(() => openSetupGuideModal(), 400);
  };

  // Reabrir guía solo si ya se finalizó pero vuelven a faltar pasos (datos ya cargados)
  useEffect(() => {
    if (!isLoaded || !setupGuideProgressReady) return;
    const sg = preferences.setupGuide;
    if (!sg?.userFinalized) return;
    if (setupGuideAllComplete) return;

    patchSetupGuide({
      userFinalized: false,
      completed: false,
      completedAt: null,
      companionCollapsed: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isLoaded,
    setupGuideProgressReady,
    setupGuideAllComplete,
    preferences.setupGuide?.userFinalized,
  ]);

  const handleFinishTour = () => {
    setIsTourOpen(false);
    updatePreferences({ tourCompleted: true });
    tryOpenSetupGuideModalOnce();
  };

  const handleCloseTour = () => {
    setIsTourOpen(false);
    updatePreferences({ tourCompleted: true });
    tryOpenSetupGuideModalOnce();
  };

  const handleMinimizeSetupGuide = () => {
    setIsSetupGuideOpen(false);
    patchSetupGuide({ companionCollapsed: false });
  };

  const handleCompleteSetupGuide = () => {
    setIsSetupGuideOpen(false);
    patchSetupGuide({
      completed: true,
      dismissed: false,
      completedAt: new Date().toISOString(),
      userFinalized: true,
      companionCollapsed: true,
    });
  };

  // Dynamic user data with priority on active multi-tenant user or session
  const userDisplayName = currentUser?.name || session?.user?.name || "Sergio A. Jara Astete";
  const userFirstName = userDisplayName.split(" ")[0] || "Sergio";
  const userEmail =
    session?.user?.email?.trim().toLowerCase() ||
    currentUser?.email?.trim().toLowerCase() ||
    "";

  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Bajo lg el menú es un panel superpuesto con su propio estado; arranca cerrado.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const activeMenu = getMenuKeyFromPath(pathname);
  const inAccountSettings = isAccountSettingsPath(pathname);
  const [artpPrefill, setArtpPrefill] = useState<ArtpPrefillFromIper | null>(null);
  const [isAprDrawerOpen, setIsAprDrawerOpen] = useState(false);
  // Chat que el drawer pide continuar en la pantalla completa de APR Virtual.
  const pendingAprChatRef = useRef<string | null>(null);
  const [aiSessionReady, setAiSessionReady] = useState<boolean | null>(null);

  useEffect(() => {
    void hasLifeOnAiSession().then(setAiSessionReady);
  }, []);

  const navigateToMenu = useCallback(
    (key: DashboardMenuKey) => {
      setMobileNavOpen(false);
      pendingAprChatRef.current = null;
      if (technicalModulesLocked && isTechnicalManagementMenu(key)) {
        openSetupGuideModal();
        return;
      }
      router.push(DASHBOARD_MENU_PATHS[key]);
    },
    [technicalModulesLocked, router]
  );

  useEffect(() => {
    if (!technicalModulesLocked) return;
    if (isTechnicalManagementMenu(activeMenu)) {
      router.replace(DASHBOARD_MENU_PATHS.dashboard);
    }
  }, [technicalModulesLocked, activeMenu, router]);

  const { workCenters } = useOrgStructure();
  const wpStorageKey = useMemo(
    () => getScopedStorageKey("lifeon_active_workplace", currentUser?.orgId),
    [currentUser?.orgId]
  );
  const [activeWorkplace, setActiveWorkplace] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(wpStorageKey);
      if (saved && (saved === "Todos los Centros de Trabajo" || workCenters.some((wc) => wc.name === saved))) {
        setActiveWorkplace(saved);
        return;
      }
    }

    if (workCenters.length === 0) {
      setActiveWorkplace("");
    } else if (workCenters.length === 1) {
      setActiveWorkplace(workCenters[0].name);
    } else {
      setActiveWorkplace("Todos los Centros de Trabajo");
    }
  }, [workCenters, wpStorageKey]);

  const handleSelectWorkplace = (wp: string) => {
    setActiveWorkplace(wp);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(wpStorageKey, wp);
    }
  };

  // Top Bar Dropdown & Modal States
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);

  // Notifications State
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: "1",
      title: "Nueva actualización en Matriz IPER",
      desc: "Se registraron 2 nuevos controles para Montaje en Altura en Obra Central.",
      time: "Hace 15 min",
      read: false,
      type: "alert",
    },
    {
      id: "2",
      title: "Programa SST DS 44 Cumplido al 94%",
      desc: "Las inspecciones mensuales de andamios fueron aprobadas con éxito.",
      time: "Hace 2 horas",
      read: false,
      type: "success",
    },
    {
      id: "3",
      title: "Nuevo procedimiento PTS cargado",
      desc: "PTS-ALT-01 listo para descarga y difusión en faena.",
      time: "Ayer",
      read: true,
      type: "info",
    },
  ]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleLogout = async () => {
    const orgId = currentUser?.orgId;
    clearDashboardQueryCache(queryClient);
    await signOutLifeOn();
    logoutActiveUser(orgId);
    if (session) {
      await signOut({ redirect: false });
    }
    router.push("/login");
  };

  const closeAllDropdowns = () => {
    setIsNotificationsOpen(false);
    setIsAlertsOpen(false);
    setIsProfileOpen(false);
    setIsSearchDropdownOpen(false);
  };

  // Close dropdowns when clicking outside
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        closeAllDropdowns();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Pantalla de carga mientras se recuperan preferencias de localStorage
  if (!isLoaded) {
    return (
      <div className="w-full h-screen min-h-screen bg-[#EDF7F5] flex items-center justify-center font-[family-name:var(--font-poppins)]">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
          <span className="text-xs font-semibold text-teal-800">Cargando LifeOn...</span>
        </div>
      </div>
    );
  }

  // Si es la primera vez y el onboarding no ha sido completado, desplegar el asistente
  if (isLoaded && !preferences.onboardingCompleted) {
    return (
      <InitialOnboardingWizard
        userDefaultOrgName={activeWorkplace}
        onCompleted={() => {
          setIsTourOpen(true);
        }}
      />
    );
  }

  return (
    <div className="w-full h-screen min-h-screen bg-[#EDF7F5] flex p-2 sm:p-3 gap-3 overflow-hidden font-[family-name:var(--font-poppins)]">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
        />
      )}
      {/* Sidebar Izquierdo: en Configuración de cuenta se reemplaza por su propio sidebar (Figma) */}
      {inAccountSettings ? (
        <AccountSettingsSidebar
          pathname={pathname}
          mobileOpen={mobileNavOpen}
          collapsed={!sidebarOpen}
          onNavigate={() => setMobileNavOpen(false)}
        />
      ) : (
      <aside
        id="tour-sidebar"
        className={clsx(
          "bg-white rounded-2xl flex-col justify-between p-4 shadow-xs transition-[width] duration-200 flex-shrink-0",
          mobileNavOpen ? "flex fixed inset-y-2 left-2 z-50 w-64 overflow-y-auto" : "hidden",
          "lg:flex lg:static lg:z-30",
          sidebarOpen ? "lg:w-60" : "lg:w-20 lg:items-center"
        )}
      >
        <div className="w-full flex flex-col">
          {/* Logo LifeOn / isotipo (cambio automático al colapsar el sidebar) */}
          <div
            className={clsx(
              "flex items-center pt-2 mb-8 transition-all duration-200",
              sidebarOpen ? "px-2 justify-start" : "justify-center w-full"
            )}
          >
            <Link href="/" className="flex items-center select-none" title="LifeOn">
              {sidebarOpen ? (
                <Image
                  src="/images/logo-oficial.png"
                  alt="LifeOn"
                  width={120}
                  height={34}
                  priority
                  className="h-[34px] w-auto object-contain"
                />
              ) : (
                <Image
                  src="/images/isotipo-oficial.png"
                  alt="LifeOn"
                  width={36}
                  height={36}
                  priority
                  className="h-9 w-9 object-contain"
                />
              )}
            </Link>
          </div>

          {/* Menú de Navegación */}
          <nav className="flex flex-col w-full">
            {NAV_SECTIONS.map((section, sectionIdx) => (
              <div key={section.id} className={clsx(sectionIdx > 0 && (sidebarOpen ? "mt-6" : "mt-2"))}>
                {!section.title ? null : sidebarOpen ? (
                  <p className="text-xs font-normal uppercase text-grey-800 px-3 mb-2 flex items-center gap-1.5">
                    <span>{section.title}</span>
                    {section.id === "tecnica" && technicalModulesLocked && (
                      <LuLock className="w-3 h-3 text-amber-600" aria-hidden />
                    )}
                  </p>
                ) : (
                  sectionIdx > 0 && <div className="h-2 mx-2 border-t border-gray-200/80" aria-hidden />
                )}
                <div className="flex flex-col gap-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeMenu === item.key;
                    const isLocked =
                      technicalModulesLocked && isTechnicalManagementMenu(item.key);
                    const baseClass = clsx(
                      "flex items-center gap-3 px-3 py-3 rounded-lg text-base transition w-full text-left",
                      item.showIaBadge && sidebarOpen && "justify-between",
                      isLocked
                        ? "text-gray-500 cursor-pointer hover:bg-amber-50/60"
                        : "cursor-pointer",
                      !isLocked &&
                        (isActive
                          ? "text-red-500 font-medium"
                          : "text-grey-950 hover:bg-grey-100")
                    );
                    return (
                      <button
                        key={item.key}
                        id={item.key === "apr" ? "tour-apr-quick" : undefined}
                        aria-current={isActive ? "page" : undefined}
                        type="button"
                        title={
                          isLocked
                            ? "Completa la guía de primeros pasos para desbloquear"
                            : item.title
                        }
                        onClick={() => navigateToMenu(item.key)}
                        className={baseClass}
                      >
                        {item.showIaBadge ? (
                          <>
                            <div className="flex items-center gap-3 min-w-0">
                              <Icon className="w-5 h-5 flex-shrink-0" />
                              {sidebarOpen && <span className="truncate">{item.label}</span>}
                            </div>
                            {sidebarOpen && (
                              <span className="flex items-center gap-1 flex-shrink-0">
                                {isLocked && <LuLock className="w-3.5 h-3.5 text-amber-600" />}
                                <span className="bg-blue-100 text-blue-600 text-[10px] leading-[18px] font-medium px-1.5 rounded">
                                  IA
                                </span>
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <Icon className="w-5 h-5 flex-shrink-0" />
                            {sidebarOpen && <span className="truncate">{item.label}</span>}
                            {sidebarOpen && isLocked && (
                              <LuLock className="w-3.5 h-3.5 text-amber-600 ml-auto flex-shrink-0" />
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {setupGuideActive && (
            <button
              type="button"
              onClick={openSetupGuideModal}
              title="Primeros pasos en LifeOn"
              className={clsx(
                "mt-4 w-full rounded-xl border border-amber-200/90 bg-amber-50/90 hover:bg-amber-100/90 transition cursor-pointer text-left",
                sidebarOpen ? "px-3 py-2.5" : "p-2 flex justify-center"
              )}
            >
              {sidebarOpen ? (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800/80">
                    Puesta en marcha
                  </p>
                  <p className="text-xs font-bold text-amber-950 mt-0.5">Primeros pasos</p>
                  <p className="text-[10px] text-amber-800 mt-1">
                    {setupGuideDoneCount}/{setupGuideSteps.length} completados
                  </p>
                </>
              ) : (
                <span className="text-[10px] font-bold text-amber-800">{setupGuideDoneCount}/{setupGuideSteps.length}</span>
              )}
            </button>
          )}
        </div>

        {/* Sección Inferior del Sidebar */}
        <div className="w-full flex flex-col gap-2 pt-4">
          {sidebarOpen && (
            <button
              type="button"
              onClick={() => setIsSubscriptionModalOpen(true)}
              className="w-full text-left bg-grey-100 border border-grey-300 rounded-lg p-3 cursor-pointer hover:border-grey-500 transition"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" aria-hidden />
                <span className="text-xs leading-5 font-medium text-grey-950">Suscripción activa</span>
              </div>
              <p className="text-[10px] leading-[18px] text-grey-800 pl-4">
                Próxima renovación: 01-01-2027
              </p>
            </button>
          )}

          <p className="text-xs text-grey-800 text-center mt-4">
            {sidebarOpen ? "V.2.0.0" : "2.0"}
          </p>
        </div>
      </aside>
      )}

      {/* Contenedor Principal */}
      <main className="flex-1 min-w-0 flex flex-col gap-3 overflow-hidden">
        {/* Barra Superior (Top Navigation): fija; mr-4 = gutter de scrollbar (8px) + pr-2 del área de contenido */}
        <header
          ref={headerRef}
          className="h-[60px] flex-shrink-0 mr-4 bg-white rounded-2xl px-2.5 sm:px-5 flex items-center justify-between shadow-[0_6px_16px_-4px_rgba(0,0,0,0.02)] gap-2 sm:gap-3 relative z-30"
        >
          {/* Lado Izquierdo */}
          <div className="flex items-center gap-3 relative">
            <button
              onClick={() => {
                if (window.matchMedia("(min-width: 1024px)").matches) setSidebarOpen(!sidebarOpen);
                else setMobileNavOpen(true);
              }}
              aria-label="Mostrar u ocultar menú"
              className="w-10 h-10 flex items-center justify-center text-grey-800 hover:bg-grey-100 rounded-lg transition cursor-pointer border border-grey-300"
            >
              <LuMenu className="w-4 h-4 lg:hidden" />
              {sidebarOpen ? (
                <LuPanelLeftClose className="w-4 h-4 hidden lg:block" />
              ) : (
                <LuPanelLeftOpen className="w-4 h-4 hidden lg:block" />
              )}
            </button>

            {/* Logo de la Organización (Solo Identidad Visual, sin acción al hacer clic) */}
            <div
              className="h-9 max-w-[140px] hidden md:flex items-center justify-center overflow-hidden select-none"
              title={preferences.organizationName || "Organización"}
            >
              {preferences.organizationLogo ? (
                <img
                  src={preferences.organizationLogo}
                  alt={preferences.organizationName || "Logo Empresa"}
                  className="max-h-full max-w-full object-contain pointer-events-none"
                />
              ) : (
                <div className="flex items-center gap-1.5 text-gray-500 text-[11px] font-bold">
                  <LuBuilding2 className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                  <span className="truncate max-w-[110px]">
                    {preferences.organizationName || "Empresa"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Buscador Central */}
          <div id="tour-topbar-search" className="relative flex-1 min-w-0 max-w-[390px] ml-auto">
            <LuSearch className="w-5 h-5 text-grey-800 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchDropdownOpen(e.target.value.trim().length > 0);
              }}
              onFocus={() => {
                if (searchQuery.trim().length > 0) setIsSearchDropdownOpen(true);
              }}
              placeholder="Busca en LifeOn…"
              aria-label="Buscar en LifeOn"
              className="w-full h-10 bg-white border border-grey-300 rounded-lg pl-11 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 text-grey-950 placeholder-grey-800 transition"
            />

            {isSearchDropdownOpen && searchQuery.trim().length > 0 && (
              <GlobalSearchDropdown
                query={searchQuery}
                onClose={() => setIsSearchDropdownOpen(false)}
                onNavigateTab={(tab: string) => {
                  navigateToMenu(tab as DashboardMenuKey);
                  setIsSearchDropdownOpen(false);
                }}
              />
            )}
          </div>

          {/* Acciones del Lado Derecho */}
          <div className="flex items-center gap-2 sm:gap-4 relative sm:ml-4">
            {/* APR Virtual: degradado IA/Primario (Azure/100 → Emerald/200). Abre el drawer; en la pantalla de APR no hace falta. */}
            {activeMenu !== "apr" && (
            <button
              type="button"
              onClick={() => setIsAprDrawerOpen(true)}
              title="APR Virtual"
              aria-label="Abrir APR Virtual"
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-gradient-to-r from-azure-100 to-emerald-200 text-grey-950 hover:brightness-95 transition cursor-pointer flex-shrink-0"
            >
              <LuAtom className="w-5 h-5" />
            </button>
            )}

            {/* Notificaciones */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsNotificationsOpen(!isNotificationsOpen);
                  setIsAlertsOpen(false);
                  setIsProfileOpen(false);
                }}
                className="relative w-10 h-10 flex items-center justify-center rounded-lg text-grey-800 hover:bg-grey-100 border border-grey-300 transition cursor-pointer"
                title="Notificaciones"
                aria-label={unreadCount > 0 ? `Notificaciones, ${unreadCount} sin leer` : "Notificaciones"}
                aria-expanded={isNotificationsOpen}
              >
                <LuBell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1.5 bg-red-500 text-white text-[10px] leading-none font-medium min-w-4 h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <NotificationsDropdown
                  notifications={notifications}
                  onMarkAllAsRead={handleMarkAllNotificationsRead}
                  onClose={() => setIsNotificationsOpen(false)}
                  onNavigateTab={(tab) => {
                    navigateToMenu(tab as DashboardMenuKey);
                    setIsNotificationsOpen(false);
                  }}
                />
              )}
            </div>

            {/* Ayuda */}
            <button
              type="button"
              onClick={() => setIsHelpModalOpen(true)}
              className="w-10 h-10 items-center justify-center rounded-lg text-grey-800 hover:bg-grey-100 border border-grey-300 transition cursor-pointer hidden sm:flex"
              title="Centro de Ayuda y Normativa DS 44"
              aria-label="Ayuda y normativa DS 44"
            >
              <LuCircleHelp className="w-5 h-5" />
            </button>

            {/* Filtro global de Centro de Trabajo (botón de filtros en Figma) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(true)}
                disabled={workCenters.length === 0}
                title={workCenters.length === 0 ? "Sin Centros de Trabajo registrados" : `Centro de Trabajo: ${activeWorkplace || "Todos los Centros de Trabajo"}`}
                aria-label={workCenters.length === 0 ? "Sin centros de trabajo" : `Filtrar por centro de trabajo. Actual: ${activeWorkplace || "Todos"}`}
                className="relative w-10 h-10 flex items-center justify-center rounded-lg text-grey-800 hover:bg-grey-100 border border-grey-300 transition cursor-pointer disabled:text-grey-500 disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                <LuSlidersHorizontal className="w-5 h-5" />
                {activeWorkplace && activeWorkplace !== "Todos los Centros de Trabajo" && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-teal-500" aria-hidden />
                )}
              </button>
            </div>

            {/* Avatar Usuario / Perfil */}
            <div id="tour-user-profile" className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(!isProfileOpen);
                  setIsNotificationsOpen(false);
                  setIsAlertsOpen(false);
                }}
                title={`Cuenta: ${userDisplayName}`}
                aria-label={`Cuenta de ${userDisplayName}`}
                aria-expanded={isProfileOpen}
                className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-medium text-xs cursor-pointer hover:ring-2 hover:ring-lavender-300 transition flex-shrink-0"
              >
                {preferences.profilePhoto ? (
                  <img
                    src={preferences.profilePhoto}
                    alt={userDisplayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-lavender-600 text-lavender-300 flex items-end justify-center">
                    <LuUserRound className="w-6 h-6 translate-y-1" aria-hidden />
                  </div>
                )}
              </button>

              {isProfileOpen && (
                <UserProfileDropdown
                  userDisplayName={userDisplayName}
                  userEmail={userEmail}
                  organizationName={preferences.organizationName}
                  organizationLogo={preferences.organizationLogo}
                  profilePhoto={preferences.profilePhoto}
                  onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
                  onOpenSubscriptionModal={() => setIsSubscriptionModalOpen(true)}
                  onOpenHelpModal={() => setIsHelpModalOpen(true)}
                  onOpenDatabaseModal={() => setIsSupabaseModalOpen(true)}
                  onOpenTour={() => setIsTourOpen(true)}
                  onResetTestAccount={() => setIsResetConfirmOpen(true)}
                  onLogout={handleLogout}
                  onClose={() => setIsProfileOpen(false)}
                />
              )}
            </div>
          </div>
        </header>

        {/* Área de contenido con scroll propio: la barra de desplazamiento empieza bajo la barra superior */}
        <div className="flex-1 min-h-0 overflow-y-auto app-scrollbar pr-2 flex flex-col gap-3 pb-20">
        {aiSessionReady === false && (
          <AprVirtualSessionPrompt onReady={() => setAiSessionReady(true)} />
        )}

        {/* Renderizado Condicional de las Vistas según el Menú Activo */}
        {inAccountSettings && (
          <AccountSettingsView userDisplayName={userDisplayName} userEmail={userEmail} />
        )}

        {!inAccountSettings && activeMenu === "dashboard" && (
          <HomeView
            userFirstName={userFirstName}
            activeWorkplace={activeWorkplace}
            workCenters={workCenters}
            onNavigate={navigateToMenu}
            onOpenSetupGuide={() => setIsSetupGuideOpen(true)}
            onOpenTour={() => setIsTourOpen(true)}
          />
        )}

        {/* Vista: Usuarios */}
        {activeMenu === "users" && <UsersView />}

        {/* Vista: Estructura Organizacional */}
        {activeMenu === "org" && <OrgStructureView />}

        {/* Vista: Matriz IPER */}
        {activeMenu === "iper" && (
          <IperMatrixView
            onOpenAprVirtual={() => navigateToMenu("apr")}
            onNavigateToOrg={() => router.push(DASHBOARD_MENU_PATHS.org)}
            onNavigateToArtp={(taskName, matrixId) => {
              setArtpPrefill({ taskName, matrixId });
              router.push(DASHBOARD_MENU_PATHS.artp);
            }}
          />
        )}

        {activeMenu === "artp" && (
          <ArtpHomeView
            initialPrefill={artpPrefill}
            onClearPrefill={() => setArtpPrefill(null)}
          />
        )}

        {/* Vista: Planificación y Gestión Preventiva */}
        {activeMenu === "docs" && <PreventiveDocsView />}

        {/* Vista: APR Virtual con IA */}
        {activeMenu === "apr" && <AprVirtualView getInitialChatId={() => pendingAprChatRef.current} />}

        {/* Vista: Documentación Técnica */}
        {activeMenu === "techDocs" && <TechnicalDocsView />}

        {/* Vista: Seguridad de Procesos */}
        {activeMenu === "processSafety" && <ProcessSafetyView />}
        </div>
      </main>

      {/* Modales Globales */}
      <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        onOpenTour={() => setIsTourOpen(true)}
        onOpenSetupGuide={
          setupGuideActive
            ? () => {
                setIsHelpModalOpen(false);
                openSetupGuideModal();
              }
            : undefined
        }
      />
      <FilterWorkplaceModal
        isOpen={isFilterModalOpen}
        activeWorkplace={activeWorkplace}
        setActiveWorkplace={handleSelectWorkplace}
        workCenters={workCenters}
        onClose={() => setIsFilterModalOpen(false)}
      />
      <AccountModal
        isOpen={isAccountModalOpen}
        userDisplayName={userDisplayName}
        userEmail={userEmail}
        organizationName={preferences.organizationName}
        onClose={() => setIsAccountModalOpen(false)}
      />
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        onOpenOnboarding={() => {
          setIsSettingsModalOpen(false);
          resetOnboarding();
        }}
      />
      <SubscriptionUpgradeModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
      />
      <SupabaseSyncModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
      />
      <ResetAccountConfirmModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={async () => {
          if (!userEmail || !isResetAllowedForUser(userEmail)) {
            return { ok: false, error: "Restablecimiento no permitido para esta cuenta." };
          }
          const result = await resetTestAccount(userEmail);
          if (result.ok) {
            setTimeout(() => {
              setIsResetConfirmOpen(false);
              router.push("/login");
            }, 1400);
            return true;
          }
          return { ok: false, error: result.error };
        }}
      />

      {/* Tutorial Interactivo con Efecto Spotlight */}
      <InteractivePlatformTour
        isOpen={isTourOpen}
        onClose={handleCloseTour}
        onFinish={handleFinishTour}
      />

      {/* Se desmonta en APR Virtual para que no haya dos copias del historial escribiendo a la vez. */}
      {activeMenu !== "apr" && (
        <AprVirtualDrawer
          open={isAprDrawerOpen}
          onClose={() => setIsAprDrawerOpen(false)}
          activeModule={activeMenu}
          onOpenInApr={(chatId) => {
            setIsAprDrawerOpen(false);
            pendingAprChatRef.current = chatId;
            router.push(DASHBOARD_MENU_PATHS.apr);
          }}
        />
      )}

      {setupGuideActive && (
        <SetupGuideCompanion
          collapsed={preferences.setupGuide?.companionCollapsed ?? false}
          onToggleCollapsed={(collapsed) => patchSetupGuide({ companionCollapsed: collapsed })}
          onOpenModal={openSetupGuideModal}
        />
      )}

      <SetupGuide
        isOpen={isSetupGuideOpen}
        onComplete={handleCompleteSetupGuide}
        onMinimize={handleMinimizeSetupGuide}
        onNavigate={navigateToMenu}
        onOpenAccount={() => setIsAccountModalOpen(true)}
      />
    </div>
  );
}
