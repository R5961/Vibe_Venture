import { hero, sectionIds } from '../content/site';
import { AnchorLink } from '../shared/lib/AnchorLink';
import { Icon } from '../shared/ui/Icon';

export function Hero() {
  return (
    <section className="section hero" id={sectionIds.home} aria-labelledby="hero-title">
      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="section__eyebrow">{hero.eyebrow}</p>
          <h1 className="hero__title" id="hero-title">
            {hero.title}
          </h1>
          <p className="section__lead hero__lead">{hero.lead}</p>
          <div className="hero__actions">
            <AnchorLink href={`#${sectionIds.form}`} className="btn btn--primary">
              {hero.primaryCta}
              <Icon name="arrow-right" size={18} />
            </AnchorLink>
            <AnchorLink href={`#${sectionIds.offers}`} className="btn btn--secondary">
              {hero.secondaryCta}
            </AnchorLink>
          </div>
        </div>

        <dl className="hero__stats">
          {hero.stats.map((stat) => (
            <div className="hero__stat" key={stat.label}>
              <dt className="hero__stat-label">{stat.label}</dt>
              <dd className="hero__stat-value">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
