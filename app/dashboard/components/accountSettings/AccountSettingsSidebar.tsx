"use client";

import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import {
  LuBell,
  LuChartPie,
  LuChevronLeft,
  LuCircleUser,
  LuShieldCheck,
  LuSlidersHorizontal,
} from "react-icons/lu";
import { ACCOUNT_SETTINGS_PATH, DASHBOARD_MENU_PATHS } from "@/types/dashboardNav";

type SettingsItem = { label: string; icon: typeof LuBell; href?: string };

// Figma › Configuración › Sidebar-configuración. Sin href = sección aún no implementada.
const GROUPS: { title: string; items: SettingsItem[] }[] = [
  {
    title: "Mi cuenta",
    items: [
      { label: "Cuenta", icon: LuCircleUser, href: ACCOUNT_SETTINGS_PATH },
      { label: "Seguridad", icon: LuShieldCheck },
      { label: "Uso", icon: LuChartPie },
    ],
  },
  {
    title: "Aplicación",
    items: [
      { label: "Preferencias", icon: LuSlidersHorizontal },
      { label: "Notificaciones", icon: LuBell },
    ],
  },
];

export default function AccountSettingsSidebar({
  pathname,
  mobileOpen,
  collapsed,
  onNavigate,
}: {
  pathname: string | null;
  mobileOpen: boolean;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  return (
    <aside
      className={clsx(
        "w-[270px] flex-shrink-0 flex-col gap-10 self-start rounded-2xl bg-white p-3 shadow-xs",
        mobileOpen ? "fixed inset-y-2 left-2 z-50 flex overflow-y-auto" : "hidden",
        collapsed ? "lg:hidden" : "lg:static lg:z-30 lg:flex"
      )}
    >
      <div className="flex h-10 items-center px-3">
        <Link href={DASHBOARD_MENU_PATHS.dashboard} title="LifeOn" onClick={onNavigate}>
          <Image src="/images/logo-oficial.png" alt="LifeOn" width={78} height={22} className="h-[22px] w-auto object-contain" />
        </Link>
      </div>

      <nav className="flex flex-col gap-7" aria-label="Configuración de cuenta">
        <div className="flex flex-col gap-3">
          <Link
            href={DASHBOARD_MENU_PATHS.dashboard}
            onClick={onNavigate}
            className="flex h-10 w-fit items-center gap-1 rounded-lg px-3 text-sm font-medium text-secondary transition hover:bg-teal-50"
          >
            <LuChevronLeft className="size-4" aria-hidden />
            Volver a LifeOn
          </Link>
          <p className="pl-[11px] text-base font-medium text-neutral-primary">Configuración de cuenta</p>
        </div>

        {GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-2">
            <p className="px-[11px] text-xs uppercase text-neutral-secondary">{group.title}</p>
            <ul className="flex flex-col gap-1">
              {group.items.map(({ label, icon: Icon, href }) => {
                const active = href === pathname;
                const content = (
                  <>
                    <Icon className="size-5 shrink-0" aria-hidden />
                    <span className="truncate">{label}</span>
                  </>
                );
                return (
                  <li key={label}>
                    {href ? (
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={clsx(
                          "flex h-[42px] items-center gap-2 rounded-lg px-3 text-base transition hover:bg-grey-100",
                          active ? "font-medium text-primary" : "text-neutral-primary"
                        )}
                      >
                        {content}
                      </Link>
                    ) : (
                      <span
                        aria-disabled
                        className="flex h-[42px] cursor-not-allowed items-center gap-2 px-3 text-base text-neutral-disabled"
                      >
                        {content}
                        <span className="ml-auto rounded-full bg-grey-200 px-2 text-[10px] leading-[18px] text-neutral-tertiary">
                          Próximamente
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
