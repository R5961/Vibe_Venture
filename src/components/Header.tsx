import { useEffect, useState } from 'react';
import { navItems, sectionIds, site } from '../content/site';
import { AnchorLink } from '../shared/lib/AnchorLink';
import { Icon } from '../shared/ui/Icon';

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="site-header__brand" href={`#${sectionIds.home}`} aria-label={site.name}>
          <Icon name="spark" size={22} />
          <span>{site.name}</span>
        </a>

        <button
          type="button"
          className="site-header__toggle"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          aria-label="Меню"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
        </button>

        <nav
          id="site-nav"
          className={`site-nav${menuOpen ? ' site-nav--open' : ''}`}
          aria-label="Основная навигация"
        >
          <ul className="site-nav__list">
            {navItems.map((item) => (
              <li key={item.href}>
                <AnchorLink
                  href={item.href}
                  className="site-nav__link"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </AnchorLink>
              </li>
            ))}
          </ul>
          <AnchorLink
            href={`#${sectionIds.form}`}
            className="btn btn--primary site-nav__cta"
            onClick={() => setMenuOpen(false)}
          >
            Оставить заявку
          </AnchorLink>
        </nav>
      </div>
    </header>
  );
}
