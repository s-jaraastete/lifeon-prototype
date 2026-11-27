import InfoCardsSection from "@/app/components/shared/InfoCardsSection";
import FrequentlyQuestions from "@/app/components/shared/FrequentlyQuestions";
import BannerSection from "@/app/components/shared/BannerSection";
import ModuleHero from "./components/ModuleHero";
import PlanificacionInfo from "./components/PlanificacionInfo";
import PlanificacionToolsSection from "./components/PlanificacionToolsSection";
import EcoSystemSection from "../components/EcoSystemSection";
import WorkFlowPlanificacionSection from "./components/WorkFlowPlanificacionSection";

import infoCardsData from "./data/infoCardsData";
import frequentlyQuestionsPlanificacion from "./data/frequentlyQuestionsPlanificacion";

const PlanificacionPage = () => {
  return (
    <div className="mb-20">
      <ModuleHero />
      <InfoCardsSection
        title={<>Una forma <span className="text-secondary">más simple</span> de gestionar tu programa de trabajo</>}
        description="Úsalo para el plan preventivo anual de tu empresa asignando con un responsable, controlando avances y guardando evidencias. El programa pertenece a la empresa, no a un trabajador."
        cardsData={infoCardsData}
        revealOnScroll
      />
      <PlanificacionInfo />
      <PlanificacionToolsSection />
      <WorkFlowPlanificacionSection />
      <EcoSystemSection
        title={<>Planificación y Gestión Preventiva es parte de un <span className="text-secondary">ecosistema</span> conectado</>}
        description="Planificación y Gestión forma parte de la suite de LifeOn. Combínalo con los demás módulos de la plataforma para centralizar toda la gestión preventiva de tu empresa en un mismo lugar."
        image="/images/ecosistema-section1.png"
      />
      <FrequentlyQuestions
        title="Preguntas frecuentes"
        description="Resolvemos las consultas más comunes sobre el módulo Planificación y Gestión Preventiva y su funcionamiento dentro de la plataforma LifeOn."
        items={frequentlyQuestionsPlanificacion}
        revealOnScroll
      />
      <BannerSection
        titleWidth="lg:w-190"
        title="¿Listo para implementar Planificación y Gestión Preventiva en tu organización?"
        description="Prueba gratis el módulo Planificación y Gestión Preventiva incorporado en el Plan Free de LifeOn."
        image="/images/banner-planificacion1.png"
        textColor="dark"
        buttonUrl="/precios"
        revealOnScroll
      />
    </div>
  );
};

export default PlanificacionPage;
