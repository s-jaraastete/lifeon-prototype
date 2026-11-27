import InfoCardsSection from "@/app/components/shared/InfoCardsSection";
import FrequentlyQuestions from "@/app/components/shared/FrequentlyQuestions";
import BannerSection from "@/app/components/shared/BannerSection";
import ModuleHero from "./components/ModuleHero";
import DocumentacionInfo from "./components/DocumentacionInfo";
import DocumentacionToolsSection from "./components/DocumentacionToolsSection";
import EcoSystemSection from "../components/EcoSystemSection";
import WorkFlowDocumentacionSection from "./components/WorkFlowDocumentacionSection";

import infoCardsData from "./data/infoCardsData";
import frequentlyQuestionsDocumentacion from "./data/frequentlyQuestionsDocumentacion";

const DocumentacionTecnicaPage = () => {
  return (
    <div className="mb-20">
      <ModuleHero />
      <InfoCardsSection
        title={<>Una forma <span className="text-secondary">más ordenada</span> de gestionar tus documentos de Salud y Seguridad del Trabajo</>}
        description="Los documentos son de la organización, no de una persona. Centraliza su elaboración con plantillas base, controla cada versión vigente y registra quién descarga cada copia."
        titleMarginX="lg:mx-20"
        cardsData={infoCardsData}
        revealOnScroll
      />
      <DocumentacionInfo />
      <DocumentacionToolsSection />
      <WorkFlowDocumentacionSection />
      <EcoSystemSection
        title={<>Documentación Técnica es parte de un <span className="text-secondary">ecosistema</span> conectado</>}
        description="Documentación Técnica se conecta con el resto de la plataforma LifeOn para que armes la gestión preventiva que tu empresa necesita."
        image="/images/ecosistema-section1.png"
      />
      <FrequentlyQuestions
        title="Preguntas frecuentes"
        description="Resolvemos las consultas más comunes sobre el módulo Documentación Técnica y su funcionamiento dentro de la plataforma LifeOn."
        items={frequentlyQuestionsDocumentacion}
        revealOnScroll
      />
      <BannerSection
        title="¿Listo para implementar Documentación Técnica en tu organización?"
        description="Prueba gratis el módulo Documentación Técnica incorporado en el Plan Free de LifeOn."
        image="/images/banner-doc1.png"
        textColor="dark"
        buttonUrl="/precios"
        revealOnScroll
      />
    </div>
  );
};

export default DocumentacionTecnicaPage;
