import WorkFlowCard from '../../components/WorkFlowCard';
import workFlowCardsData from '../data/workFlowCardsData';
import Reveal from '@/app/components/landing/Reveal';


const WorkFlowAprSection = () => {
  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col gap-15">
        <Reveal>
          <div>
            <h2 className="text-[30px]  font-semibold mb-4 text-base-black text-center lg:leading-14 lg:text-5xl">
              Cómo se configura y trabaja <span className='text-secondary'>APR Virtual</span> en tu empresa
            </h2>
            <p className="text-lg text-center mx-12 text-primary-text">
              Desde la identificación de peligros hasta el seguimiento de las medidas de control, el módulo MIPER acompaña cada etapa de la gestión de riesgos en un flujo continuo y estructurado.
            </p>
          </div>
        </Reveal>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-17.5'>
          {workFlowCardsData.map((items, index) => (
            <Reveal key={items.id} delay={index * 100} className="w-96.5 max-w-full justify-self-center">
              <WorkFlowCard
                id={items.id}
                title={items.title}
                description={items.description}
              />
            </Reveal>
          ))}
          </div>
      </div>
    </section>
  )
};

export default WorkFlowAprSection;