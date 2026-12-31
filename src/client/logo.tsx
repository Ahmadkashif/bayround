/** A hanging sticky card with three insects climbing. Drawn by hand, reads in one colour. */
export function Symbol({ card = "#ffd21a", ink = "#132b1e", size = 32 }: { card?: string; ink?: string; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path fill={card} fillRule="evenodd" d="M7 3h18a1.5 1.5 0 0 1 1.5 1.5v24A1.5 1.5 0 0 1 25 30H7a1.5 1.5 0 0 1-1.5-1.500v-24A1.5 1.5 0 0 1 7 3Zm9 2.200a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.800Z" />
      <circle cx="10.4" cy="25" r="2" fill={ink} /><circle cx="15.6" cy="19.8" r="2.6" fill={ink} /><circle cx="21.4" cy="13.7" r="3.3" fill={ink} />
    </svg>
  );
}
export const Logo = ({ light = false, size = 30 }: { light?: boolean; size?: number }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", font: `600 ${size * 0.8}px/1 "Barlow Semi Condensed", sans-serif`, color: light ? "#fff" : "#132b1e" }}>
    <Symbol size={size} /><span>Bayround</span>
  </span>
);
