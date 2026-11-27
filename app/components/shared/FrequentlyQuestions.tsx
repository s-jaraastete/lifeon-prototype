import Accordion from "../ui/Accordion";
import Reveal from "../landing/Reveal";


interface FrequentlyQuestion {
  items: { title: string; content: string }[];
  title?: string;
  description?: string;
  revealOnScroll?: boolean;
}

const DEFAULT_TITLE = (
  <>
    ¿Tienes dudas? <br /> Te ayudamos a resolverlas
  </>
);

const DEFAULT_DESCRIPTION =
  "Encuentra respuestas sobre LifeOn, su implementación y la forma en que puede adaptarse a las necesidades de tu empresa.";

const FrequentlyQuestions = ({ items, title, description, revealOnScroll = false }: FrequentlyQuestion) => {
  const showDescription = title === undefined || description !== undefined;

  return (
    <section className="flex flex-col items-center justify-center w-full pb-20 lg:pb-25 lg:pt-15">
      <div className="max-w-325 mx-auto w-full flex flex-col gap-5.5 lg:gap-10 px-4 xl:px-0">
        <div className="flex flex-col justify-center items-center gap-2 text-center">
          {revealOnScroll ? (
            <Reveal>
              <h2 className="font-semibold text-[30px] lg:text-5xl leading-tight text-base-black">
                {title ?? DEFAULT_TITLE}
              </h2>
              {showDescription && (
                <p className="lg:text-lg text-center text-primary-text max-w-218">
                  {description ?? DEFAULT_DESCRIPTION}
                </p>
              )}
            </Reveal>
          ) : (
            <>
              <h2 className="font-semibold text-[30px] lg:text-5xl leading-tight text-base-black">
                {title ?? DEFAULT_TITLE}
              </h2>
              {showDescription && (
                <p className="lg:text-lg text-center text-primary-text max-w-218">
                  {description ?? DEFAULT_DESCRIPTION}
                </p>
              )}
            </>
          )}
        </div>
        {revealOnScroll ? (
          <Reveal delay={120}>
            <Accordion
              defaultOpenIndex={0}
              items={items.map((item) => ({
                ...item,
                content: (
                  <div dangerouslySetInnerHTML={{ __html: item.content }} />
                ),
              }))}
            />
          </Reveal>
        ) : (
          <Accordion
            defaultOpenIndex={0}
            items={items.map((item) => ({
              ...item,
              content: (
                <div dangerouslySetInnerHTML={{ __html: item.content }} />
              ),
            }))}
          />
        )}
      </div>
    </section>
  );
};

export default FrequentlyQuestions;
