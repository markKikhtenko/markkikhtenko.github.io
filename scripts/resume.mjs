import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const { groups, cases } = runInNewContext(readFileSync("assets/content.js", "utf8") + "\n({groups,cases})");
const source = readFileSync("index.html", "utf8");
const escape = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const plain = html => html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g," ").trim();
const base = "https://markkikhtenko.github.io/";
const link = (url, label) => '<a href="' + escape(url) + '">' + escape(label) + '</a>';
const skills = [...source.matchAll(/<article class="skill">([\s\S]*?)<\/article>/g)].map(([,s]) => ({
  title: plain(s.match(/<h3>([\s\S]*?)<\/h3>/)[1]),
  summary: plain(s.match(/<p>([\s\S]*?)<\/p>/)[1]),
  tags: [...s.matchAll(/<span class="tag">([^<]+)<\/span>/g)].map(m=>plain(m[1])),
}));
const education = plain(source.match(/<p class="notice">([\s\S]*?)<\/p>/)[1]).replace(/^Образование:\s*/,"");
const intro = plain(source.match(/<p class="intro">([\s\S]*?)<\/p>/)[1]);
assert.equal(cases.length, 12);
assert.equal(groups.length, 5);
assert.equal(skills.length, 6);
const descriptions = {
  t1: "Архитектура двух внедрений «Сферы» и 8+ корпоративных АИС. Kubernetes, интеграции, HLD, безопасность, технический пресейл.",
  netris: "Техническое руководство внедрениями систем цифровой безопасности. Согласование требований к продукту, координация разработки и миграции инфраструктуры.",
  "indusoft-pm": "До четырёх проектов одновременно; команды 10–15 человек. Два металлургических внедрения LIMS в восьми лабораториях, 10+ заказных модулей и интеграций, запуск и обучение 150+ пользователей за период работы.",
  "indusoft-eng": "Проекты внедрения и развития I-LDS: РНПК, СНПЗ, Уфаоргсинтез, Северсталь, Агроплем и другие заказчики. C#/.NET, SQL/T-SQL, адаптация лабораторных процессов. Отдельный проект заказной разработки: сдано 14 доработок.",
  energy: "Сменная эксплуатация, диагностика и обслуживание систем тепловой автоматики и измерений. Оперативный персонал ЦТАИ Калининской АЭС.",
};
const career = groups.map(g => '<div class="career"><div class="date">'+escape(g.period)+'</div><div><h3>'+escape(g.title)+'</h3><div class="role">'+escape(g.subtitle)+'</div><p>'+escape(descriptions[g.id] || cases.filter(c=>c.group===g.id).map(c=>c.metric).join(" · "))+'</p></div></div>').join("");
const skillsHtml = skills.map(s=>'<div class="skill"><h3>'+escape(s.title)+'</h3><p>'+escape(s.summary)+'</p><div class="tech">'+escape(s.tags.join(" · "))+'</div></div>').join("");
const brand = '<div class="brand"><span>BEYOND CV</span><span>Mark Kikhtenko · '+link(base,"markkikhtenko.github.io")+'</span></div>';
const page = (content) => '<section class="page">'+brand+content+'</section>';
const award = cases.find(c=>c.recognition);
const personal = cases.find(c=>c.personalRecognition);
const recognition = '<div class="recognition"><h3>'+escape(award.recognition.title)+'</h3><p>'+escape(award.recognition.date)+' · '+escape(award.recognition.nomination)+'. '+escape(award.recognition.description)+'</p><div class="tech">'+(award.sources||[]).map(([name,url])=>link(url,name)).join(" · ")+'</div></div><div class="recognition"><h3>'+escape(personal.personalRecognition.title)+'</h3><p>'+escape(personal.personalRecognition.description)+'</p></div>';
const caseHtml = c => {
 const g=groups.find(g=>g.id===c.group);
 return '<article class="project"><div class="meta">CASE '+escape(c.num)+' · '+escape(g.title)+' · '+escape(g.period)+'</div><h3>'+escape(c.title)+'</h3><p>'+escape(c.summary)+'</p><p><b>Роль:</b> '+escape(c.role)+'</p><p><b>Результат:</b> '+escape(c.result)+'</p><div class="tech">'+escape(c.tags.join(" · "))+'</div><div class="project-link">'+link(base+"#case-"+c.id,"Подробный кейс и архитектурные схемы ↗")+'</div></article>';
};
const pages = [
 page('<h1>Марк Кихтенко</h1><div class="name-en">Mark Kikhtenko</div><div class="headline">Solution Architect · System Integration · IT Delivery</div><div class="contacts">'+link("mailto:mark1352@mail.ru","mark1352@mail.ru")+' · '+link("https://t.me/Kikhtenko_Mark","Telegram")+' · '+link("https://github.com/markKikhtenko","GitHub")+'</div><p class="intro">'+escape(intro)+'</p><div class="metrics"><div><strong>10 лет</strong><span>Инженерия и корпоративное ИТ</span></div><div><strong>8+</strong><span>Корпоративных АИС</span></div><div><strong>8</strong><span>Лабораторий в двух проектах</span></div></div><h2>Профессиональный опыт</h2>'+career),
 page('<div class="kicker">ПРОФЕССИОНАЛЬНЫЙ ПРОФИЛЬ</div><h2 class="page-title">Компетенции и образование</h2>'+skillsHtml+'<h2>Образование</h2><p>'+escape(education)+'</p><h2>Профессиональное признание</h2>'+recognition),
 ...Array.from({length:4},(_,i)=>page('<div class="kicker">ПРИЛОЖЕНИЕ · ПРОФЕССИОНАЛЬНЫЕ КЕЙСЫ</div><h2 class="page-title">Проекты и результаты <span class="range">'+(i*3+1)+'–'+(i*3+3)+' / 12</span></h2>'+cases.slice(i*3,i*3+3).map(caseHtml).join(""))),
];
const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Марк Кихтенко | Резюме и проекты</title><style>'+
`@page{size:A4;margin:13mm 16mm 17mm}*{box-sizing:border-box}body{margin:0;color:#242b3b;font:10pt/1.35 Arial,"Liberation Sans",sans-serif}a{color:#334f93;text-decoration:none}p{margin:0 0 2mm}h1,h2,h3{margin:0;color:#17233e}h1{font-size:29pt;line-height:1.04;letter-spacing:-.7pt}h2{font-size:15pt;margin:5mm 0 2.7mm}h3{font-size:11.5pt;line-height:1.23;margin:0 0 1.2mm}.page{break-after:page}.page:last-child{break-after:auto}.brand{display:flex;justify-content:space-between;border-bottom:.35mm solid #bac5d9;padding:0 0 2.7mm;margin-bottom:5mm;font-size:8pt;letter-spacing:.3pt;color:#53617a}.brand>span:first-child{font-weight:bold;color:#334f93}.name-en{font-size:12pt;color:#67758c;margin:1mm 0 2mm}.headline{font-weight:bold;font-size:13pt;margin-bottom:2mm;color:#334f93}.contacts{font-size:9pt;margin-bottom:3.5mm}.intro{font-size:11pt;line-height:1.45;margin-bottom:3mm}.metrics{display:grid;grid-template-columns:repeat(3,1fr);background:#f0f3f8;border-radius:2mm;margin:3mm 0 4mm;padding:3mm 4mm;gap:4mm}.metrics strong{display:block;color:#334f93;font-size:19pt;line-height:1.1}.metrics span{font-size:8.4pt;display:block;margin-top:1mm}.career{display:grid;grid-template-columns:35mm 1fr;gap:3mm;padding:2.5mm 0;border-top:.2mm solid #dfe4ed;break-inside:avoid}.date{font-size:9pt;color:#65728a}.role{font-weight:bold;font-size:9pt;color:#526486;margin-bottom:1mm}.career p{margin:0;font-size:9.6pt}.kicker,.meta{font-size:8pt;letter-spacing:.5pt;color:#617395;font-weight:bold}.page-title{font-size:21pt;margin:2mm 0 5mm;letter-spacing:-.4pt}.skill{padding:1.8mm 0 2.1mm;border-bottom:.2mm solid #e0e5ee;break-inside:avoid}.skill p{margin-bottom:1mm}.tech{color:#56698b;font-size:8.4pt;line-height:1.35}.recognition{margin-bottom:3mm;break-inside:avoid}.range{font-size:10pt;font-weight:normal;color:#66758d;margin-left:2mm}.project{padding:3mm 0;border-top:.25mm solid #bac5d9;break-inside:avoid}.project .meta{margin-bottom:1.5mm}.project h3{font-size:13pt;margin-bottom:2mm}.project p{font-size:9.4pt;line-height:1.35;margin-bottom:1.8mm}.project-link{font-size:8.6pt;margin-top:1.5mm}.project .tech{font-size:8pt}.project:last-child{padding-bottom:0}b{color:#243b65}`+
'</style></head><body>'+pages.join("")+'</body></html>';
assert.ok(existsSync("dist/index.html"),"Run npm run build first");
mkdirSync("dist/downloads",{recursive:true});
mkdirSync("pdf-review",{recursive:true});
writeFileSync("pdf-review/resume.html",html);
const browser = await chromium.launch({headless:true});
try {
 const page = await browser.newPage();
 await page.goto(pathToFileURL(resolve("pdf-review/resume.html")).href);
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator(".project").count(),cases.length);
 await page.pdf({path:"dist/downloads/Mark_Kikhtenko_CV.pdf",format:"A4",preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:"<span></span>",footerTemplate:'<div style="width:100%;margin:0 16mm;display:flex;justify-content:space-between;font:8px Arial;color:#66758d"><span>Beyond CV · Профессиональное портфолио</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',margin:{top:"13mm",bottom:"17mm",left:"16mm",right:"16mm"}});
} finally { await browser.close(); }
console.log("Recruiter CV generated from the current portfolio");
