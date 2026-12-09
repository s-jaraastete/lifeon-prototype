import InfoCardsSection from "@/app/components/shared/InfoCardsSection";
import FrequentlyQuestions from "@/app/components/shared/FrequentlyQuestions";
import BannerSection from "@/app/components/shared/BannerSection";
import ModuleHero from "./components/ModuleHero";
import SeguridadProcesosInfo from "./components/SeguridadProcesosInfo";
import SeguridadProcesosToolsSection from "./components/SeguridadProcesosToolsSection";
import EcoSystemSection from "../components/EcoSystemSection";
import WorkFlowSeguridadProcesosSection from "./components/WorkFlowSeguridadProcesosSection";

import infoCardsData from "./data/infoCardsData";
import frequentlyQuestionsSeguridadProcesos from "./data/frequentlyQuestionsSeguridadProcesos";

const SeguridadProcesosPage = () => {
  return (
    <div className="mb-20">
      <ModuleHero />
      <InfoCardsSection
        title={<>Una forma <span className="text-secondary">más ordenada</span> de implementar la seguridad de procesos</>}
        description="La implementación deja de depender de planillas sueltas. Los 20 elementos, sus actividades y su avance quedan en un solo lugar, visibles para todo el equipo."
        cardsData={infoCardsData}
        revealOnScroll
      />
      <SeguridadProcesosInfo />
      <SeguridadProcesosToolsSection />
      <WorkFlowSeguridadProcesosSection />
      <EcoSystemSection
        title={<>Seguridad de Procesos es parte de un <span className="text-secondary">ecosistema</span> conectado</>}
        description="Seguridad de Procesos forma parte de la suite de LifeOn. Combínalo con los demás módulos de la plataforma para centralizar toda la gestión preventiva de tu empresa en un mismo lugar."
        image="/images/ecosistema-section1.png"
      />
      <FrequentlyQuestions
        title="Preguntas frecuentes"
        description="Resolvemos las consultas más comunes sobre el módulo Seguridad de Procesos y su funcionamiento dentro de la plataforma LifeOn."
        items={frequentlyQuestionsSeguridadProcesos}
        revealOnScroll
      />
      <BannerSection
        title="¿Listo para implementar Seguridad de Procesos en tu organización?"
        description="Conoce los planes de LifeOn y elige el que mejor se adapte a tu empresa."
        image="/images/banner-modulos1.png"
        textColor="light"
        buttonUrl="/precios"
        titleWidth="lg:w-190"
        revealOnScroll
      />
    </div>
  );
};

export default SeguridadProcesosPage;
