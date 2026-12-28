import { about, aboutPage, sectionIds } from '../content/site';
import { AnchorLink } from '../shared/lib/AnchorLink';
import { Icon } from '../shared/ui/Icon';

interface AboutProps {
  onOpenAbout: () => void;
}

export function About({ onOpenAbout }: AboutProps) {
  return (
    <section className="section" id={sectionIds.about} aria-labelledby="about-title">
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{about.eyebrow}</p>
          <h2 className="section__title" id="about-title">
            {about.title}
          </h2>
          <p className="section__lead">{about.lead}</p>
        </div>

        <dl className="facts">
          {about.facts.map((fact) => (
            <div className="facts__item" key={fact.label}>
              <dt className="facts__label">{fact.label}</dt>
              <dd className="facts__value">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <ul className="checklist">
          {about.points.map((point) => (
            <li className="checklist__item" key={point}>
              <span className="checklist__mark" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <div className="about__actions">
          <button type="button" className="btn btn--secondary" onClick={onOpenAbout}>
            {about.ctaLabel}
            <Icon name="arrow-right" size={18} />
          </button>
          <p className="about__hint">{about.ctaHint}</p>
        </div>
      </div>
    </section>
  );
}

export function AboutPage({ onBack }: { onBack: () => void }) {
  return (
    <section className="section" aria-labelledby="about-page-title">
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{aboutPage.eyebrow}</p>
          <h1 className="section__title" id="about-page-title">
            {aboutPage.title}
          </h1>
          <p className="section__lead">{aboutPage.lead}</p>
        </div>

        <div className="about-page__blocks">
          {aboutPage.blocks.map((block) => (
            <article className="about-page__block" key={block.title}>
              <h2 className="about-page__block-title">{block.title}</h2>
              {block.paragraphs.map((paragraph) => (
                <p className="about-page__text" key={paragraph}>
                  {paragraph}
                </p>
              ))}
            </article>
          ))}
        </div>

        <dl className="facts">
          {aboutPage.facts.map((fact) => (
            <div className="facts__item" key={fact.label}>
              <dt className="facts__label">{fact.label}</dt>
              <dd className="facts__value">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <div className="about__actions">
          <AnchorLink
            href="/"
            className="btn btn--secondary"
            onClick={(event) => {
              event.preventDefault();
              onBack();
            }}
          >
            <Icon name="arrow-left" size={18} />
            {aboutPage.backLabel}
          </AnchorLink>
        </div>
      </div>
    </section>
  );
}
