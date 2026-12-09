import WorkFlowCard from '../../components/WorkFlowCard';
import workFlowCardsData from '../data/workFlowCardsData';
import Reveal from '@/app/components/landing/Reveal';


const WorkFlowSeguridadProcesosSection = () => {
  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col gap-15">
        <Reveal>
          <div>
            <h2 className="text-[30px]  font-semibold mb-4 text-base-black text-center lg:leading-14 lg:text-5xl">
              Un flujo de trabajo pensado para <span className='text-secondary'>implementar</span> <br /> cada elemento
            </h2>
            <p className="text-lg text-center mx-12 text-primary-text">
              Desde la carga de la plantilla hasta la revisión del avance, el módulo acompaña cada etapa con responsables claros y un seguimiento real frente al plan.
            </p>
          </div>
        </Reveal>
        <div className="flex flex-wrap justify-center gap-17.5">
          {workFlowCardsData.map((items, index) => (
            <Reveal key={items.id} delay={index * 100} className="w-96.5 max-w-full">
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

export default WorkFlowSeguridadProcesosSection;
