// Genera calendario.svg con las contribuciones reales del año en curso (enero a diciembre).
// Cada 1 de enero empieza una temporada nueva, sin tocar nada.
import { writeFileSync } from "node:fs";

const usuario = process.env.USUARIO;
const anio = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "America/Guayaquil" }).format(new Date()));
const respuesta = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    query: `query($u:String!,$d:DateTime!,$h:DateTime!){user(login:$u){contributionsCollection(from:$d,to:$h){contributionCalendar{
      totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}`,
    variables: { u: usuario, d: `${anio}-01-01T00:00:00Z`, h: `${anio}-12-31T23:59:59Z` },
  }),
});
const json = await respuesta.json();
if (!json.data?.user) throw new Error("GitHub no devolvió datos: " + JSON.stringify(json));
const { totalContributions: total, weeks: datos } = json.data.user.contributionsCollection.contributionCalendar;

// Arma el año completo: los días que aún no llegan quedan vacíos en su lugar fijo.
const porFecha = new Map(datos.flatMap((w) => w.contributionDays).map((d) => [d.date, d]));
const weeks = [];
for (let t = Date.UTC(anio, 0, 1); t <= Date.UTC(anio, 11, 31); t += 864e5) {
  const date = new Date(t).toISOString().slice(0, 10), weekday = new Date(t).getUTCDay();
  if (!weeks.length || weekday === 0) weeks.push({ contributionDays: [] });
  weeks.at(-1).contributionDays.push(porFecha.get(date) ?? { date, weekday, contributionCount: 0, contributionLevel: "NONE" });
}

// BSC se dibuja sobre los cuadritos: 7 filas, una por dia de la semana.
const LETRAS = [
  ["#######.", "########", "##....##", "#######.", "##....##", "########", "#######."],
  [".#######", "########", "##......", "########", "......##", "########", "#######."],
  [".######.", "########", "##....##", "##......", "##....##", "########", ".######."],
];
const filas = Array.from({ length: 7 }, (_, f) => LETRAS.map((l) => l[f]).join("....."));
const enPalabra = (col, fila) => filas[fila][col - Math.floor((weeks.length - filas[0].length) / 2)] === "#";
// Dentro de la palabra: contorno si no hubo actividad, amarillo vivo si la hubo. Fuera: amarillo opaco.
const FONDO = { NONE: "#1c1c1c", FIRST_QUARTILE: "#5a4b0e", SECOND_QUARTILE: "#685710", THIRD_QUARTILE: "#766312", FOURTH_QUARTILE: "#857014" };
const COLOR = { NONE: "#2b2503", FIRST_QUARTILE: "#F7CB00", SECOND_QUARTILE: "#FFD100", THIRD_QUARTILE: "#FFDC33", FOURTH_QUARTILE: "#FFE76B" };
const MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const X = 60, Y = 112, P = 17, DUR = 12;
const fin = X + weeks.length * P, W = fin + 27, H = 272;
const pinta = (i, d) => !enPalabra(i, d.weekday) ? `fill="${FONDO[d.contributionLevel]}"`
  : `fill="${COLOR[d.contributionLevel]}"` + (d.contributionCount ? "" : ` stroke="#9c8000" stroke-width="1.5"`);
let celdas = "", meses = "", anterior = -1, ultimaX = -99;

weeks.forEach((s, i) => {
  const x = X + i * P, m = Number(s.contributionDays[0].date.slice(5, 7)) - 1;
  if (m !== anterior && x - ultimaX >= 34) { meses += `<text x="${x}" y="101">${MES[m]}</text>`; ultimaX = x; }
  anterior = m;
  celdas += `<g class="c" style="animation-delay:${((i / weeks.length) * DUR).toFixed(2)}s">` +
    s.contributionDays.map((d) => `<rect x="${x}" y="${Y + d.weekday * P}" width="13" height="13" rx="3" ${pinta(i, d)}><title>${d.date}: ${d.contributionCount}</title></rect>`).join("") + "</g>";
});
const muestra = (x, atrib, t) => `<rect x="${x}" y="243" width="13" height="13" rx="3" ${atrib}/><text x="${x + 19}" y="254">${t}</text>`;
const leyenda = muestra(X, `fill="${COLOR.FOURTH_QUARTILE}"`, "Día activo dentro de BSC") + muestra(X + 180, `fill="${COLOR.NONE}" stroke="#9c8000" stroke-width="1.5"`, "Por completar") + muestra(X + 300, `fill="${FONDO.FOURTH_QUARTILE}"`, "Día activo fuera de BSC");

writeFileSync("calendario.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Temporada ${anio}: ${total} contribuciones">
<style>text{font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:12px;fill:#c9c2a4}
.c{animation:c ${DUR}s linear infinite}@keyframes c{0%{filter:brightness(2)}7%,100%{filter:none}}
.b{animation:b ${DUR}s linear infinite}@keyframes b{to{transform:translateX(${fin - X}px)}}
.g{animation:g 1.5s linear infinite}@keyframes g{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect width="${W}" height="${H}" rx="14" fill="#0a0a0a"/>
<path d="M14 0H${W - 14}A14 14 0 0 1 ${W} 14H0A14 14 0 0 1 14 0Z" fill="#FFD100"/><path d="M0 14H${W}V18H0Z" fill="#D71920"/>
<text x="24" y="52" style="font-size:20px;font-weight:800;fill:#FFD100">Temporada ${anio} · ${total} contribuciones</text>
${meses}<text x="24" y="${Y + P + 11}">Lun</text><text x="24" y="${Y + 3 * P + 11}">Mié</text><text x="24" y="${Y + 5 * P + 11}">Vie</text>
${celdas}
<path d="M${X} 84H${fin}" stroke="#FFD100" stroke-opacity=".35" stroke-width="2"/>
<g transform="translate(${X} 74)"><g class="b"><g class="g"><circle r="9" fill="#fff"/><path d="M0-4 3.8-1.2 2.4 3.3H-2.4L-3.8-1.2Z" fill="#0a0a0a"/><path d="M0-4V-9M3.8-1.2 8.5-3M2.4 3.3 5.3 7.3M-2.4 3.3-5.3 7.3M-3.8-1.2-8.5-3" stroke="#0a0a0a" stroke-width="1.3"/></g></g></g>
${leyenda}
</svg>
`);
console.log(`calendario.svg listo: ${total} contribuciones`);
