import InfoCardsSection from "@/app/components/shared/InfoCardsSection";
import FrequentlyQuestions from "@/app/components/shared/FrequentlyQuestions";
import BannerSection from "@/app/components/shared/BannerSection";
import ModuleHero from "./components/ModuleHero";
import AprInfo from "./components/AprInfo";
import AprToolsSection from "./components/AprToolsSection";
import EcoSystemSection from "../components/EcoSystemSection";
import WorkFlowAprSection from "./components/WorkFlowAprSection";

import infoCardsData from "./data/infoCardsData";
import frequentlyQuestionsApr from "./data/frequentlyQuestionsApr";

const AprVirtualPage = () => {
  return (
    <div className="mb-20">
      <ModuleHero />
      <InfoCardsSection
        title={<>Una forma <span className="text-secondary">más inteligente</span> de resolver tus dudas preventivas</>}
        description="Resuelve dudas en segundos, reduce errores de interpretación y acelera tu trabajo diario con respuestas alineadas con la normativa Chilena y el criterio de nuestros especialistas."
        cardsData={infoCardsData}
        revealOnScroll
      />
      <AprInfo />
      <AprToolsSection />
      <WorkFlowAprSection />
      <EcoSystemSection
        title={<>APR Virtual es parte de un <span className="text-secondary">ecosistema</span> conectado</>}
        description="APR Virtual funciona con el mismo motor y el mismo conocimiento en toda la plataforma. Lo encuentras dentro de los módulos de LifeOn, por ejemplo proponiendo textos en Documentación Técnica, y te acompaña en cada etapa del flujo de trabajo."
        image="/images/ecosistema-section1.png"
      />
      <FrequentlyQuestions
        title="Preguntas frecuentes"
        description="Resolvemos las consultas más comunes sobre APR Virtual y su funcionamiento dentro de la plataforma LifeOn."
        items={frequentlyQuestionsApr}
        revealOnScroll
      />
      <BannerSection
        title="¿Listo para implementar APR Virtual en tu organización?"
        titleWidth="lg:w-180"
        description="Resuelve consultas preventivas, recibe orientación en cada etapa y redacta mejores documentos con un asistente especializado en salud y seguridad ocupacional."
        image="/images/banner-apr1.png"
        textColor="dark"
        buttonUrl="/precios"
        revealOnScroll
      />
    </div>
  );
};

export default AprVirtualPage;
