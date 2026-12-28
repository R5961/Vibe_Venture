import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { scrollToHash } from './router';

interface AnchorLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
}

/**
 * Якорная ссылка: обновляет hash и плавно прокручивает к секции (F-12).
 * Ссылки без «#...» (mailto, внешние) работают как обычные.
 */
export function AnchorLink({ href, onClick, children, ...rest }: AnchorLinkProps) {
  const isHash = href.startsWith('#');

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || !isHash) return;

    const hash = href === '#' ? '' : href;
    if (hash) {
      window.history.pushState({}, '', hash);
      scrollToHash(hash);
      // pushState не порождает hashchange — сообщаем подписчикам роутера.
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
