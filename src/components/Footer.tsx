import { footer, site } from '../content/site';
import { AnchorLink } from '../shared/lib/AnchorLink';
import { Icon } from '../shared/ui/Icon';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <p className="site-footer__name">
            <Icon name="spark" size={20} />
            <span>{site.name}</span>
          </p>
          <p className="site-footer__tagline">{site.tagline}</p>
        </div>

        {footer.columns.map((column) => (
          <div className="site-footer__column" key={column.title}>
            <h2 className="site-footer__title">{column.title}</h2>
            <ul className="site-footer__list">
              {column.items.map((item) =>
                item.href === '#' ? (
                  <li key={item.label} className="site-footer__item site-footer__item--muted">
                    {item.label}
                  </li>
                ) : (
                  <li key={item.label} className="site-footer__item">
                    <AnchorLink href={item.href} className="site-footer__link">
                      {item.label}
                    </AnchorLink>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </div>

      <div className="container">
        <p className="site-footer__note">{footer.note}</p>
      </div>
    </footer>
  );
}
