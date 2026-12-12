if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("in");
      observer.unobserve(entry.target);
    }
  }));
  document.querySelectorAll("main > section:not(.hero)").forEach(section => {
    section.classList.add("reveal");
    observer.observe(section);
  });
}
