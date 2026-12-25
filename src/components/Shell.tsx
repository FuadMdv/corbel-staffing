"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** `icon` is a rendered element, so a server component can pass the menu in. */
export type NavItem = { href: string; label: string; icon: ReactNode; count?: number };

type ShellProps = { mark: ReactNode; items: NavItem[]; person: ReactNode; children: ReactNode };

/** Menu on the left. On a phone it becomes a tab bar at the bottom. */
export function Shell({ mark, items, person, children }: ShellProps) {
  const path = usePathname();
  const isOpen = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const brand = (
    <div className="brand">
      <span className="brand-mark">{mark}</span>
      Corbel Staffing
    </div>
  );
  const links = items.map(({ href, label, icon, count }) => (
    <Link key={href} href={href} className="nav-item" aria-current={isOpen(href) ? "page" : undefined}>
      {icon}
      {label}
      {count ? <span className="nav-count">{count}</span> : null}
    </Link>
  ));

  return (
    <div className="app">
      <aside className="side">
        {brand}
        <nav>{links}</nav>
        {person}
      </aside>
      <main className="main">
        <header className="phone-bar">
          {brand}
          {person}
        </header>
        {children}
      </main>
      <nav className="tabbar">{links}</nav>
    </div>
  );
}
