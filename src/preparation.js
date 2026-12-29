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

// Unlike the background character warm-up, this job has a player waiting
// for it. Post the next batch immediately but yield to animation and input
// between batches. Close both ports on completion or on a restart.
export function prepareForWalk(steps, clock = window) {
  const { port1, port2 } = new clock.MessageChannel();
  let result;
  let last = clock.performance.now();
  function close() {
    port1.onmessage = null;
    port1.close();
    port2.close();
  }
  port1.onmessage = () => {
    const now = clock.performance.now();
    const budget = Math.min(80, Math.max(8, (now - last) / 4));
    last = now;
    let remaining = 128;
    do {
      result = steps.next();
      if (result.done) {
        close();
        return;
      }
    } while (--remaining && clock.performance.now() - now < budget);
    port2.postMessage(null);
  };
  port2.postMessage(null);
  return {
    get done() {
      return result?.done === true;
    },
    get value() {
      return result?.value;
    },
    cancel() {
      close();
      steps.return();
    },
  };
}
