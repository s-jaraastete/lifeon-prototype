import InfoCardsSection from "@/app/components/shared/InfoCardsSection";
import FrequentlyQuestions from "@/app/components/shared/FrequentlyQuestions";
import BannerSection from "@/app/components/shared/BannerSection";
import ModuleHero from "./components/ModuleHero";
import MiperInfo from "./components/MiperInfo";
import MiperToolsSection from "./components/MiperToolsSection";
import EcoSystemSection from "../components/EcoSystemSection";
import WorkFlowMiperSection from "./components/WorkFlowMiperSection";

import infoCardsData from "./data/infoCardsData";
import frequentlyQuestionsMiper from "./data/frequentlyQuestionsMiper";

const MiperPage = () => {
  return (
    <div className="mb-20">
      <ModuleHero />
      <InfoCardsSection
        title={<>Una forma <span className="text-secondary">más clara</span> de gestionar tu Matriz IPER</>}
        description="La Matriz IPER deja de vivir en archivos desconectados. Cada peligro, evaluación y medida de control queda en un registro común, con responsables claros y listo para todo el equipo."
        cardsData={infoCardsData}
        revealOnScroll
      />
      <MiperInfo />
      <MiperToolsSection />
      <WorkFlowMiperSection />
      <EcoSystemSection
        title={<>Matriz IPER es parte de un <span className="text-secondary">ecosistema</span> conectado</>}
        description="Aunque el módulo MIPER puede utilizarse de forma independiente, alcanza su máximo potencial cuando se integra con otros módulos de LifeOn. La información fluye entre procesos, evitando duplicidad de registros y facilitando una gestión preventiva más completa."
        image="/images/ecosistema-section1.png"
      />
      <FrequentlyQuestions
        title="Preguntas frecuentes"
        description="Resolvemos las consultas más comunes sobre el módulo Matriz IPER, su implementación y su funcionamiento dentro de la plataforma LifeOn."
        items={frequentlyQuestionsMiper}
        revealOnScroll
      />
      <BannerSection
        title="¿Listo para implementar Matriz IPER en tu organización?"
        description="Prueba gratis el módulo Matriz IPER incorporado en el Plan Free de LifeOn. "
        image="/images/banner-miper1.png"
        textColor="dark"
        buttonUrl="/precios"
        titleWidth="lg:w-150"
        revealOnScroll
      />
    </div>
  );
};

export default MiperPage;
