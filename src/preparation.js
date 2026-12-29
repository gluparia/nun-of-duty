// Startup and a late transition can consume the same steps without scheduling.
export function finish(steps) {
  let result;
  do {
    result = steps.next();
  } while (!result.done);
  return result.value;
}

// Leave time for input and drawing between batches, including on browsers
// without requestIdleCallback. A single step (e.g. a GPU upload) is atomic.
export function prepareInSlices(steps, clock = window) {
  let timer, result;
  let scheduled = clock.performance.now();
  function run() {
    const now = clock.performance.now();
    // Some browsers service timers only once every few frames under load.
    // Spend up to 5% of that interval catching up, capped at 40 ms.
    const budget = Math.min(40, Math.max(3, (now - scheduled) * 0.05));
    const end = now + budget;
    scheduled = now;
    // Queue the next turn before doing work so a late timer can catch up.
    timer = clock.setTimeout(run, 12);
    // Limit the batch even if a privacy setting rounds the clock.
    let remaining = Math.ceil(budget * 5);
    do {
      result = steps.next();
      if (result.done) {
        clock.clearTimeout(timer);
        return;
      }
    } while (--remaining && clock.performance.now() < end);
  }
  timer = clock.setTimeout(run, 12);
  return {
    finish() {
      clock.clearTimeout(timer);
      if (!result?.done) result = { done: true, value: finish(steps) };
      return result.value;
    },
    cancel() {
      clock.clearTimeout(timer);
      steps.return();
    },
  };
}
