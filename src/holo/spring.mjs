/**
 * Damped spring used by the holo card: every animated value chases a target,
 * which gives the heavy, slightly bouncy feel of a real card.
 * Time is measured in 60fps frames so different refresh rates behave alike.
 */
export const SPRINGS = Object.freeze({
  interact: Object.freeze({ stiffness: 0.066, damping: 0.25 }), // following the pointer
  popover: Object.freeze({ stiffness: 0.033, damping: 0.45 }), // flying to the centre
  snap: Object.freeze({ stiffness: 0.01, damping: 0.06 }), // slow wobbly return after release
  showcase: Object.freeze({ stiffness: 0.02, damping: 0.5 }), // self-running demo
});

const EPSILON = 0.01;

export function createSpring(initial, { stiffness, damping }) {
  const keys = Object.keys(initial);
  const value = { ...initial };
  const last = { ...initial };
  const target = { ...initial };
  const spring = {
    stiffness,
    damping,
    value,
    set(next, { hard = false } = {}) {
      Object.assign(target, next);
      if (hard) {
        Object.assign(value, next);
        Object.assign(last, next);
      }
    },
    use(preset) {
      spring.stiffness = preset.stiffness;
      spring.damping = preset.damping;
    },
    step(dtMs) {
      // Sub-step long frames so a slow device doesn't overshoot.
      let remaining = dtMs * 0.06; // ms → 60fps frames
      while (remaining > 0) {
        const f = Math.min(remaining, 1);
        remaining -= f;
        for (const k of keys) {
          const velocity = (value[k] - last[k]) / f;
          const force = spring.stiffness * (target[k] - value[k]);
          const acceleration = force - spring.damping * velocity;
          last[k] = value[k];
          value[k] += (velocity + acceleration) * f;
        }
      }
    },
    settled() {
      return keys.every(
        (k) => Math.abs(target[k] - value[k]) < EPSILON && Math.abs(value[k] - last[k]) < EPSILON,
      );
    },
  };
  return spring;
}
