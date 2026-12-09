import SupabaseConfigGuard from "@/app/dashboard/components/SupabaseConfigGuard";
import DashboardShell from "@/app/dashboard/DashboardShell";

// El shell vive en el layout para conservar su estado al cambiar de módulo; renderiza la vista según la URL.
export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <SupabaseConfigGuard>
      <DashboardShell />
      {children}
    </SupabaseConfigGuard>
  );
}
