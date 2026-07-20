/* ORACLE multi-layout site scaffolds — each layout has a distinct DOM/CSS structure.
   Offline fallback only; LLM-first generation is preferred in the app. */
(function () {
  var HEROS = {
    cars: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1920&q=80",
    cars2: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1920&q=80",
    cars3: "https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=1920&q=80",
    autoParts: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=1920&q=80",
    realEstate: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1920&q=80",
    restaurant: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1920&q=80",
    food: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1920&q=80",
    saas: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1920&q=80",
    portfolio: "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=1920&q=80",
    editorial: "https://images.unsplash.com/photo-1504711434869-e10b8d2c0a0d?w=1920&q=80",
    violet: "https://images.unsplash.com/photo-1557683316-973673bdaf15?w=1920&q=80",
    nature: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&q=80",
    fitness: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1920&q=80",
    clinic: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=1920&q=80"
  };

  function resolveHero(keyOrUrl) {
    if (!keyOrUrl) return HEROS.saas;
    if (/^https?:/i.test(keyOrUrl)) return keyOrUrl;
    if (HEROS[keyOrUrl]) return HEROS[keyOrUrl];
    var alias = {
      autoPartsHero: "autoParts",
      realEstateHero: "realEstate",
      restaurantHero: "restaurant"
    };
    return HEROS[alias[keyOrUrl] || keyOrUrl] || HEROS.saas;
  }

  function hashSeed(text) {
    var t = String(text || ""), seed = 0, i;
    for (i = 0; i < t.length; i++) seed = ((seed << 5) - seed + t.charCodeAt(i)) | 0;
    return Math.abs(seed);
  }

  function pick(arr, seed) {
    return arr[seed % arr.length];
  }

  var PALETTES = {
    gold: { bg: "#050608", surface: "#0f1219", card: "#151a24", accent: "#e8b84a", accent2: "#ff6b35", text: "#f4f6fb", muted: "#9aa3b8" },
    light: { bg: "#f8fafc", surface: "#ffffff", card: "#ffffff", accent: "#2563eb", accent2: "#0ea5e9", text: "#0f172a", muted: "#64748b" },
    red: { bg: "#0d0505", surface: "#1a0a0a", card: "#220e0e", accent: "#ef4444", accent2: "#fb923c", text: "#fef2f2", muted: "#fca5a5" },
    blue: { bg: "#050810", surface: "#0c1220", card: "#111827", accent: "#38bdf8", accent2: "#6366f1", text: "#e2e8f0", muted: "#94a3b8" },
    green: { bg: "#041208", surface: "#0a1a10", card: "#0f2216", accent: "#34d399", accent2: "#10b981", text: "#ecfdf5", muted: "#86efac" },
    warm: { bg: "#1a0f0a", surface: "#261810", card: "#322014", accent: "#fb923c", accent2: "#fbbf24", text: "#fff7ed", muted: "#fdba74" },
    cream: { bg: "#faf6f0", surface: "#fffdf8", card: "#ffffff", accent: "#b45309", accent2: "#c2410c", text: "#1c1917", muted: "#78716c" },
    ink: { bg: "#0b1020", surface: "#141a2e", card: "#1c2438", accent: "#38bdf8", accent2: "#a78bfa", text: "#f1f5f9", muted: "#94a3b8" },
    pastel: { bg: "#fdf2f8", surface: "#ffffff", card: "#fff1f2", accent: "#db2777", accent2: "#a855f7", text: "#831843", muted: "#9d174d" },
    teal: { bg: "#042f2e", surface: "#0f3d3c", card: "#134e4a", accent: "#2dd4bf", accent2: "#5eead4", text: "#f0fdfa", muted: "#99f6e4" }
  };

  /* ---- Layout: marketplace catalog (grid + filters) ---- */
  var LAYOUT_MARKETPLACE = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{{TITLE}}</title>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Figtree:wght@400;600&display=swap" rel="stylesheet"/>
<style>
:root{--bg:{{BG}};--surface:{{SURFACE}};--card:{{CARD}};--accent:{{ACCENT}};--accent2:{{ACCENT2}};--text:{{TEXT}};--muted:{{MUTED}};--line:rgba(127,127,127,.2)}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Figtree",system-ui,sans-serif;background:var(--bg);color:var(--text);line-height:1.55}
.nav{position:sticky;top:0;z-index:40;display:flex;justify-content:space-between;align-items:center;padding:16px 28px;background:color-mix(in srgb,var(--bg) 85%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
.logo{font-family:Sora,sans-serif;font-weight:800;letter-spacing:.08em;font-size:13px}.logo em{color:var(--accent);font-style:normal}
.nav a{color:var(--muted);margin-left:18px;text-decoration:none;font-size:14px}.nav a.cta{background:linear-gradient(120deg,var(--accent),var(--accent2));color:#111;padding:10px 16px;border-radius:999px;font-weight:700}
.hero{min-height:78vh;display:grid;place-items:center;position:relative;padding:80px 24px;overflow:hidden}
.hero-bg{position:absolute;inset:0;background:url("{{HERO}}") center/cover no-repeat;filter:saturate(1.05)}
.hero-ov{position:absolute;inset:0;background:linear-gradient(100deg,color-mix(in srgb,var(--bg) 92%,transparent),color-mix(in srgb,var(--bg) 45%,transparent))}
.hero-inner{position:relative;z-index:2;max-width:720px}.hero h1{font-family:Sora,sans-serif;font-size:clamp(36px,6vw,64px);line-height:1.05;margin:12px 0 16px}
.hero p{color:var(--muted);font-size:18px;margin-bottom:24px}.btn{display:inline-block;padding:14px 22px;border-radius:999px;background:linear-gradient(120deg,var(--accent),var(--accent2));color:#111;font-weight:700;text-decoration:none;margin-right:10px}
.btn-g{background:transparent;border:1px solid var(--line);color:var(--text)}
.section{padding:72px 24px;max-width:1180px;margin:0 auto}.section h2{font-family:Sora,sans-serif;font-size:clamp(26px,3vw,38px);margin-bottom:8px}
.muted{color:var(--muted)}.chips{display:flex;gap:8px;flex-wrap:wrap;margin:20px 0}.chip{padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--muted);cursor:pointer}.chip.on{border-color:var(--accent);color:var(--text);background:color-mix(in srgb,var(--accent) 15%,transparent)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;overflow:hidden;transition:.25s}.card:hover{transform:translateY(-4px);border-color:var(--accent)}
.card img{width:100%;height:180px;object-fit:cover}.card-b{padding:16px}.card-b h3{font-family:Sora,sans-serif;margin-bottom:6px}.price{color:var(--accent);font-weight:800;font-size:22px;margin-top:10px}
.feats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-top:28px}.feat{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px}.feat h3{margin-bottom:6px}
form{display:grid;gap:12px;max-width:520px}input,textarea,select{padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--text);font:inherit}
footer{padding:28px 24px;border-top:1px solid var(--line);color:var(--muted);font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
</style></head><body>
<header class="nav"><div class="logo">{{BRAND_HTML}}</div><nav><a href="#catalogo">{{CATALOG}}</a><a href="#extras">Extras</a><a href="#contacto" class="cta">Contacto</a></nav></header>
<section class="hero"><div class="hero-bg"></div><div class="hero-ov"></div><div class="hero-inner"><span class="muted" style="letter-spacing:.16em;text-transform:uppercase;font-size:11px">{{TAG}}</span><h1>{{HEADLINE}}</h1><p>{{SUB}}</p><a class="btn" href="#catalogo">Ver {{CATALOG}}</a><a class="btn btn-g" href="#contacto">Hablar con un asesor</a></div></section>
<section class="section" id="catalogo"><h2>{{CATALOG}}</h2><p class="muted">{{ITEM_LABEL}}s seleccionados · stock actualizado</p>
<div class="chips" id="chips"><button class="chip on" data-f="all">Todos</button><button class="chip" data-f="a">Serie A</button><button class="chip" data-f="b">Serie B</button><button class="chip" data-f="c">Serie C</button></div>
<div class="grid" id="grid"></div></section>
<section class="section" id="extras"><h2>Por qué elegirnos</h2><div class="feats">{{FEATURES_HTML}}</div></section>
<section class="section" id="contacto"><h2>Contacto</h2><p class="muted" style="margin-bottom:16px">Cuéntanos qué buscas — respondemos en horas.</p>
<form id="lead"><label class="muted">Nombre<input name="name" required/></label><label class="muted">Email<input type="email" name="email" required/></label><label class="muted">Mensaje<textarea name="msg" required></textarea></label><button class="btn" type="submit">Enviar</button><p id="ok" class="muted" hidden>Recibido. Te contactamos pronto.</p></form></section>
<footer><span>{{BRAND}} · generado por ORACLE</span><span>{{YEAR}}</span></footer>
<script>
var ITEMS={{ITEMS_JSON}};
function render(f){var g=document.getElementById("grid");g.innerHTML="";ITEMS.filter(function(it){return f==="all"||it.tag===f}).forEach(function(it){var el=document.createElement("article");el.className="card";el.innerHTML='<img src="'+it.img+'" alt="'+it.name+'"/><div class="card-b"><h3>'+it.name+'</h3><p class="muted">'+it.meta+'</p><div class="price">'+it.price+'</div></div>';g.appendChild(el)});}
render("all");
document.getElementById("chips").onclick=function(e){var b=e.target.closest(".chip");if(!b)return;[].forEach.call(document.querySelectorAll(".chip"),function(c){c.classList.remove("on")});b.classList.add("on");render(b.getAttribute("data-f"));};
document.getElementById("lead").onsubmit=function(e){e.preventDefault();document.getElementById("ok").hidden=false;};
</script></body></html>`;

  /* ---- Layout: restaurant / hospitality (split menu) ---- */
  var LAYOUT_RESTAURANT = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{{TITLE}}</title>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Source+Sans+3:wght@400;600&display=swap" rel="stylesheet"/>
<style>
:root{--bg:{{BG}};--surface:{{SURFACE}};--card:{{CARD}};--accent:{{ACCENT}};--accent2:{{ACCENT2}};--text:{{TEXT}};--muted:{{MUTED}}}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Source Sans 3",system-ui,sans-serif;background:var(--bg);color:var(--text)}
.top{display:flex;justify-content:space-between;padding:22px 32px;border-bottom:1px solid color-mix(in srgb,var(--muted) 30%,transparent)}
.brand{font-family:Fraunces,serif;font-size:22px}.brand em{font-style:italic;color:var(--accent)}
.top nav a{margin-left:20px;color:var(--muted);text-decoration:none}.top nav a:hover{color:var(--accent)}
.hero{display:grid;grid-template-columns:1.1fr .9fr;min-height:70vh}
.hero-copy{padding:72px 40px;display:flex;flex-direction:column;justify-content:center}
.hero-copy h1{font-family:Fraunces,serif;font-size:clamp(40px,5vw,68px);line-height:1.05;margin:16px 0}
.hero-copy p{color:var(--muted);font-size:18px;max-width:420px;margin-bottom:28px}
.hero-img{background:url("{{HERO}}") center/cover no-repeat;min-height:420px}
.btn{align-self:flex-start;padding:14px 26px;background:var(--accent);color:var(--bg);border:none;font-weight:700;border-radius:4px;text-decoration:none}
.menu{padding:80px 32px;max-width:960px;margin:0 auto}
.menu h2{font-family:Fraunces,serif;font-size:40px;margin-bottom:8px;text-align:center}
.menu .lead{text-align:center;color:var(--muted);margin-bottom:40px}
.dish{display:grid;grid-template-columns:1fr auto;gap:12px;padding:22px 0;border-bottom:1px dashed color-mix(in srgb,var(--muted) 35%,transparent)}
.dish h3{font-family:Fraunces,serif;font-size:22px}.dish p{color:var(--muted);font-size:15px}.dish .p{font-weight:700;color:var(--accent);font-size:18px}
.hours{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding:64px 32px;background:var(--surface);max-width:960px;margin:0 auto 64px;border-radius:8px}
.hours h3{font-family:Fraunces,serif;margin-bottom:12px}
form{display:grid;gap:10px}input,textarea{padding:12px;border:1px solid color-mix(in srgb,var(--muted) 40%,transparent);background:var(--card);color:var(--text);font:inherit;border-radius:4px}
footer{padding:28px 32px;color:var(--muted);font-size:13px;border-top:1px solid color-mix(in srgb,var(--muted) 25%,transparent)}
@media(max-width:860px){.hero,.hours{grid-template-columns:1fr}}
</style></head><body>
<header class="top"><div class="brand">{{BRAND_HTML}}</div><nav><a href="#menu">Menú</a><a href="#reserva">Reserva</a></nav></header>
<section class="hero"><div class="hero-copy"><span style="letter-spacing:.2em;text-transform:uppercase;font-size:11px;color:var(--accent)">{{TAG}}</span><h1>{{HEADLINE}}</h1><p>{{SUB}}</p><a class="btn" href="#reserva">Reservar mesa</a></div><div class="hero-img" role="img" aria-label="{{BRAND}}"></div></section>
<section class="menu" id="menu"><h2>{{CATALOG}}</h2><p class="lead">{{ITEM_LABEL}}s de temporada</p>{{MENU_HTML}}</section>
<section class="hours" id="reserva"><div><h3>Horario</h3><p class="muted">Mar–Jue 13:00–23:00<br/>Vie–Sáb 13:00–00:30<br/>Dom 13:00–18:00</p><p style="margin-top:16px">{{SUB}}</p></div>
<div><h3>Reserva</h3><form id="rsvp"><input name="n" placeholder="Nombre" required/><input name="p" placeholder="Personas" required/><input type="datetime-local" name="d" required/><textarea name="m" placeholder="Notas"></textarea><button class="btn" type="submit">Confirmar</button><p id="ok" hidden style="color:var(--accent);margin-top:8px">Mesa solicitada. Te confirmamos por email.</p></form></div></section>
<footer>{{BRAND}} · cocina & hospitalidad · {{YEAR}}</footer>
<script>document.getElementById("rsvp").onsubmit=function(e){e.preventDefault();document.getElementById("ok").hidden=false;};</script>
</body></html>`;

  /* ---- Layout: SaaS / product landing (bento) ---- */
  var LAYOUT_SAAS = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{{TITLE}}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Mono:wght@500&display=swap" rel="stylesheet"/>
<style>
:root{--bg:{{BG}};--surface:{{SURFACE}};--card:{{CARD}};--accent:{{ACCENT}};--accent2:{{ACCENT2}};--text:{{TEXT}};--muted:{{MUTED}};--line:rgba(127,127,127,.22)}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:"IBM Plex Sans",system-ui,sans-serif;background:var(--bg);color:var(--text)}
.bar{display:flex;justify-content:space-between;align-items:center;padding:14px 28px;border-bottom:1px solid var(--line)}
.logo{font-family:"IBM Plex Mono",monospace;font-weight:700;font-size:14px;letter-spacing:.04em}.logo em{color:var(--accent);font-style:normal}
.bar a{color:var(--muted);text-decoration:none;margin-left:16px;font-size:14px}.bar .cta{background:var(--accent);color:#041016;padding:8px 14px;border-radius:8px;font-weight:700}
.hero{padding:72px 28px 48px;max-width:1100px;margin:0 auto;display:grid;grid-template-columns:1.2fr .8fr;gap:40px;align-items:center}
.hero h1{font-size:clamp(34px,5vw,54px);line-height:1.08;letter-spacing:-.03em;margin:12px 0 16px}
.hero p{color:var(--muted);font-size:17px;margin-bottom:24px}
.hero-panel{background:linear-gradient(160deg,var(--surface),var(--card));border:1px solid var(--line);border-radius:20px;overflow:hidden;min-height:280px}
.hero-panel img{width:100%;height:100%;object-fit:cover;display:block;min-height:280px}
.row{display:flex;gap:10px;flex-wrap:wrap}.btn{padding:12px 18px;border-radius:10px;background:var(--accent);color:#041016;font-weight:700;text-decoration:none;border:none;cursor:pointer}.btn-o{background:transparent;border:1px solid var(--line);color:var(--text)}
.bento{padding:40px 28px 80px;max-width:1100px;margin:0 auto;display:grid;grid-template-columns:repeat(6,1fr);gap:14px}
.cell{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px;grid-column:span 2}.cell.wide{grid-column:span 3}.cell.tall{grid-row:span 1}
.cell h3{margin-bottom:8px;font-size:18px}.cell p{color:var(--muted);font-size:14px}
.pricing{padding:0 28px 80px;max-width:900px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px}
.price{border:1px solid var(--line);border-radius:16px;padding:24px;background:var(--surface)}.price.feat{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}.price h3{margin-bottom:6px}.price .amt{font-size:32px;font-weight:700;margin:12px 0;color:var(--accent)}.price ul{list-style:none;color:var(--muted);font-size:14px}.price li{margin:8px 0}
footer{padding:24px 28px;border-top:1px solid var(--line);color:var(--muted);font-size:13px;font-family:"IBM Plex Mono",monospace}
@media(max-width:900px){.hero,.pricing{grid-template-columns:1fr}.bento{grid-template-columns:1fr}.cell,.cell.wide{grid-column:span 1}}
</style></head><body>
<header class="bar"><div class="logo">{{BRAND_HTML}}</div><nav><a href="#features">Producto</a><a href="#pricing">Precios</a><a class="cta" href="#cta">Empezar</a></nav></header>
<section class="hero"><div><span style="font-family:IBM Plex Mono,monospace;font-size:12px;color:var(--accent)">{{TAG}}</span><h1>{{HEADLINE}}</h1><p>{{SUB}}</p><div class="row"><a class="btn" href="#cta">Probar gratis</a><a class="btn btn-o" href="#features">Ver features</a></div></div>
<div class="hero-panel"><img src="{{HERO}}" alt="{{BRAND}}"/></div></section>
<section class="bento" id="features">{{BENTO_HTML}}</section>
<section class="pricing" id="pricing">
<div class="price"><h3>Starter</h3><p class="muted">Para probar</p><div class="amt">$0</div><ul><li>1 proyecto</li><li>Soporte comunidad</li></ul></div>
<div class="price feat"><h3>Pro</h3><p class="muted">Equipos en crecimiento</p><div class="amt">$29</div><ul><li>Ilimitado</li><li>Integraciones</li><li>SLA 99.9%</li></ul></div>
<div class="price"><h3>Enterprise</h3><p class="muted">A medida</p><div class="amt">Custom</div><ul><li>SSO</li><li>Security review</li></ul></div>
</section>
<section id="cta" style="padding:0 28px 80px;max-width:560px;margin:0 auto"><h2 style="margin-bottom:12px">{{CATALOG}}</h2>
<form id="signup" style="display:grid;gap:10px"><input placeholder="Work email" type="email" required style="padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--text)"/><button class="btn" type="submit">Crear cuenta</button><p id="ok" hidden style="color:var(--accent)">Listo — revisa tu bandeja.</p></form></section>
<footer>{{BRAND}} · product docs in README · {{YEAR}}</footer>
<script>document.getElementById("signup").onsubmit=function(e){e.preventDefault();document.getElementById("ok").hidden=false;};</script>
</body></html>`;

  /* ---- Layout: portfolio (asymmetric masonry) ---- */
  var LAYOUT_PORTFOLIO = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{{TITLE}}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Manrope:wght@400;600;700&display=swap" rel="stylesheet"/>
<style>
:root{--bg:{{BG}};--surface:{{SURFACE}};--card:{{CARD}};--accent:{{ACCENT}};--accent2:{{ACCENT2}};--text:{{TEXT}};--muted:{{MUTED}}}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:Manrope,system-ui,sans-serif;background:var(--bg);color:var(--text)}
.shell{display:grid;grid-template-columns:280px 1fr;min-height:100vh}
aside{padding:40px 28px;border-right:1px solid color-mix(in srgb,var(--muted) 25%,transparent);position:sticky;top:0;height:100vh}
.logo{font-family:"Instrument Serif",serif;font-size:34px;line-height:1.1}.logo em{font-style:italic;color:var(--accent)}
aside p{color:var(--muted);margin:18px 0 28px;font-size:14px}
aside a{display:block;color:var(--muted);text-decoration:none;margin:10px 0;font-size:14px}aside a:hover{color:var(--accent)}
main{padding:40px 32px 80px}
.intro h1{font-family:"Instrument Serif",serif;font-size:clamp(36px,4vw,56px);font-weight:400;max-width:16ch;margin-bottom:12px}
.intro p{color:var(--muted);max-width:46ch;margin-bottom:36px}
.masonry{columns:2;column-gap:18px}
.shot{break-inside:avoid;margin-bottom:18px;background:var(--card);border-radius:4px;overflow:hidden}
.shot img{width:100%;display:block;aspect-ratio:4/5;object-fit:cover}.shot.wide img{aspect-ratio:16/10}
.shot figcaption{padding:14px 16px;font-size:13px}.shot strong{display:block;margin-bottom:4px}
.contact{margin-top:56px;padding:28px;background:var(--surface);border-radius:8px;max-width:480px}
.contact h2{font-family:"Instrument Serif",serif;font-size:28px;margin-bottom:8px}
form{display:grid;gap:10px;margin-top:16px}input,textarea{padding:12px;border:1px solid color-mix(in srgb,var(--muted) 30%,transparent);background:var(--bg);color:var(--text);font:inherit;border-radius:6px}
button{padding:12px 16px;background:var(--accent);color:var(--bg);border:none;font-weight:700;border-radius:6px;cursor:pointer}
@media(max-width:900px){.shell{grid-template-columns:1fr}aside{position:relative;height:auto;border-right:none;border-bottom:1px solid color-mix(in srgb,var(--muted) 25%,transparent)}.masonry{columns:1}}
</style></head><body>
<div class="shell">
<aside><div class="logo">{{BRAND_HTML}}</div><p>{{SUB}}</p><a href="#work">{{CATALOG}}</a><a href="#about">Sobre mí</a><a href="#contact">Contacto</a></aside>
<main>
<section class="intro"><h1>{{HEADLINE}}</h1><p id="about">{{TAG}} — trabajo seleccionado con narrativa visual propia.</p></section>
<section class="masonry" id="work">{{GALLERY_HTML}}</section>
<section class="contact" id="contact"><h2>Hablemos</h2><p class="muted">Proyectos, colaboraciones, encargos.</p>
<form id="cf"><input name="n" placeholder="Nombre" required/><input type="email" name="e" placeholder="Email" required/><textarea name="m" placeholder="Proyecto" required></textarea><button type="submit">Enviar</button><p id="ok" hidden style="color:var(--accent);margin-top:8px">Mensaje enviado.</p></form></section>
</main></div>
<script>document.getElementById("cf").onsubmit=function(e){e.preventDefault();document.getElementById("ok").hidden=false;};</script>
</body></html>`;

  /* ---- Layout: editorial magazine ---- */
  var LAYOUT_EDITORIAL = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{{TITLE}}</title>
<link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Work+Sans:wght@400;600&display=swap" rel="stylesheet"/>
<style>
:root{--bg:{{BG}};--surface:{{SURFACE}};--card:{{CARD}};--accent:{{ACCENT}};--accent2:{{ACCENT2}};--text:{{TEXT}};--muted:{{MUTED}}}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Work Sans",system-ui,sans-serif;background:var(--bg);color:var(--text)}
.mast{padding:28px 40px 12px;border-bottom:3px solid var(--text);display:flex;justify-content:space-between;align-items:end}
.mast h1{font-family:"Libre Baskerville",serif;font-size:clamp(28px,4vw,48px);letter-spacing:-.02em}.mast h1 em{font-style:italic;color:var(--accent)}
.mast span{font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.lead{display:grid;grid-template-columns:1.4fr 1fr;gap:0;border-bottom:1px solid color-mix(in srgb,var(--muted) 40%,transparent)}
.lead-art{min-height:420px;background:url("{{HERO}}") center/cover no-repeat}
.lead-copy{padding:48px 36px;display:flex;flex-direction:column;justify-content:center;border-left:1px solid color-mix(in srgb,var(--muted) 40%,transparent)}
.kicker{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--accent);margin-bottom:14px}
.lead-copy h2{font-family:"Libre Baskerville",serif;font-size:clamp(28px,3.5vw,42px);line-height:1.15;margin-bottom:16px}
.lead-copy p{color:var(--muted);font-size:16px;max-width:36ch}
.rail{display:grid;grid-template-columns:2fr 1fr;gap:32px;padding:40px;max-width:1200px;margin:0 auto}
.story{padding:24px 0;border-bottom:1px solid color-mix(in srgb,var(--muted) 35%,transparent)}.story h3{font-family:"Libre Baskerville",serif;font-size:24px;margin-bottom:8px}.story p{color:var(--muted)}
.side{background:var(--surface);padding:24px;border:1px solid color-mix(in srgb,var(--muted) 30%,transparent)}.side h3{font-family:"Libre Baskerville",serif;margin-bottom:12px}.side ol{padding-left:18px;color:var(--muted)}.side li{margin:10px 0}
.newsletter{margin:40px;padding:32px;background:var(--card);display:grid;grid-template-columns:1.2fr 1fr;gap:24px;align-items:center}
.newsletter h3{font-family:"Libre Baskerville",serif;font-size:28px}form{display:flex;gap:8px}input{flex:1;padding:12px;border:1px solid color-mix(in srgb,var(--muted) 40%,transparent);background:var(--bg);color:var(--text)}button{padding:12px 16px;background:var(--text);color:var(--bg);border:none;font-weight:700;cursor:pointer}
footer{padding:24px 40px;font-size:12px;color:var(--muted);border-top:1px solid color-mix(in srgb,var(--muted) 35%,transparent)}
@media(max-width:900px){.lead,.rail,.newsletter{grid-template-columns:1fr}.lead-copy{border-left:none;border-top:1px solid color-mix(in srgb,var(--muted) 40%,transparent)}}
</style></head><body>
<header class="mast"><h1>{{BRAND_HTML}}</h1><span>{{TAG}} · {{YEAR}}</span></header>
<section class="lead"><div class="lead-art"></div><div class="lead-copy"><div class="kicker">Portada</div><h2>{{HEADLINE}}</h2><p>{{SUB}}</p></div></section>
<section class="rail"><div id="stories">{{STORIES_HTML}}</div>
<aside class="side"><h3>{{CATALOG}}</h3><ol>{{SIDE_HTML}}</ol></aside></section>
<section class="newsletter"><div><h3>Boletín</h3><p style="color:var(--muted);margin-top:8px">Historias y reportajes · sin spam.</p></div>
<form id="nl"><input type="email" placeholder="tu@email.com" required/><button type="submit">Suscribirme</button></form></section>
<footer>{{BRAND}} · publicación independiente · {{YEAR}}</footer>
<script>document.getElementById("nl").onsubmit=function(e){e.preventDefault();alert("Suscripción registrada");};</script>
</body></html>`;

  /* Keep exoticCars alias pointing at marketplace for old callers */
  window.ORACLE_BUILD_TEMPLATES = {
    marketplace: LAYOUT_MARKETPLACE,
    restaurant: LAYOUT_RESTAURANT,
    saas: LAYOUT_SAAS,
    portfolio: LAYOUT_PORTFOLIO,
    editorial: LAYOUT_EDITORIAL,
    exoticCars: LAYOUT_MARKETPLACE
  };
  window.ORACLE_SITE_HEROS = HEROS;

  window.ORACLE_PICK_SITE_LAYOUT = function (userText, theme) {
    var t = String(userText || "").toLowerCase();
    var seed = hashSeed(t);
    if (theme && theme.layout) return theme.layout;
    if (/restaurant|comida|menu|menú|bar\b|cafe|cafetería|cafeteria|gastronom|chef|cocina/.test(t)) return "restaurant";
    if (/foto|photog|portfolio|diseñador|disenador|artista|studio creat|creativo|galeria|galería/.test(t)) return "portfolio";
    if (/revista|magazine|blog|editorial|periodico|periódico|noticia|prensa/.test(t)) return "editorial";
    if (/saas|software|app|dashboard|plataforma|startup|b2b|producto digital|tool|herramienta|crm|api/.test(t)) return "saas";
    if (/auto|carro|coche|vehicul|exot|lambo|ferrari|pieza|repuesto|inmobili|casa|propiedad|tienda|shop|catalogo|catálogo/.test(t)) return "marketplace";
    return pick(["saas", "portfolio", "editorial", "marketplace", "restaurant"], seed);
  };

  window.ORACLE_PICK_SITE_THEME = function (userText) {
    var t = String(userText || "").toLowerCase();
    var seed = hashSeed(t);
    var styles = ["editorial", "brutalist", "soft-pastel", "glass-tech", "warm-hospitality", "nature-calm", "sunset-brand"];
    var style = pick(styles, seed);

    if (/pieza|repuesto|autoparte|refaccion|taller|mecan/.test(t)) {
      return { key: "autoParts", layout: "marketplace", brand: pick(["Repuestos Norte", "Taller Atlas", "PiezaRápida"], seed), palette: "blue", hero: "autoParts", headline: "Repuestos originales, listos hoy", sub: "Catálogo técnico con envío 24h, compatibilidad por VIN y garantía de fábrica.", catalog: "Catálogo de piezas", itemLabel: "Pieza", tag: "Autopartes", style: style };
    }
    if (/casa|inmobili|vivienda|propiedad|apartamento|terreno|alquiler/.test(t)) {
      return { key: "realEstate", layout: "marketplace", brand: pick(["Casa Norte", "Hábitat Urbana", "Lote & Llave"], seed), palette: "green", hero: "realEstate", headline: "Propiedades con recorrido real", sub: "Visitas guiadas, financiamiento transparente y papeles listos.", catalog: "Propiedades", itemLabel: "Propiedad", tag: "Inmobiliaria", style: style };
    }
    if (/restaurant|comida|menu|menú|bar\b|cafe|cafetería|cafeteria|gastronom|chef/.test(t)) {
      return { key: "restaurant", layout: "restaurant", brand: pick(["Mesa Abierta", "Fuego Lento", "Sal Marina"], seed), palette: pick(["warm", "cream"], seed), hero: "restaurant", headline: "Cocina de temporada, mesa larga", sub: "Ingredientes locales, carta corta y reservas sin fricción.", catalog: "Carta", itemLabel: "Plato", tag: "Hospitalidad", style: "warm-hospitality" };
    }
    if (/foto|photog|portfolio|diseñador|disenador|artista|creativo|galeria|galería/.test(t)) {
      return { key: "portfolio", layout: "portfolio", brand: pick(["Luz Cruda", "Atelier Sur", "Marco Cero"], seed), palette: pick(["pastel", "cream", "teal"], seed), hero: "portfolio", headline: "Imágenes que cuentan el brief", sub: "Dirección creativa, campañas y ensayos visuales.", catalog: "Trabajos", itemLabel: "Proyecto", tag: "Portfolio", style: pick(["editorial", "soft-pastel"], seed) };
    }
    if (/revista|magazine|blog|editorial|periodico|periódico|noticia/.test(t)) {
      return { key: "editorial", layout: "editorial", brand: pick(["Cuaderno Diario", "Señal", "Órbita"], seed), palette: pick(["cream", "light", "warm"], seed), hero: "editorial", headline: "Historias con ángulo propio", sub: "Reportajes, ensayos y cultura — edición independiente.", catalog: "En este número", itemLabel: "Artículo", tag: "Editorial", style: "editorial" };
    }
    if (/saas|software|app|dashboard|plataforma|startup|b2b|crm|api|herramienta/.test(t)) {
      return { key: "saas", layout: "saas", brand: pick(["Northloop", "Stackline", "Pulseboard"], seed), palette: pick(["teal", "blue", "light"], seed), hero: "saas", headline: "Operaciones claras. Menos fricción.", sub: "Automatiza flujos, conecta datos y mide lo que importa.", catalog: "Empezar", itemLabel: "Módulo", tag: "Product", style: "glass-tech" };
    }
    if (/gym|fitness|entreno|yoga|sport/.test(t)) {
      return { key: "fitness", layout: "saas", brand: pick(["Ritmo Base", "Fuerza Diaria", "Volt Gym"], seed), palette: "red", hero: "fitness", headline: "Entrena con un plan que se adapta", sub: "Clases, coaches y progreso medible en una sola app.", catalog: "Planes", itemLabel: "Plan", tag: "Fitness", style: "brutalist" };
    }
    if (/clinica|clínica|salud|dental|medico|médico/.test(t)) {
      return { key: "clinic", layout: "saas", brand: pick(["Clínica Alba", "Salud Clara", "Centro Norte"], seed), palette: "light", hero: "clinic", headline: "Cuidado cercano, agenda simple", sub: "Reservas online, recordatorios y equipo certificado.", catalog: "Servicios", itemLabel: "Servicio", tag: "Salud", style: "nature-calm" };
    }
    if (/auto|carro|coche|vehicul|exot|lambo|ferrari|bugatti|mclaren|supercar|deportiv/.test(t)) {
      var carBrands = [
        { brand: "Apex Garage", palette: "red", hero: "cars3", headline: "Performance preparado para pista", sub: "Builds certificados, historial transparente y entrega express." },
        { brand: "Veloz Showroom", palette: "light", hero: "cars2", headline: "Seminuevos premium, cero sorpresas", sub: "Inspección de 120 puntos y prueba de manejo el mismo día." },
        { brand: "Curva Dorada", palette: "gold", hero: "cars", headline: "Colección limitada de alto rendimiento", sub: "Unidades raras con papeles y financiamiento privado." }
      ];
      var c = carBrands[seed % carBrands.length];
      return { key: "cars", layout: "marketplace", brand: c.brand, palette: c.palette, hero: c.hero, headline: c.headline, sub: c.sub, catalog: "Inventario", itemLabel: "Unidad", tag: "Autos", style: style };
    }
    var generics = [
      { brand: "Taller Norte", palette: "teal", hero: "saas", headline: "Ideas convertidas en producto", sub: "Diseño, contenido y lanzamiento en una sola pieza web.", layout: "saas" },
      { brand: "Casa Estudio", palette: "cream", hero: "portfolio", headline: "Un estudio, muchas voces", sub: "Marca, fotografía y narrativa visual a medida.", layout: "portfolio" },
      { brand: "Página Abierta", palette: "pastel", hero: "editorial", headline: "Tu historia, con tipografía propia", sub: "Landing editorial con ritmo de revista.", layout: "editorial" },
      { brand: "Mesa Local", palette: "warm", hero: "food", headline: "Sabor de barrio, carta clara", sub: "Reservas, menú y atmósfera en una sola página.", layout: "restaurant" },
      { brand: "Vitrina Live", palette: "blue", hero: "violet", headline: "Catálogo listo para vender", sub: "Filtros, fichas y lead form sin plantilla genérica.", layout: "marketplace" }
    ];
    var g = generics[seed % generics.length];
    return { key: "generic-" + g.layout, layout: g.layout, brand: g.brand, palette: g.palette, hero: g.hero, headline: g.headline, sub: g.sub, catalog: "Destacados", itemLabel: "Item", tag: "Proyecto", style: style };
  };

  function brandHtml(brand) {
    var parts = String(brand || "ORACLE").split(/\s+/);
    return parts[0] + (parts[1] ? "<em>" + parts.slice(1).join(" ") + "</em>" : "");
  }

  function defaultItems(theme, seed) {
    var key = (theme && theme.key) || "";
    var imgs = {
      cars: ["https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=800&q=80", "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=80", "https://images.unsplash.com/photo-1617788138017-21ad4d4a0b0c?w=800&q=80", "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800&q=80"],
      autoParts: ["https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=800&q=80", "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?w=800&q=80", "https://images.unsplash.com/photo-1625047509248-39b0eea5f0f1?w=800&q=80", "https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=800&q=80"],
      realEstate: ["https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&q=80", "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80", "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80", "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80"],
      food: ["https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80", "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=800&q=80", "https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?w=800&q=80", "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&q=80"]
    };
    if (key === "autoParts") {
      return [
        { name: "Kit frenos cerámicos", price: "$1,890", meta: "OEM · Garantía 24m", tag: "a", img: imgs.autoParts[0] },
        { name: "Filtro aceite premium", price: "$45", meta: "Envío 24h", tag: "b", img: imgs.autoParts[1] },
        { name: "Amortiguadores sport", price: "$620", meta: "Par · Instalación", tag: "c", img: imgs.autoParts[2] },
        { name: "Batería AGM 70Ah", price: "$210", meta: "Arranque frío", tag: "a", img: imgs.autoParts[3] }
      ];
    }
    if (key === "realEstate") {
      return [
        { name: "Penthouse Vista Mar", price: "$850,000", meta: "3 hab · 180 m²", tag: "a", img: imgs.realEstate[0] },
        { name: "Loft Centro", price: "$320,000", meta: "1 hab · 72 m²", tag: "b", img: imgs.realEstate[1] },
        { name: "Casa Jardín Norte", price: "$540,000", meta: "4 hab · patio", tag: "c", img: imgs.realEstate[2] },
        { name: "Studio Rivera", price: "$190,000", meta: "Amueblado", tag: "a", img: imgs.realEstate[3] }
      ];
    }
    if (key.indexOf("car") >= 0 || key === "exoticDark") {
      return [
        { name: "Huracán Track Spec", price: "$289,000", meta: "610 HP · 2022", tag: "a", img: imgs.cars[0] },
        { name: "GT Coupe Night", price: "$198,000", meta: "520 HP · AWD", tag: "b", img: imgs.cars[1] },
        { name: "Roadster Carbon", price: "$245,000", meta: "Cabrio · Limited", tag: "c", img: imgs.cars[2] },
        { name: "Sedan Executive", price: "$112,000", meta: "Híbrido · 2024", tag: "a", img: imgs.cars[3] }
      ];
    }
    var genericNames = [
      ["Plan Atlas", "Módulo Norte", "Kit Pulse", "Pack Orbit"],
      ["Serie Alba", "Colección Sur", "Edición Río", "Línea Costa"]
    ];
    var names = genericNames[seed % 2];
    return names.map(function (n, i) {
      return { name: n, price: ["$49", "$129", "$249", "Custom"][i], meta: "Disponible · " + (theme.itemLabel || "Item"), tag: ["a", "b", "c", "a"][i], img: imgs.cars[i % imgs.cars.length] };
    });
  }

  function featuresHtml(theme) {
    var feats = [
      ["Entrega rápida", "Procesos claros y seguimiento en tiempo real."],
      ["Calidad verificada", "Cada ítem pasa checklist antes de publicarse."],
      ["Soporte humano", "Asesores reales, no bots genéricos."],
      ["Pago seguro", "Opciones flexibles y comprobantes al instante."]
    ];
    return feats.map(function (f) {
      return '<div class="feat"><h3>' + f[0] + '</h3><p class="muted">' + f[1] + "</p></div>";
    }).join("");
  }

  function menuHtml(theme, seed) {
    var dishes = [
      ["Crudo de cítricos", "Pescado del día, yuzu, aceite de oliva", "$18"],
      ["Pasta al fuego", "Tomate asado, burrata, albahaca", "$22"],
      ["Costilla lenta", "12h, puré ahumado, chimichurri", "$34"],
      ["Postre de temporada", "Fruta local y crema ligera", "$12"]
    ];
    if (seed % 2) {
      dishes = [
        ["Tostada de aguacate", "Huevo confit, semillas", "$14"],
        ["Bowl del mercado", "Granos, verduras, tahini", "$16"],
        ["Burger dry-aged", "Pan brioche, pickles casa", "$19"],
        ["Café de especialidad", "Origen rotativo", "$5"]
      ];
    }
    return dishes.map(function (d) {
      return '<div class="dish"><div><h3>' + d[0] + "</h3><p>" + d[1] + '</p></div><div class="p">' + d[2] + "</div></div>";
    }).join("");
  }

  function bentoHtml(theme) {
    var cells = [
      ["wide", "Automatización", "Flujos que se ejecutan solos y dejan rastro auditable."],
      ["", "Integraciones", "Conecta correo, CRM y hojas sin glue code frágil."],
      ["", "Analytics", "Paneles claros: lo que mueve el negocio, no vanity metrics."],
      ["wide", "Seguridad", "Roles, logs y exportación de datos cuando lo pedimos."],
      ["", "API", "Endpoints documentados para tu stack."],
      ["", "Soporte", "Onboarding asistido la primera semana."]
    ];
    return cells.map(function (c) {
      return '<article class="cell ' + c[0] + '"><h3>' + c[1] + "</h3><p>" + c[2] + "</p></article>";
    }).join("");
  }

  function galleryHtml(seed) {
    var shots = [
      ["https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=900&q=80", "Campaña nocturna", "Dirección de arte"],
      ["https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=900&q=80", "Retrato editorial", "Luz natural"],
      ["https://images.unsplash.com/photo-1471341971476-ae15ff5dd4ea?w=900&q=80", "Producto still", "Estudio"],
      ["https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900&q=80", "Behind the lens", "Making-of"],
      ["https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=900&q=80", "Brand kit", "Identidad"]
    ];
    if (seed % 3 === 1) {
      shots = [
        ["https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=900&q=80", "Moda calle", "Lookbook"],
        ["https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=900&q=80", "Portrait series", "Color grade"],
        ["https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&q=80", "Retail story", "Campaign"],
        ["https://images.unsplash.com/photo-1460353581641-37baddab0fa2?w=900&q=80", "Detail cut", "Macro"]
      ];
    }
    return shots.map(function (s, i) {
      return '<figure class="shot' + (i % 3 === 0 ? " wide" : "") + '"><img src="' + s[0] + '" alt="' + s[1] + '"/><figcaption><strong>' + s[1] + "</strong>" + s[2] + "</figcaption></figure>";
    }).join("");
  }

  function storiesHtml(seed) {
    var stories = [
      ["La ciudad a 6 am", "Cómo cambian los barrios cuando el ruido aún no despierta."],
      ["Diseño sin plantilla", "Por qué cada marca necesita un sistema tipográfico propio."],
      ["Comida y memoria", "Un menú corto puede contar más que un catálogo infinito."]
    ];
    if (seed % 2) {
      stories = [
        ["Datos con alma", "Informes que se leen como ensayos, no como dashboards fríos."],
        ["Viaje corto", "Tres paradas, una cámara, cero filtros genéricos."],
        ["Oficios vivos", "Talleres que aún construyen a mano."]
      ];
    }
    return stories.map(function (s) {
      return '<article class="story"><h3>' + s[0] + "</h3><p>" + s[1] + "</p></article>";
    }).join("");
  }

  function sideHtml() {
    return ["Ensayo de portada", "Entrevista breve", "Guía práctica", "Agenda cultural"].map(function (x) {
      return "<li>" + x + "</li>";
    }).join("");
  }

  function fillTemplate(html, map) {
    var out = String(html || "");
    Object.keys(map).forEach(function (k) {
      out = out.split("{{" + k + "}}").join(String(map[k]));
    });
    return out;
  }

  function readmeFor(theme, layout, userText) {
    return [
      "# " + (theme.brand || "Proyecto"),
      "",
      "## Qué es",
      (theme.headline || "Sitio web") + " — " + (theme.sub || ""),
      "",
      "## Layout",
      "- Familia: `" + layout + "`",
      "- Estilo visual: `" + (theme.style || "custom") + "`",
      "- Nicho: `" + (theme.key || "custom") + "`",
      "",
      "## Contenido",
      "- Marca: " + (theme.brand || ""),
      "- Catálogo / sección: " + (theme.catalog || ""),
      "- Prompt origen: " + String(userText || "").slice(0, 200),
      "",
      "## Cómo abrir",
      "Abre `index.html` en el navegador. Si hay `styles.css` / `app.js`, ya están embebidos en el HTML de fallback.",
      "",
      "## Personalización",
      "Pide a ORACLE cambios de color, copy, secciones o imágenes; no reutiliza la misma plantilla de autos.",
      ""
    ].join("\n");
  }

  window.ORACLE_CUSTOMIZE_SITE = function (baseHtml, theme) {
    theme = theme || {};
    var seed = hashSeed((theme.brand || "") + (theme.headline || "") + (theme.key || ""));
    var p = PALETTES[theme.palette] || PALETTES.blue;
    var hero = resolveHero(theme.hero);
    var items = defaultItems(theme, seed);
    var map = {
      TITLE: (theme.brand || "Sitio") + " · " + (theme.tag || "ORACLE"),
      BRAND: theme.brand || "ORACLE",
      BRAND_HTML: brandHtml(theme.brand || "ORACLE"),
      HEADLINE: theme.headline || "Proyecto a medida",
      SUB: theme.sub || "Diseño original, contenido propio.",
      CATALOG: theme.catalog || "Destacados",
      ITEM_LABEL: theme.itemLabel || "Item",
      TAG: theme.tag || "Proyecto",
      HERO: hero,
      BG: p.bg,
      SURFACE: p.surface,
      CARD: p.card,
      ACCENT: p.accent,
      ACCENT2: p.accent2,
      TEXT: p.text,
      MUTED: p.muted,
      YEAR: String(new Date().getFullYear()),
      ITEMS_JSON: JSON.stringify(items),
      FEATURES_HTML: featuresHtml(theme),
      MENU_HTML: menuHtml(theme, seed),
      BENTO_HTML: bentoHtml(theme),
      GALLERY_HTML: galleryHtml(seed),
      STORIES_HTML: storiesHtml(seed),
      SIDE_HTML: sideHtml()
    };
    return fillTemplate(baseHtml, map);
  };

  window.ORACLE_BUILD_SITE = function (userText) {
    var theme = window.ORACLE_PICK_SITE_THEME(userText);
    var layout = window.ORACLE_PICK_SITE_LAYOUT(userText, theme);
    theme.layout = layout;
    var base = (window.ORACLE_BUILD_TEMPLATES && window.ORACLE_BUILD_TEMPLATES[layout]) || window.ORACLE_BUILD_TEMPLATES.saas;
    var html = window.ORACLE_CUSTOMIZE_SITE(base, theme);
    return {
      html: html,
      theme: theme,
      layout: layout,
      readme: readmeFor(theme, layout, userText)
    };
  };
})();
