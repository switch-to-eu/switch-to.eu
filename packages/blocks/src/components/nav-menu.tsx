"use client";

import { type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Link, usePathname } from "@switch-to-eu/i18n/navigation";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { useNavDropdown } from "../hooks/use-nav-dropdown";
import type { MainNavItem, SubNavItem } from "./nav-types";
import { MegaToolItem } from "./mega-tool-item";

interface NavMenuProps {
  navItems: MainNavItem[];
  className?: string;
  /** Custom renderer for mega dropdown children. If not provided, renders MegaToolItem. */
  // eslint-disable-next-line no-unused-vars
  renderMegaItem?: (child: SubNavItem, onClose: () => void, parent: MainNavItem) => ReactNode;
}

const triggerClassName =
  "group flex cursor-pointer items-center gap-1 bg-transparent px-4 py-2 text-sm text-tool-primary uppercase tracking-wide hover:underline rounded-md focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-tool-primary [font-family:var(--font-hanken-grotesk-bold)] [font-weight:700]";

export function NavMenu({ navItems, className, renderMegaItem }: NavMenuProps) {
  const pathname = usePathname();
  const {
    openId,
    position,
    close,
    getGroupProps,
    getHoverProps,
    getTriggerProps,
    getPanelProps,
  } = useNavDropdown();

  return (
    <nav className={cn("flex items-center gap-1 lg:gap-2", className)}>
      {navItems.map((item) => {
        const id = item.title;

        if (item.dropdown && item.children) {
          const label = (
            <>
              {item.title}
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  openId === id && "rotate-180"
                )}
              />
            </>
          );

          return (
            <div key={id} {...getGroupProps()}>
              {item.href ? (
                // Hybrid: clickable link that also opens a dropdown on hover
                <Link href={item.href} {...getHoverProps(id)} className={triggerClassName}>
                  {label}
                </Link>
              ) : (
                <button
                  {...getHoverProps(id)}
                  {...getTriggerProps(id)}
                  className={triggerClassName}
                >
                  {label}
                </button>
              )}

              {openId === id && position && item.dropdown === "mega" && (
                <div
                  {...getPanelProps(id)}
                  className="fixed z-40 rounded-b-2xl border border-t-0 border-border bg-muted shadow-lg shadow-black/8"
                  style={{
                    top: position.top,
                    left: position.containerLeft,
                    width: position.containerWidth,
                  }}
                >
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 p-2">
                    {item.children.map((child) =>
                      renderMegaItem
                        ? renderMegaItem(child, close, item)
                        : <MegaToolItem key={child.href} child={child} onClose={close} />
                    )}
                  </div>
                </div>
              )}

              {openId === id && position && item.dropdown === "simple" && (
                <div
                  {...getPanelProps(id)}
                  className="fixed z-40 rounded-b-xl border border-t-0 border-border bg-muted shadow-lg shadow-black/8"
                  style={{ top: position.top, left: position.triggerLeft }}
                >
                  <div className="flex w-[200px] flex-col gap-0.5 p-2">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={close}
                        className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-tool-primary hover:bg-white focus:bg-white focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-tool-primary"
                        {...(child.isExternal
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {child.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        }

        if (item.href) {
          const isCurrent =
            !item.isExternal &&
            (pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent ? "page" : undefined}
              className="inline-flex h-9 aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-[6px] items-center px-4 py-2 text-sm text-tool-primary uppercase tracking-wide hover:underline rounded-md focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-tool-primary [font-family:var(--font-hanken-grotesk-bold)] [font-weight:700]"
              {...(item.isExternal
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
            >
              {item.title}
            </Link>
          );
        }

        return null;
      })}
    </nav>
  );
}
