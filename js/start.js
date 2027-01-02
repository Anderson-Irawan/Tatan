/* Runs in the head, before anything is drawn. Without JavaScript the pages stay complete and still. */
document.documentElement.classList.add("js");

/* The first page of a visit, and every page reached from inside the site, opens on the logo
   (js/intro.js). Add ?intro to the address to replay. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;
  try {
    /* opened from a piece of the home page: the page comes out from under that piece's colour */
    const tile = sessionStorage.getItem("tile");
    if (tile) {
      sessionStorage.removeItem("tile");
      root.style.setProperty("--tile", tile);
      root.classList.add("from-tile");
      return;
    }
    const first = /[?&]intro\b/.test(location.search) || !sessionStorage.getItem("introSeen");
    if (!first && !sessionStorage.getItem("arriving")) return;
    sessionStorage.setItem("introSeen", "1");
    sessionStorage.removeItem("arriving");
    root.classList.add("logo-intro");
    if (!first) root.classList.add("from-inside");
  } catch (e) { return; }            /* storage blocked: the page just opens */
  root.classList.add("arriving");
  setTimeout(() => root.classList.remove("arriving"), 4000);   /* never stuck dark */
})();
