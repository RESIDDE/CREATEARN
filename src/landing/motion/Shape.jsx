/**
 * Decorative shape that pops in (springy scale) when its panel reaches the middle of the
 * screen and pops out again once the panel has gone past. kind: circle | blob | triangle | diamond | square.
 * speed: parallax factor while the track moves. main: the shape that morphs into the detail card.
 * moon: adds a small dot of the same colour beside it, like the reference's satellites.
 */
export function Shape({ kind = "circle", color, size = "20vh", x, y, speed = 0, rotate = 0, delay = 0, main, moon }) {
  return (
    <span
      className={`mk-shape ${kind}`}
      data-speed={speed || undefined}
      data-pop=""
      data-main={main ? "" : undefined}
      style={{ "--c": color, "--s": size, left: x, top: y, "--r": rotate + "deg", "--delay": delay + "ms" }}
      aria-hidden="true"
    >
      <i />
      {moon && <b className="mk-moon" style={{ left: moon[0], top: moon[1] }} />}
    </span>
  );
}
