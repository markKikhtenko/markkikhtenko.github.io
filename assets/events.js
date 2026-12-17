// Analytics is optional: blocked or unavailable tracking must not affect the site.
const analyticsScript = document.getElementById("portfolio-analytics");
const analyticsPrefix = analyticsScript?.dataset.prefix || "";
const analyticsPending = [];
function trackPortfolioEvent(path, title) {
  if (location.hostname !== "markkikhtenko.github.io") return;
  const event = { path: analyticsPrefix + path, title, event: true };
  if (typeof window.goatcounter?.count === "function") {
    try { window.goatcounter.count(event); } catch {}
  } else if (analyticsPending.length < 50) {
    analyticsPending.push(event);
  }
}
function flushPortfolioAnalytics() {
  if (typeof window.goatcounter?.count !== "function") return;
  for (const event of analyticsPending.splice(0)) {
    try { window.goatcounter.count(event); } catch {}
  }
}
analyticsScript?.addEventListener("load", flushPortfolioAnalytics);
analyticsScript?.addEventListener("error", () => { analyticsPending.length = 0; });

document.addEventListener("click", (e) => {
  const contact = e.target.closest("a[href]");
  if (contact) {
    const href = contact.href;
    if (href === location.origin + "/downloads/Mark_Kikhtenko_CV.pdf") trackPortfolioEvent("resume-download", "Download · Recruiter CV PDF");
    else if (href === "https://t.me/Kikhtenko_Mark") trackPortfolioEvent("contact-telegram", "Contact · Telegram");
    else if (href === "mailto:mark1352@mail.ru") trackPortfolioEvent("contact-email", "Contact · Email");
    else if (href === "https://github.com/markKikhtenko") trackPortfolioEvent("contact-github", "Contact · GitHub");
  }
});
