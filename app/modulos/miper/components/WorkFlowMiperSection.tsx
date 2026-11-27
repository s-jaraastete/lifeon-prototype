import WorkFlowCard from '../../components/WorkFlowCard';
import workFlowCardsData from '../data/workFlowCardsData';
import Reveal from '@/app/components/landing/Reveal';


const WorkFlowMiperSection = () => {
  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col gap-15">
        <Reveal>
          <div>
            <h2 className="text-[30px]  font-semibold mb-4 text-base-black text-center lg:leading-14 lg:text-5xl">
              Un flujo <span className='text-secondary'>continuo</span> desde el peligro hasta el <br/>control
            </h2>
            <p className="text-lg text-center mx-12 text-primary-text">
            Desde que se detecta un peligro hasta que se verifica la medida implementada, el módulo MIPER ordena cada etapa del ciclo preventivo.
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

export default WorkFlowMiperSection;