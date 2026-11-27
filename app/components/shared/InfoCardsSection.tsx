import { type ReactNode } from 'react';
import { type IconType } from 'react-icons';

import Reveal from '../landing/Reveal';

export interface CardData {
  title: string;
  description: string;
  icon: IconType;
}

interface InfoCardsSectionProps {
  title: ReactNode;
  description?: string;
  titleMarginX?: string;
  cardsData: CardData[];
  revealOnScroll?: boolean;
}

const InfoCard = ({ title, description, icon }: CardData) => {
  const Icon = icon;

  return (
    <div className='border border-gray-300 p-6 flex flex-col gap-5 rounded-3xl w-full h-full min-h-58'>
      <div className='bg-primary w-9 h-9 flex items-center justify-center rounded-xl'>
        <Icon className="text-white w-5 h-5" />
      </div>
      <div className='flex flex-col gap-2'>
        <h3 className='text-lg font-semibold text-base-black w-[90%]'>{title}</h3>
        <p className='text-primary-text'>{description}</p>
      </div>
    </div>
  )
};

const InfoCardsSection = ({
  title,
  description,
  titleMarginX = "lg:mx-30",
  cardsData,
  revealOnScroll = false,
}: InfoCardsSectionProps) => {
  const titleNode = (
    <h2 className={`text-[30px] lg:text-5xl font-semibold text-center mb-10 ${titleMarginX} text-base-black`}>
      {title}
    </h2>
  );
  const descriptionNode = description ? (
    <p className="text-center text-lg text-primary-text mb-7.5 max-w-280 mx-auto">
      {description}
    </p>
  ) : null;

  return (
    <section className="w-full my-15 px-4 xl:px-0">
      <div className="max-w-325 mx-auto">
        {revealOnScroll ? <Reveal>{titleNode}</Reveal> : titleNode}
        {descriptionNode && (revealOnScroll ? <Reveal delay={100}>{descriptionNode}</Reveal> : descriptionNode)}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cardsData.map((card, index) => {
            const cardNode = (
              <InfoCard
                title={card.title}
                description={card.description}
                icon={card.icon}
              />
            );

            return revealOnScroll ? (
              <Reveal key={index} delay={index * 100} className="h-full">
                {cardNode}
              </Reveal>
            ) : (
              <InfoCard
                key={index}
                title={card.title}
                description={card.description}
                icon={card.icon}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default InfoCardsSection;
