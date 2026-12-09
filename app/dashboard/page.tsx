import { redirect } from "next/navigation";

// Ruta antigua: cada módulo tiene ahora su propia URL.
export default function DashboardRedirect() {
  redirect("/inicio");
}
