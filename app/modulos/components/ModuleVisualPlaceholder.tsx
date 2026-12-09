import type { ReactNode } from "react";
import clsx from "clsx";

// shortcut: visual provisorio con el ícono del módulo, reemplazar por capturas reales de la plataforma cuando existan.
const ModuleVisualPlaceholder = ({ icon, className }: { icon: ReactNode; className?: string }) => (
  <div aria-hidden className={clsx("flex size-full items-center justify-center rounded-xl bg-gray-100", className)}>
    {icon}
  </div>
);

export default ModuleVisualPlaceholder;
