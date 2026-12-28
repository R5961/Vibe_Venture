import { benefits, sectionIds } from '../content/site';

export function Benefits() {
  return (
    <section
      className="section section--soft"
      id={sectionIds.benefits}
      aria-labelledby="benefits-title"
    >
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{benefits.eyebrow}</p>
          <h2 className="section__title" id="benefits-title">
            {benefits.title}
          </h2>
          <p className="section__lead">{benefits.lead}</p>
        </div>

        <ul className="card-grid card-grid--three">
          {benefits.items.map((item) => (
            <li className="card" key={item.title}>
              <h3 className="card__title">{item.title}</h3>
              <p className="card__text">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
