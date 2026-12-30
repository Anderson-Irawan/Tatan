/* Runs in the head, before anything is drawn. Without JavaScript the pages stay complete and still. */
document.documentElement.classList.add("js");

/* The first page of a visit opens on the logo (js/intro.js). A page reached from inside the
   site opens dark and breaks the blocks away (js/site.js). Add ?intro to the address to replay. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;
  try {
    const first = /[?&]intro\b/.test(location.search) || !sessionStorage.getItem("introSeen");
    if (!first && !sessionStorage.getItem("arriving")) return;
    sessionStorage.setItem("introSeen", "1");
    sessionStorage.removeItem("arriving");
    if (first) root.classList.add("logo-intro");
  } catch (e) { return; }            /* storage blocked: the page just opens */
  root.classList.add("arriving");
  setTimeout(() => root.classList.remove("arriving"), 4000);   /* never stuck dark */
})();
