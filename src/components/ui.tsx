import type { ReactNode } from "react";
import { initials } from "@/lib/format";

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

/** The title of a white card. `children` stand at its right end. */
export function CardHead({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <header className="card-head">
      <h2>{icon}{title}</h2>
      {children}
    </header>
  );
}

/** The main numbers of a screen, side by side. */
export const Figures = ({ children, label }: { children: ReactNode; label?: string }) => <ul className="figures" aria-label={label}>{children}</ul>;

type FigureProps = { icon: ReactNode; name: ReactNode; note: ReactNode; value: ReactNode; /** Makes the number a button that opens what stands behind it. */ onOpen?: () => void; isOpen?: boolean };

export function Figure({ icon, name, note, value, onOpen, isOpen }: FigureProps) {
  const content = <><i>{icon}</i><span>{name}<small>{note}</small></span><strong>{value}</strong></>;
  return <li>{onOpen ? <button className="figure" aria-pressed={isOpen} onClick={onOpen}>{content}</button> : <div className="figure">{content}</div>}</li>;
}

/** People are shown by their initials. */
export const Avatar = ({ name }: { name: string }) => (
  <span className="avatar" aria-hidden="true">
    {initials(name)}
  </span>
);
