"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand } from "./Brand";

/** `icon` is a rendered element, so a server component can pass the menu in. */
export type NavItem = { href: string; label: string; icon: ReactNode; count?: number };

type ShellProps = { items: NavItem[]; person: ReactNode; children: ReactNode };

/** Menu in the bar on top. On a phone it becomes a tab bar at the bottom. */
export function Shell({ items, person, children }: ShellProps) {
  const path = usePathname();
  const isOpen = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const links = items.map(({ href, label, icon, count }) => (
    <Link key={href} href={href} className="nav-item" aria-current={isOpen(href) ? "page" : undefined}>
      {icon}
      {label}
      {count ? <span className="nav-count">{count}</span> : null}
    </Link>
  ));

  return (
    <>
      <header className="topbar">
        <Brand />
        <nav>{links}</nav>
        {person}
      </header>
      <main>{children}</main>
      <nav className="tabbar">{links}</nav>
    </>
  );
}
