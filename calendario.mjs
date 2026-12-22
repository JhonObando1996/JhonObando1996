// Genera calendario.svg con las contribuciones reales del usuario.
import { writeFileSync } from "node:fs";

const usuario = process.env.USUARIO;
const respuesta = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    query: `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{
      totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}`,
    variables: { u: usuario },
  }),
});
const json = await respuesta.json();
if (!json.data?.user) throw new Error("GitHub no devolvió datos: " + JSON.stringify(json));
const { totalContributions: total, weeks } = json.data.user.contributionsCollection.contributionCalendar;

// BSC se dibuja sobre los cuadritos: 7 filas, una por dia de la semana.
const LETRAS = [
  ["#######.", "########", "##....##", "#######.", "##....##", "########", "#######."],
  [".#######", "########", "##......", "########", "......##", "########", "#######."],
  [".######.", "########", "##....##", "##......", "##....##", "########", ".######."],
];
const filas = Array.from({ length: 7 }, (_, f) => LETRAS.map((l) => l[f]).join("....."));
const enPalabra = (col, fila) => filas[fila][col - Math.floor((weeks.length - filas[0].length) / 2)] === "#";
// Dentro de la palabra: contorno si no hubo actividad, amarillo vivo si la hubo. Fuera: amarillo opaco.
const FONDO = { NONE: "#1a1a1a", FIRST_QUARTILE: "#2e2810", SECOND_QUARTILE: "#383112", THIRD_QUARTILE: "#443b14", FOURTH_QUARTILE: "#524716" };
const COLOR = { NONE: "#4a3d00", FIRST_QUARTILE: "#D9B200", SECOND_QUARTILE: "#E8BE00", THIRD_QUARTILE: "#F5C900", FOURTH_QUARTILE: "#FFD91A" };
const MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const X = 60, Y = 112, P = 17, DUR = 12;
const fin = X + weeks.length * P, W = fin + 27, H = 272;
const pinta = (i, d) => !enPalabra(i, d.weekday) ? `fill="${FONDO[d.contributionLevel]}"`
  : `fill="${COLOR[d.contributionLevel]}"` + (d.contributionCount ? "" : ` stroke="#B89600" stroke-width="1.5"`);
let celdas = "", meses = "", anterior = -1, ultimaX = -99;

weeks.forEach((s, i) => {
  const x = X + i * P, m = Number(s.contributionDays[0].date.slice(5, 7)) - 1;
  if (m !== anterior && x - ultimaX >= 34) { meses += `<text x="${x}" y="101">${MES[m]}</text>`; ultimaX = x; }
  anterior = m;
  celdas += `<g class="c" style="animation-delay:${((i / weeks.length) * DUR).toFixed(2)}s">` +
    s.contributionDays.map((d) => `<rect x="${x}" y="${Y + d.weekday * P}" width="13" height="13" rx="3" ${pinta(i, d)}><title>${d.date}: ${d.contributionCount}</title></rect>`).join("") + "</g>";
});
const muestra = (x, atrib, t) => `<rect x="${x}" y="243" width="13" height="13" rx="3" ${atrib}/><text x="${x + 19}" y="254">${t}</text>`;
const leyenda = muestra(X, `fill="${COLOR.FOURTH_QUARTILE}"`, "Día activo dentro de BSC") + muestra(X + 180, `fill="${COLOR.NONE}" stroke="#B89600" stroke-width="1.5"`, "Por completar") + muestra(X + 300, `fill="${FONDO.FOURTH_QUARTILE}"`, "Día activo fuera de BSC");

writeFileSync("calendario.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${total} contribuciones en el último año">
<style>text{font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:12px;fill:#c9c2a4}
.c{animation:c ${DUR}s linear infinite}@keyframes c{0%{filter:brightness(2)}7%,100%{filter:none}}
.b{animation:b ${DUR}s linear infinite}@keyframes b{to{transform:translateX(${fin - X}px)}}
.g{animation:g 1.5s linear infinite}@keyframes g{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect width="${W}" height="${H}" rx="14" fill="#0a0a0a"/>
<path d="M14 0H${W - 14}A14 14 0 0 1 ${W} 14H0A14 14 0 0 1 14 0Z" fill="#FFD100"/><path d="M0 14H${W}V18H0Z" fill="#D71920"/>
<text x="24" y="52" style="font-size:20px;font-weight:800;fill:#FFD100">${total} contribuciones en el último año</text>
${meses}<text x="24" y="${Y + P + 11}">Lun</text><text x="24" y="${Y + 3 * P + 11}">Mié</text><text x="24" y="${Y + 5 * P + 11}">Vie</text>
${celdas}
<path d="M${X} 84H${fin}" stroke="#FFD100" stroke-opacity=".35" stroke-width="2"/>
<g transform="translate(${X} 74)"><g class="b"><g class="g"><circle r="9" fill="#fff"/><path d="M0-4 3.8-1.2 2.4 3.3H-2.4L-3.8-1.2Z" fill="#0a0a0a"/><path d="M0-4V-9M3.8-1.2 8.5-3M2.4 3.3 5.3 7.3M-2.4 3.3-5.3 7.3M-3.8-1.2-8.5-3" stroke="#0a0a0a" stroke-width="1.3"/></g></g></g>
${leyenda}
</svg>
`);
console.log(`calendario.svg listo: ${total} contribuciones`);
