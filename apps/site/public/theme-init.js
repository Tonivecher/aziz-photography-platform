(() => {
  const root = document.documentElement;
  let theme = "light";

  try {
    if (!window.location.pathname.startsWith("/admin")) {
      const saved = window.localStorage.getItem("aziz-theme");
      theme = saved === "light" || saved === "dark"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    }
  } catch {
    theme = "light";
  }

  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#101216" : "#f0efec");
})();
