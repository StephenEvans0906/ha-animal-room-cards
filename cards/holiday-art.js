// Holiday dates and art for the picture scenes, built to dist/holiday-art.js and loaded by cards/scene-holidays.js.
// Card config: holiday "off" or a name overrides the date; calendar: an "X's Birthday" event today means birthday.
// get(holiday, scene, date) gives { slot: svg }. Slots: dino and popstar are 420 x 210, terrarium 400 x 200 (its top 45 can be cropped).
// Hat slots (rex, neckhat, frog, frog2, cham) are already placed: draw a hat about 30 wide with its brim at 0,0.
(() => {
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const delay = (i, span) => `style="--d:${-((i * i * 17 + i * 5) % (span * 10 - 1)) / 10}s"`;
  const at = (x, y, k, inner, r) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ""} scale(${k})">${inner}</g>`;
  const HEART = `<path d="M0 6C-14 -4 -9 -13 0 -7C9 -13 14 -4 0 6Z"/>`;
  const santa = `<path d="M-13 0C-11 -17 3 -24 19 -13L14 -8C10 -10 10 -6 12 0Z" fill="#d8323c"/><rect x="-16" y="-3" width="31" height="7" rx="3.5" fill="#fff"/><circle cx="18" cy="-10" r="4.5" fill="#fff"/>`;
  const party = (a, b) => `<path d="M-11 2L1 -27L12 2Q0 6 -11 2Z" fill="${a}"/><path d="M-8 -5L10 -3L7.5 -10L-5 -12ZM-2 -19L4.5 -18L1 -27Z" fill="${b}"/><circle cx="1" cy="-27" r="4" fill="#fff"/>`;
  const ears = `<path d="M-9 1C-19 -12 -17 -32 -9 -31C-2 -30 -3 -12 -3 1ZM3 1C2 -14 6 -32 13 -30C20 -27 15 -10 9 1Z" fill="#fff"/><path d="M-8 -3C-14 -13 -13 -26 -9 -26C-5 -25 -5 -12 -5 -3ZM5 -3C5 -13 8 -26 12 -25C16 -23 12 -10 8 -3Z" fill="#ffb3cf"/>`;
  const witch = `<path d="M-10 -1L-2 -20Q2 -29 12 -25L6 -20L11 -1Z" fill="#3b1f5c"/><path d="M-10.5 -1L-8.5 -6H9.700L11 -1Z" fill="#ff8a1f"/><ellipse cy="1" rx="20" ry="4" fill="#2b1545"/>`;
  const turkey = `${many(5, (i) => `<ellipse cy="-19" rx="5" ry="12" fill="${["#d8562b", "#f0a72e", "#b3392c", "#f0a72e", "#d8562b"][i]}" transform="rotate(${-56 + i * 28})"/>`)}<ellipse cy="-5" rx="13" ry="10" fill="#8a4f2a"/><circle cx="-3" cy="-13" r="6.5" fill="#a8642f"/><circle cx="-5" cy="-14.5" r="1.3" fill="#1d1208"/><path d="M-9 -13L-14 -11L-9 -10Z" fill="#ffc23d"/><path d="M-9 -10Q-10 -5 -7.5 -6Z" fill="#e23b3b"/>`;
  const egg = (a, b) => `<path d="M0 -13C7 -13 10 -4 10 1C10 7 6 10 0 10S-10 7 -10 1C-10 -4 -7 -13 0 -13Z" fill="${a}"/><path d="M-9.5 -2L-5 -5L0 -1L5 -5L9.5 -2" stroke="${b}" stroke-width="2.6" fill="none"/><g fill="${b}"><circle cx="-5" cy="4" r="1.6"/><circle cy="5" r="1.6"/><circle cx="5" cy="4" r="1.6"/></g>`;
  const pumpkin = `<path d="M-2 -12Q-2 -19 4 -20L5 -17Q2 -16 2 -12Z" fill="#4d7a34"/><ellipse cx="-8" rx="9" ry="12" fill="#e8741a"/><ellipse cx="8" rx="9" ry="12" fill="#e8741a"/><ellipse rx="9" ry="13" fill="#ff8f2b"/>`;
  const jack = `${pumpkin}<g class="hh-glow" fill="#ffe27a"><path d="M-9 -2L-5.5 -7L-2 -2ZM2 -2L5.5 -7L9 -2ZM-10 3Q0 6 10 3Q6 11 0 11T-10 3Z"/></g>`;
  const bat = `<path d="M0 -2L-2 -6L-3 -2Q-9 -9 -17 -5Q-12 -3 -12 2Q-8 -1 -5 4Q-2 1 0 5Q2 1 5 4Q8 -1 12 2Q12 -3 17 -5Q9 -9 3 -2L2 -6Z" fill="#1d1030"/>`;
  const bats = (list) => list.map(([x, y, k], i) => at(x, y, k, `<g class="hh-bat" ${delay(i + 1, 5)}>${bat}</g>`)).join("");
  const leaf = `<path d="M0 -9Q3 -5 8 -6Q5 -1 8 3Q3 2 0 8Q-3 2 -8 3Q-5 -1 -8 -6Q-3 -5 0 -9Z"/>`;
  const falling = (n, shape, colors, span) => `<g>${many(n, (i) => `<g transform="translate(${(i * 97) % 414 + 3} -12)"><g class="hh-fall" fill="${colors[i % colors.length]}" style="--d:${-((i * i * 17 + i * 5) % (span * 10 - 1)) / 10}s;--t:${span}s">${shape(i)}</g></g>`)}</g>`;
  const snow = falling(22, (i) => `<circle r="${1.6 + (i % 3) * 0.7}"/>`, ["#fff"], 9);
  const CONF = ["#ffd23f", "#ff5fa2", "#5ad1ff", "#7dff9b", "#a76bff", "#ff8a3a"];
  const confetti = falling(24, () => `<rect x="-2.5" y="-4" width="5" height="8" rx="1"/>`, CONF, 7);
  const leaves = falling(16, () => leaf, ["#e2762c", "#c2452d", "#f0b13a", "#a35a2a"], 11);
  const burst = (x, y, r, c, i) => `<g transform="translate(${x} ${y})"><g class="hh-burst" style="--d:${-i * 0.7}s" stroke="${c}" stroke-width="2.6" stroke-linecap="round">${many(10, (k) => { const a = (k * Math.PI) / 5; return `<path d="M${(Math.cos(a) * r * 0.35).toFixed(1)} ${(Math.sin(a) * r * 0.35).toFixed(1)}L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}"/>`; })}</g></g>`;
  const show = (c) => [[222, 34, 27], [150, 46, 19], [292, 42, 21], [92, 34, 23], [356, 32, 25], [40, 66, 16]].map(([x, y, r], i) => burst(x, y, r, c[i % c.length], i)).join("");
  const night = (c, o) => `<rect width="420" height="210" fill="${c}" opacity="${o}"/><g fill="#fff">${many(26, (i) => `<circle cx="${(i * 83) % 417}" cy="${(i * 37) % 118 + 3}" r="${0.7 + (i % 3) * 0.35}" opacity=".8"/>`)}</g>`;
  const rise = (n, x0, w, colors) => `<g>${many(n, (i) => `<g transform="translate(${x0 + ((i * 61) % w)} 60)"><g class="hh-rise" fill="${colors[i % colors.length]}" ${delay(i, 5)}><g transform="scale(${0.8 + (i % 3) * 0.3})">${HEART}</g></g></g>`)}</g>`;
  const bulbLine = (a, c, b, n) => `<g class="hh-bulbs">${many(n, (i) => { const t = (i + 0.5) / n, p = (k) => ((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]).toFixed(1); return `<circle cx="${p(0)}" cy="${p(1)}" r="2.6" fill="${["#ff6b6b", "#ffd86b", "#6bd0ff", "#ff9be0"][i % 4]}"/>`; })}</g>`;
  const balloon = (x, y, c, i) => `<g transform="translate(${x} ${y})"><g class="hh-bob" ${delay(i + 1, 3)}><path d="M0 16Q-4 30 1 46" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/><ellipse rx="12" ry="15" fill="${c}"/><path d="M-3 18L0 14L3 18Z" fill="${c}"/><ellipse cx="-4" cy="-6" rx="2.5" ry="4" fill="#fff" opacity=".5"/></g></g>`;
  const bunting = (w, y, colors) => `<path d="M0 ${y}Q${w / 2} ${y + 30} ${w} ${y}" stroke="#fff" stroke-width="1.5" fill="none"/>${many(13, (i) => { const t = (i + 0.5) / 13, x = t * w, yy = y + 60 * t * (1 - t); return `<path d="M${(x - 9).toFixed(1)} ${yy.toFixed(1)}h18l-9 15Z" fill="${colors[i % colors.length]}"/>`; })}`;
  const flag = (x, y) => at(x, y, 1, `<path d="M0 0V-46" stroke="#e9e2d0" stroke-width="2.5"/><rect y="-46" width="40" height="24" fill="#fff"/><path d="M0 -44.300H40M0 -37.500H40M0 -30.700H40M0 -23.800H40" stroke="#c8313c" stroke-width="3.4"/><rect y="-46" width="17" height="13.5" fill="#2c4a9a"/><g fill="#fff">${many(9, (i) => `<circle cx="${3.5 + (i % 3) * 5}" cy="${-43 + Math.floor(i / 3) * 3.8}" r="1"/>`)}</g>`);
  const flower = (x, y, k, c, stem) => at(x, y, k, `${stem ? `<path d="M0 0V${stem}" stroke="#2f7a45" stroke-width="2.5"/>` : ""}<g fill="${c}">${many(5, (i) => `<ellipse cy="-7" rx="4.5" ry="7" transform="rotate(${i * 72})"/>`)}</g><circle r="3.5" fill="#f6d365"/>`);
  const cake = (x, y) => at(x, y, 1, `<rect x="-26" y="-22" width="52" height="22" rx="3" fill="#ff8fc0"/><path d="M-26 -14Q-19.5 -6 -13 -14T0 -14T13 -14T26 -14V-20Q26 -22 23 -22H-23Q-26 -22 -26 -20Z" fill="#fff"/>${many(4, (i) => `<rect x="${-17 + i * 10}" y="-33" width="4" height="11" fill="${CONF[i + 1]}"/><ellipse class="hh-glow" cx="${-15 + i * 10}" cy="-37" rx="2.2" ry="4" fill="#ffd23f"/>`)}`);
  const RWB = ["#e0383f", "#ffffff", "#3b63d8"];
  // recolor a dance floor, its stage lights and the smoke behind
  const stage = (floor, tint, o) => `<style>${floor.map((c, i) => `.floor path:nth-child(${floor.length}n+${i + 1}) { fill: ${c}; }`).join("")}.prog .beam:nth-of-type(4n+1) path { fill: ${floor[0]}; } .prog .beam:nth-of-type(4n+3) path { fill: ${floor[1]}; }</style><rect width="420" height="210" fill="${tint}" opacity="${o}"/>`;
  const PH = party("#5ad1ff", "#ff5fa2"), PH2 = party("#ffd23f", "#a76bff");
  const moon = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r + 14}" fill="#fff6c9" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fdf3c4"/><g fill="#e8d99a" opacity=".7"><circle cx="${x - r * 0.4}" cy="${y - r * 0.3}" r="${r * 0.17}"/><circle cx="${x + r * 0.35}" cy="${y + r * 0.35}" r="${r * 0.22}"/><circle cx="${x + r * 0.45}" cy="${y - r * 0.45}" r="${r * 0.1}"/></g>`;
  const eggs = (list) => list.map(([x, y, k], i) => at(x, y, k, egg(["#ffb3d9", "#a8e6ff", "#fff09a", "#c9b3ff", "#b8f5c0"][i % 5], ["#7a5cff", "#ff7ab0", "#ff9a3d", "#ffffff", "#3aa8d8"][i % 5]), (i % 2 ? 1 : -1) * 10)).join("");

  const ART = {
    christmas: {
      dino: () => ({
        hill: `<path d="M0 151 Q90 113 190 151 T420 141" stroke="#fff" stroke-width="7" fill="none"/>`, ground: `<path d="M0 189 Q110 173 220 189 T420 185" stroke="#fff" stroke-width="6" fill="none"/>`,
        neck: `<path d="M140 100Q150 109 162 103L160 112Q157 114 154 114L160 133H150L146 114Q141 112 138 108Z" fill="#d8323c"/>`, rex: santa, front: snow,
      }),
      popstar: () => ({
        floor: `<path d="M56 170H68V184H56Z" fill="#6b4427"/><path d="M62 84L84 114H74L94 142H82L106 173H18L42 142H30L50 114H40Z" fill="#1f7a45"/><path d="M62 72L65 80L73 80L67 85L69 93L62 88L55 93L57 85L51 80L59 80Z" fill="#ffd23f"/>` +
          `<g class="hh-bulbs">${[[62, 102], [52, 122], [71, 125], [44, 148], [62, 142], [82, 150], [32, 166], [54, 164], [74, 165], [93, 167]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${["#ff5fa2", "#ffd23f", "#5ad1ff"][i % 3]}"/>`).join("")}</g>` +
          `<path d="M92 168H116V188H92Z" fill="#d8323c"/><path d="M104 168V188M92 177H116" stroke="#fff" stroke-width="3"/><path d="M8 172H28V188H8Z" fill="#5a8fe6"/><path d="M18 172V188" stroke="#ffd23f" stroke-width="3"/>`,
        front: snow,
      }),
      terrarium: () => ({ ferns: bulbLine([338, 172], [330, 104], [288, 82], 7) + bulbLine([344, 172], [360, 104], [398, 96], 7) + bulbLine([341, 172], [346, 96], [344, 58], 8), branch: bulbLine([4, 131], [96, 127], [200, 108], 9), frog: santa }),
    },
    newyear: {
      dino: () => ({ sky: night("#171a4d", 0.88), front: show(CONF), rex: PH, neckhat: PH2 }),
      popstar: (d) => ({
        back: night("#150f3a", 0.7),
        floor: `<path d="M340 0V150" stroke="#d9d4ee" stroke-width="2.5"/><g class="hh-drop"><circle cx="340" cy="40" r="23" fill="#c9d6ff"/><g stroke="#7d8fd0" stroke-width="1.2" fill="none"><path d="M317 40H363M320 29H360M320 51H360M340 17V63"/><ellipse cx="340" cy="40" rx="12" ry="23"/></g><g class="hh-bulbs" fill="#fff">${[[330, 30], [347, 34], [334, 47], [351, 49], [340, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join("")}</g></g>` +
          `<text x="72" y="152" text-anchor="middle" font-size="42" font-weight="800" fill="#ffd23f" stroke="#120b22" stroke-width="1.5">${d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()}</text>`,
        front: confetti,
      }),
      terrarium: () => ({
        back: `<rect width="400" height="200" fill="#0b1c2e" opacity=".55"/>`,
        front: many(20, (i) => `<g transform="translate(${(i * 83) % 380 + 10} ${(i * 47) % 116 + 56})"><g class="hh-fly" ${delay(i, 6)}><circle r="6" fill="#f7ff9a" opacity=".25"/><circle r="2.1" fill="#fbffc2"/></g></g>`), frog: PH, frog2: PH2,
      }),
    },
    valentine: {
      dino: () => ({ mid: rise(12, 205, 36, ["#ff5f8f", "#ff9cbc", "#e8365f"]), rex: at(0, -4, 1.3, `<g fill="#ff4f7d">${HEART}</g>`), ground: [[44, 200], [118, 199], [300, 201], [372, 200]].map(([x, y]) => at(x, y, 0.9, `<g fill="#ff7ba0">${HEART}</g>`)).join("") }),
      popstar: () => ({ back: stage(["#ff5f8f", "#ffb3cb", "#e8365f"], "#d81e5b", 0.5), front: rise(14, 10, 400, ["#ff5f8f", "#fff", "#ffb3cb"]).replace(/ 60\)/g, " 190)") }),
      terrarium: () => ({
        branch: many(9, (i) => { const x = 12 + i * 22; return at(x, 132 - i * 2.6 + (i % 2) * 7, 0.95, `<path d="M0 -8V-16" stroke="#3f8d47" stroke-width="1.5"/><g fill="${["#ff7ba0", "#58b368", "#e8476f"][i % 3]}">${HEART}</g>`); }),
        ferns: many(5, (i) => at(222 + i * 9, 158 - [16, 34, 46, 32, 14][i], 1.15, `<path d="M0 4Q${(2 - i) * 4} 24 ${(2 - i) * 7} ${[14, 30, 40, 28, 12][i]}" stroke="#3f8d47" stroke-width="1.8" fill="none"/><g fill="${i % 2 ? "#58b368" : "#ff7ba0"}">${HEART}</g>`)),
        frog: at(0, -5, 1.4, `<g fill="#ff4f7d">${HEART}</g>`),
      }),
    },
    easter: {
      dino: () => ({ ground: eggs([[34, 198, 0.8], [66, 201, 0.7], [106, 198, 0.8], [252, 200, 0.8], [282, 198, 0.7], [372, 200, 0.8]]), rex: ears, sky: `<style>.prog [data-pet="wiggle"] path[fill="#fff3d9"] { fill: #ffc4e1; } .prog g[fill="#6fbf73"] { fill: #7a5cff; }</style><rect width="420" height="210" fill="#bfe6ff"/>` }),
      popstar: () => ({ back: stage(["#ffc4e1", "#c4ecff", "#fff3b0", "#d6c6ff", "#c6f7d0"], "#e7c6ff", 0.5), floor: eggs([[40, 182, 1.2], [70, 190, 1], [102, 184, 1.1], [330, 188, 1.1], [364, 182, 1.2], [394, 190, 1]]) }),
      terrarium: () => ({ ground: eggs([[22, 173, 0.75], [50, 175, 0.65], [132, 180, 0.7], [236, 176, 0.75], [274, 175, 0.65], [380, 174, 0.75]]), frog: ears, frog2: ears }),
    },
    july4: {
      dino: () => ({ sky: night("#141a48", 0.88), hill: flag(38, 140), front: show(RWB) }),
      popstar: () => ({ back: stage(RWB, "#14205e", 0.55), floor: flag(56, 184) + flag(332, 184), front: show(RWB) }),
      terrarium: () => ({ ground: many(12, (i) => flower([16, 34, 52, 122, 140, 158, 176, 194, 212, 272, 374, 390][i], 158 + ((i * 7) % 11), 0.85, RWB[i % 3], 18)), branch: many(6, (i) => flower(16 + i * 32, 131 - i * 3.6, 0.6, RWB[i % 3])) }),
    },
    halloween: {
      dino: () => ({ sky: night("#2a1650", 0.82) + moon(352, 42, 24), front: bats([[92, 40, 0.9], [130, 66, 0.6], [280, 34, 0.8], [318, 78, 0.55]]), ground: at(258, 196, 0.85, jack) + at(48, 199, 0.75, jack), rex: witch }),
      popstar: () => ({
        back: stage(["#7a3cc2", "#ff8a1f", "#3d8f4f"], "#160b2b", 0.86) + moon(226, 84, 62), floor: `<path d="M36 176V140Q36 124 52 124T68 140V176ZM338 178V146Q338 132 352 132T366 146V178Z" fill="#4c4860"/><path d="M45 144H59M345 150H359" stroke="#2f2b41" stroke-width="3"/>` + at(92, 180, 0.9, jack) + at(318, 184, 0.75, jack),
        front: `<g class="hh-fog" fill="#d9e8d6" opacity=".3">${many(8, (i) => `<ellipse cx="${i * 62 - 10}" cy="${186 + (i % 3) * 8}" rx="58" ry="13"/>`)}</g>` + bats([[70, 50, 1], [120, 82, 0.6], [330, 42, 0.9], [376, 80, 0.6]]),
      }),
      terrarium: () => ({ back: `<rect width="400" height="200" fill="#1d1038" opacity=".6"/>` + moon(250, 82, 20), ground: at(30, 172, 0.8, jack) + at(150, 178, 0.65, jack) + at(203, 177, 0.75, jack), front: bats([[208, 74, 0.7], [292, 66, 0.55]]), frog: witch, frog2: witch }),
    },
    thanksgiving: {
      dino: () => ({ rex: turkey, hill: `<path d="M0 150 Q90 112 190 150 T420 140 V210 H0Z" fill="#a8641f" opacity=".6"/>`, ground: at(56, 200, 0.7, pumpkin) + at(78, 203, 0.5, pumpkin) + at(262, 199, 0.65, pumpkin), front: leaves }),
      popstar: () => ({ back: stage(["#e2762c", "#f0b13a", "#b3392c"], "#8a3d12", 0.45), floor: at(48, 184, 1, pumpkin) + at(76, 190, 0.7, pumpkin) + at(368, 186, 0.9, pumpkin), front: leaves }),
      terrarium: () => ({ back: `<rect width="400" height="200" fill="#c2701f" opacity=".3"/>`, ground: at(30, 173, 0.7, pumpkin) + at(204, 177, 0.7, pumpkin) + at(150, 182, 0.5, pumpkin), frog: turkey, front: leaves }),
    },
    birthday: {
      dino: () => ({ sky: bunting(420, 2, CONF), rex: PH, neckhat: PH2, hill: balloon(30, 84, "#ff5fa2", 0) + balloon(56, 66, "#5ad1ff", 1) + balloon(388, 72, "#ffd23f", 2) + balloon(362, 54, "#a76bff", 3), ground: at(258, 204, 0.8, cake(0, 0)) }),
      popstar: () => ({ floor: balloon(28, 92, "#ff5fa2", 0) + balloon(58, 74, "#ffd23f", 1) + balloon(86, 100, "#5ad1ff", 2) + balloon(352, 78, "#7dff9b", 3) + balloon(386, 98, "#a76bff", 4) + cake(66, 190), front: confetti }),
      terrarium: () => ({ back: balloon(218, 96, "#ff8fc0", 0) + balloon(252, 78, "#ffd86b", 1) + balloon(280, 104, "#6bd0ff", 2), frog: PH, frog2: PH2, cham: PH, ground: at(150, 184, 0.75, cake(0, 0)) }),
    },
  };
  const CSS = `[data-h] { pointer-events: none; }
.hh-fall { animation: hh-fall var(--t) linear var(--d) infinite; }
.hh-rise { animation: hh-rise 5s ease-out var(--d) infinite; }
.hh-burst { animation: hh-burst 4.200s ease-out var(--d) infinite; }
.hh-bulbs circle { animation: hh-glow 1.400s ease-in-out infinite alternate; }
.hh-bulbs circle:nth-child(even) { animation-delay: -1.400s; }
.hh-glow { animation: hh-glow 1.100s ease-in-out infinite alternate; }
.hh-bat { animation: hh-bat 5s ease-in-out var(--d) infinite alternate; }
.hh-bob { animation: hh-bob 3s ease-in-out var(--d) infinite alternate; }
.hh-fly { animation: hh-fly 6s ease-in-out var(--d) infinite alternate; }
.hh-fog { animation: hh-fog 9s ease-in-out infinite alternate; }
.hh-drop { animation: hh-drop 12s linear infinite; }
@keyframes hh-fall { to { transform: translateY(236px) rotate(300deg); } }
@keyframes hh-rise { 0% { opacity: 0; } 15% { opacity: 1; } 100% { opacity: 0; transform: translate(14px, -130px); } }
@keyframes hh-burst { 0% { opacity: 0; transform: scale(.1); } 12% { opacity: 1; } 35% { opacity: 1; transform: none; } 55%, 100% { opacity: 0; transform: translateY(6px) scale(1.08); } }
@keyframes hh-glow { from { opacity: .45; } }
@keyframes hh-bat { 25% { transform: translate(9px, -6px) scaleX(.7); } 50% { transform: translate(18px, 2px); } 75% { transform: translate(26px, -5px) scaleX(.7); } 100% { transform: translate(34px, 0); } }
@keyframes hh-bob { to { transform: translateY(-7px) rotate(3deg); } }
@keyframes hh-fly { 0% { opacity: .2; } 50% { opacity: 1; } 100% { opacity: .35; transform: translate(16px, -14px); } }
@keyframes hh-fog { to { transform: translateX(-34px); } }
@keyframes hh-drop { 85%, 100% { transform: translateY(88px); } }
@media (prefers-reduced-motion: reduce) { [data-h] * { animation: none !important; } .hh-rise, .hh-fall { display: none; } }`;
  const get = (name, scene, date) => {
    const f = ART[name] && ART[name][scene], out = f ? f(date) : {}, first = scene === "dino" ? "sky" : "back";
    if (f) out[first] = `<style>${CSS}</style>${out[first] || ""}`;
    return out;
  };
  const easter = (y) => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  };
  const pick = (d) => {
    const y = d.getFullYear(), md = (d.getMonth() + 1) * 100 + d.getDate();
    if (md === 1231 || md === 101) return "newyear";
    for (const [from, to, name] of [[1201, 1230, "christmas"], [208, 214, "valentine"], [701, 704, "july4"], [1001, 1031, "halloween"]]) if (md >= from && md <= to) return name;
    const left = Math.round((easter(y) - new Date(y, d.getMonth(), d.getDate())) / 864e5);
    if (left >= 0 && left <= 7) return "easter";
    const turkey = 1122 + ((11 - new Date(y, 10, 1).getDay()) % 7);
    return md >= turkey - 10 && md <= turkey ? "thanksgiving" : "";
  };
  const days = {};
  const birthday = (hass, id, d, again) => {
    if (!id || !hass || typeof hass.callApi !== "function") return false;
    const from = new Date(d.getFullYear(), d.getMonth(), d.getDate()), key = `${id} ${from.getTime()}`;
    if (days[key] === undefined) {
      days[key] = false;
      const to = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      hass.callApi("GET", `calendars/${id}?start=${encodeURIComponent(from.toISOString())}&end=${encodeURIComponent(to.toISOString())}`)
        .then((list) => { days[key] = (list || []).some((e) => /^[^–:?-]+['’]s? birthday!?$/i.test(String((e && e.summary) || "").trim())); if (days[key]) again(); })
        .catch(() => { setTimeout(() => { delete days[key]; }, 60000); });
    }
    return days[key];
  };
  const apply = (root, scene, cfg, hass) => {
    if (!root) return;
    const d = new Date(Date.now()), again = () => apply(root, scene, cfg, hass);
    const want = cfg.holiday === "off" ? "" : cfg.holiday || (birthday(hass, cfg.calendar, d, again) ? "birthday" : pick(d));
    if ((root.dataset.holiday || "") === want) return;
    const art = want ? get(want, scene, d) : {};
    root.dataset.holiday = want;
    root.querySelectorAll("[data-h]").forEach((g) => { g.innerHTML = art[g.dataset.h] || ""; });
  };
  window.SceneHolidayArt = { names: Object.keys(ART), pick, get, apply };
})();
