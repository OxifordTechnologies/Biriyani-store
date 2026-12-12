// Decorative motion only: rising embers, aroma and reveal on scroll.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const bg = document.querySelector(".bg");
  for (let i = 0; i < (innerWidth < 700 ? 16 : 34); i++) {
    const s = document.createElement("span");
    s.style.cssText = `left:${Math.random() * 100}%;--s:${3 + Math.random() * 6}px;animation-duration:${8 + Math.random() * 10}s;animation-delay:-${Math.random() * 18}s`;
    bg.append(s);
  }
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(list => list.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }));
    document.querySelectorAll("main > section:not(.hero)").forEach(s => { s.classList.add("reveal"); io.observe(s); });
  }

  const hero = document.querySelector(".star");
  function releaseAroma() {
    for (let i = 0; i < 7; i++) {
      const puff = document.createElement("span");
      puff.className = "aroma-puff";
      puff.style.setProperty("--start-x", `${Math.random() * 100 - 50}px`);
      puff.style.setProperty("--drift", `${Math.random() * 70 - 35}px`);
      puff.style.setProperty("--delay", `${Math.random() * 0.6}s`);
      hero.append(puff);
      puff.addEventListener("animationend", () => puff.remove(), { once: true });
    }
  }
  document.querySelector("[data-aroma]").addEventListener("click", releaseAroma);
  hero.addEventListener("pointerenter", releaseAroma, { once: true });
  setInterval(() => {
    if (document.visibilityState === "visible") releaseAroma();
  }, 14000);
}
