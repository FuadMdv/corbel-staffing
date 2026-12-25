type FillBarProps = { filled: number; seats: number };

/** "5 of 6" with a bar. The number carries the meaning, so the bar is hidden from screen readers. */
export function FillBar({ filled, seats }: FillBarProps) {
  return (
    <span className="fill-bar">
      <span aria-hidden="true"><i style={{ width: `${(filled / seats) * 100}%` }} /></span>
      {`${filled} of ${seats}`}
    </span>
  );
}
