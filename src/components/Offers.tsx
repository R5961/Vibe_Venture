import { offers, sectionIds } from '../content/site';
import { Icon } from '../shared/ui/Icon';

export function Offers() {
  return (
    <section
      className="section section--soft"
      id={sectionIds.offers}
      aria-labelledby="offers-title"
    >
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{offers.eyebrow}</p>
          <h2 className="section__title" id="offers-title">
            {offers.title}
          </h2>
          <p className="section__lead">{offers.lead}</p>
        </div>

        <ul className="card-grid">
          {offers.items.map((item) => (
            <li className="card" key={item.title}>
              <span className="card__icon">
                <Icon name={item.icon} size={24} />
              </span>
              <h3 className="card__title">{item.title}</h3>
              <p className="card__text">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
