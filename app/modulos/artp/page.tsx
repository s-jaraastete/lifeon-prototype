import InfoCardsSection from "@/app/components/shared/InfoCardsSection";
import FrequentlyQuestions from "@/app/components/shared/FrequentlyQuestions";
import BannerSection from "@/app/components/shared/BannerSection";
import ModuleHero from "./components/ModuleHero";
import ArtpInfo from "./components/ArtpInfo";
import ArtpToolsSection from "./components/ArtpToolsSection";
import EcoSystemSection from "../components/EcoSystemSection";
import WorkFlowArtpSection from "./components/WorkFlowArtpSection";

import infoCardsData from "./data/infoCardsData";
import frequentlyQuestionsArtp from "./data/frequentlyQuestionsArtp";

const ArtpPage = () => {
  return (
    <div className="mb-20">
      <ModuleHero />
      <InfoCardsSection
        title={<>Una forma <span className="text-secondary">más segura</span> de planificar cada tarea</>}
        description="El ARTP deja de ser un formulario en papel. Cada tarea queda analizada en un documento digital, con sus pasos, controles y participantes, disponible para todo el equipo."
        cardsData={infoCardsData}
        revealOnScroll
      />
      <ArtpInfo />
      <ArtpToolsSection />
      <WorkFlowArtpSection />
      <EcoSystemSection
        title={<>ARTP es parte de un <span className="text-secondary">ecosistema</span> conectado</>}
        description="ARTP se conecta con la Matriz IPER: las tareas y riesgos que ya identificaste son el punto de partida de cada análisis. Junto a los demás módulos de LifeOn, la información fluye entre procesos sin duplicar registros."
        image="/images/ecosistema-section1.png"
      />
      <FrequentlyQuestions
        title="Preguntas frecuentes"
        description="Resolvemos las consultas más comunes sobre el módulo ARTP y su funcionamiento dentro de la plataforma LifeOn."
        items={frequentlyQuestionsArtp}
        revealOnScroll
      />
      <BannerSection
        title="¿Listo para implementar ARTP en tu organización?"
        description="Conoce los planes de LifeOn y elige el que mejor se adapte a tu empresa."
        image="/images/banner-modulos1.png"
        textColor="light"
        buttonUrl="/precios"
        revealOnScroll
      />
    </div>
  );
};

export default ArtpPage;
