import { sectionIds, steps } from '../content/site';

export function Steps() {
  return (
    <section className="section" id={sectionIds.steps} aria-labelledby="steps-title">
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{steps.eyebrow}</p>
          <h2 className="section__title" id="steps-title">
            {steps.title}
          </h2>
          <p className="section__lead">{steps.lead}</p>
        </div>

        <ol className="steps">
          {steps.items.map((item, index) => (
            <li className="steps__item" key={item.title}>
              <span className="steps__number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3 className="steps__title">{item.title}</h3>
                <p className="steps__text">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
