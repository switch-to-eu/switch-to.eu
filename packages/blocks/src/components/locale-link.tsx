"use client";

import { type MouseEvent, type ReactNode } from "react";
import {
  getPathname,
  Link,
  usePathname,
  useRouter,
} from "@switch-to-eu/i18n/navigation";
import { type Locale } from "@switch-to-eu/i18n/routing";

interface LocaleLinkProps {
  locale: Locale;
  className?: string;
  "aria-label"?: string;
  children: ReactNode;
}

/**
 * Link to the current page in another language. It keeps the query and the
 * hash: the hash can hold an encryption key, and without the key the page of a
 * list, poll, quiz or note does not open. The hash stays in the browser.
 */
export function LocaleLink({ locale, children, ...props }: LocaleLinkProps) {
  const pathname = usePathname();
  const router = useRouter();

  // The query and the hash can change without a render, so read them on use.
  // This covers a new tab, a new window and "copy link".
  const keepQueryAndHash = (event: MouseEvent<HTMLAnchorElement>) => {
    const { search, hash } = window.location;
    event.currentTarget.href = `${getPathname({ href: pathname, locale })}${search}${hash}`;
  };

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      keepQueryAndHash(event);
      return;
    }
    event.preventDefault();
    const { search, hash } = window.location;
    router.replace(`${pathname}${search}${hash}`, { locale });
  };

  return (
    <Link
      {...props}
      href={pathname}
      locale={locale}
      hrefLang={locale}
      lang={locale}
      onPointerDown={keepQueryAndHash}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}
