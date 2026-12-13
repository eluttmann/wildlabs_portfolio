# Failed approaches

Don't retry these without new information. One line each: what, why it failed, where the evidence is.

- **Two benchmark visits in one Chrome.** The second heavy WebGL visit crashed the browser 2.6 s in. Each visit now
  launches its own Chrome. Evidence: Stage 0 smoke test, Dec 13.
- **Chrome DevTools network emulation as the throttle.** Not tried: it may not cover fetches from Spark's web workers,
  so the benchmark throttles at its own proxy instead.
