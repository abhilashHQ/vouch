export function DiffStat({ add, del }: { add: number; del: number }) {
  return (
    <span className="stat mono">
      <span className="ok">+{add}</span> <span className="bad">−{del}</span>
    </span>
  );
}

/** Five squares split between added and removed, like GitHub's. */
export function DiffSquares({ add, del }: { add: number; del: number }) {
  const green = Math.round((5 * add) / (add + del));
  return (
    <span className="squares" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className={i < green ? 'add' : 'del'} />
      ))}
    </span>
  );
}
