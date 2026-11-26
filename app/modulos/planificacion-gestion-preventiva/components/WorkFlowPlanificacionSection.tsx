import WorkFlowCard from '../../components/WorkFlowCard';
import workFlowCardsData from '../data/workFlowCardsData';


const WorkFlowPlanificacionSection = () => {
  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col gap-15">
        <div>
          <h2 className="text-[30px]  font-semibold mb-4 text-base-black text-center lg:leading-14 lg:text-5xl">
            Un flujo de trabajo pensado para <span className='text-secondary'>cumplir</span> <br /> el plan
          </h2>
          <p className="text-lg text-center mx-12 text-primary-text">
            Desde la creación del programa hasta el cierre del período, el módulo acompaña cada etapa con responsables claros y un respaldo para cada actividad.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-17.5">
          {workFlowCardsData.map((items) => (
            <WorkFlowCard
              key={items.id}
              id={items.id}
              title={items.title}
              description={items.description}
            />
          ))}
          </div>
      </div>
    </section>
  )
};

export default WorkFlowPlanificacionSection;