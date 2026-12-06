import { landingImages } from "./landing-features";

const moments = [
  ["02.10", 130, "Keluhan di malam hari", "Ada keluhan yang ingin kamu tulis sebelum menentukan langkah berikutnya.", "Chat AI Klinis RAG membantu menyusun keluhan dan menampilkan panduan awal serta rujukan saat tersedia. Hasilnya bukan diagnosis dokter.", "h-berpikir"],
  ["07.15", 435, "Jadwal minum obat", "Pengingat obat yang sudah kamu buat muncul pada jadwal hari ini.", "Buka pengingat, lalu tandai jadwal sebagai sudah dilakukan atau dilewati.", "h-berpikir"],
  ["11.00", 660, "Memeriksa gejala", "Ingin menjawab pertanyaan yang sesuai dengan keluhanmu.", "Pilih modul skrining klinis, jawab pertanyaannya, lalu baca hasil panduan awal yang tidak menggantikan diagnosis dokter.", "h-kaca-pembesar"],
  ["15.30", 930, "Bertemu dokter", "Ingin mengajukan konsultasi melalui video.", "Lihat dokter dan slot yang tersedia di Komunitas. Masuk ke ruang video setelah permintaan konsultasi dikonfirmasi.", "h-mencatat"],
  ["21.30", 1290, "Membuka catatan", "Ingin melihat kembali catatan pemeriksaan dan pengukuran.", "Buka riwayat SOAP, hasil skrining, atau log pengukuran pada menu masing-masing.", "h-peluk-hati"],
];

const clamp = (value) => Math.max(0, Math.min(1, value));
const lerp = (start, end, progress) => start + (end - start) * progress;

export function initLandingStory() {
  const root = document.querySelector(".bantusehat-landing .pt");
  if (!root) return () => {};
  const byId = (id) => root.querySelector(`#${id}`);
  const pin = byId("pin");
  const stick = byId("stick");
  const track = byId("trk");
  const cards = byId("cards");
  const line = byId("p0");
  const glow = byId("g0");
  const litLine = byId("p1");
  const route = byId("rt");
  const litRoute = byId("rt2");
  const traveler = byId("trv");
  const clock = byId("clk");
  const bar = byId("bar");
  const celestial = byId("cel");
  const moon = byId("moon");
  const sun = byId("sun");
  const stars = byId("stars");
  const hillOne = byId("h1");
  const hillTwo = byId("h2");
  const backgrounds = [1, 2, 3, 4].map((number) => byId(`b${number}`));
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const controller = new AbortController();
  const timeouts = new Set();
  let frame = 0;
  let resizeTimer = 0;
  let alive = true;
  let width, height, scale, trackWidth, cardWidth, step, points, dots, storyCards, moods, typed, lineLength, samples;
  let activeMoment = -2, lastClock = "", lastDay = null;

  for (let index = 0; index < 46; index++) {
    const star = document.createElement("i");
    star.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;opacity:${(.35 + Math.random() * .65).toFixed(2)}`;
    if (index % 5 === 0) {
      star.className = "t";
      star.style.animationDelay = `-${(Math.random() * 3).toFixed(1)}s`;
    }
    stars.appendChild(star);
  }

  function schedule(callback, delay) {
    const timer = setTimeout(() => {
      timeouts.delete(timer);
      if (alive) callback();
    }, delay);
    timeouts.add(timer);
  }

  function build() {
    timeouts.forEach(clearTimeout);
    timeouts.clear();
    cards.replaceChildren();
    points = []; dots = []; storyCards = []; moods = [];
    width = stick.clientWidth;
    height = stick.clientHeight;
    scale = Math.min(1, (height - 200) / 560);
    cardWidth = width < 700 ? Math.round(width * .76) : 380;
    step = cardWidth + (width < 700 ? 60 : 130);
    const introWidth = Math.min(width < 700 ? width * .8 : 560, 620);
    const finishWidth = width < 700 ? Math.min(width * .8, 420) : 760;
    const paddingLeft = width < 700 ? 24 : 56;
    const firstX = paddingLeft + introWidth + 90;
    const pathPoints = [[0, 280], [paddingLeft + introWidth * .6, 280]];

    moments.forEach((moment, index) => {
      const up = index % 2 === 0;
      const x = firstX + index * step + cardWidth / 2;
      const y = up ? 360 : 200;
      points.push(x);
      pathPoints.push([x, y]);
      const card = document.createElement("div");
      card.className = "mc2";
      card.style.cssText = `width:${cardWidth}px;left:${x - cardWidth / 2}px;top:0`;
      card.innerHTML = `<div class="top2"><span class="tm">${moment[0]}</span><span class="md">Situasi</span></div><h3>${moment[2]}</h3><p class="pr">${moment[3]}</p><div class="an"><i>+</i><div><small>BantuSehat</small><div class="t"><span class="gh">${moment[4]}</span><span class="ty"></span></div></div></div>`;
      cards.appendChild(card);
      const cardHeight = card.offsetHeight;
      card.style.top = `${up ? y - 28 - cardHeight : y + 28}px`;
      storyCards.push(card);
      moods.push(card.querySelector(".md"));
      const dot = document.createElement("div");
      dot.className = "dot";
      dot.style.cssText = `left:${x}px;top:${y}px`;
      cards.appendChild(dot);
      dots.push(dot);
    });

    const finishX = firstX + moments.length * step + 20;
    trackWidth = finishX + finishWidth + 90 + paddingLeft;
    pathPoints.push([finishX, 280], [trackWidth, 280]);
    let path = `M${pathPoints[0][0]} ${pathPoints[0][1]}`;
    for (let index = 0; index < pathPoints.length - 1; index++) {
      const a = pathPoints[Math.max(0, index - 1)];
      const b = pathPoints[index];
      const c = pathPoints[index + 1];
      const end = pathPoints[Math.min(pathPoints.length - 1, index + 2)];
      path += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (end[0] - b[0]) / 6} ${c[1] - (end[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
    }
    [line, litLine, glow].forEach((element) => element.setAttribute("d", path));
    route.style.width = litRoute.style.width = `${trackWidth}px`;
    lineLength = litLine.getTotalLength();
    samples = [];
    for (let index = 0; index <= 300; index++) {
      const point = litLine.getPointAtLength(lineLength * index / 300);
      samples.push([point.x, point.y]);
    }

    const intro = document.createElement("div");
    intro.className = "in0";
    intro.style.cssText = `left:${paddingLeft}px;width:${introWidth}px`;
    intro.innerHTML = '<h2>Satu hari, beberapa cara menjaga kesehatan.</h2><p>Ini contoh alur penggunaan BantuSehat. Ikuti garis untuk melihat fitur yang tersedia pada tiap kebutuhan.</p><span class="hint"><b></b>Gulir ke bawah</span>';
    cards.appendChild(intro);
    const finish = document.createElement("div");
    finish.className = "fin";
    finish.style.cssText = `left:${finishX}px;width:${finishWidth}px`;
    finish.innerHTML = `<div><h2>Fitur kesehatan dalam satu aplikasi.</h2><p>Pilih fitur sesuai kebutuhan dan buka kembali catatan yang tersimpan.</p><a class="btn dark" href="/app">Buka aplikasi <span aria-hidden="true">&rarr;</span></a></div><img class="lt" alt="" src="${landingImages["peluk-hati"]}">`;
    cards.appendChild(finish);
    track.style.width = `${trackWidth}px`;
    pin.style.height = `${Math.round(trackWidth * scale - width + height)}px`;
    hillOne.style.width = `${Math.round(width + (trackWidth * scale - width) * .12)}px`;
    hillTwo.style.width = `${Math.round(width + (trackWidth * scale - width) * .28)}px`;
    typed = moments.map(() => false);
    activeMoment = -2;
    lastClock = "";
    update();
  }

  function typeMessage(index) {
    if (typed[index]) return;
    typed[index] = true;
    const text = moments[index][4];
    const element = storyCards[index].querySelector(".ty");
    const mood = moods[index];
    mood.textContent = "Fitur";
    mood.classList.add("ok");
    if (reducedMotion) {
      element.textContent = text;
      return;
    }
    element.classList.add("cr");
    let length = 0;
    function nextLetter() {
      length += 1;
      element.textContent = text.slice(0, length);
      if (length < text.length) schedule(nextLetter, 22);
      else element.classList.remove("cr");
    }
    nextLetter();
  }

  function timeAt(x) {
    const marks = [[0, 60], ...points.map((point, index) => [point, moments[index][1]]), [trackWidth, 1350]];
    for (let index = 0; index < marks.length - 1; index++) {
      if (x <= marks[index + 1][0]) {
        const progress = clamp((x - marks[index][0]) / (marks[index + 1][0] - marks[index][0]));
        const minutes = Math.round(lerp(marks[index][1], marks[index + 1][1], progress));
        return `${String(Math.floor(minutes / 60)).padStart(2, "0")}.${String(minutes % 60).padStart(2, "0")}`;
      }
    }
    return "22.30";
  }

  function update() {
    if (!alive || !pin.isConnected) return;
    const bounds = pin.getBoundingClientRect();
    const total = pin.offsetHeight - height;
    const progress = clamp(-bounds.top / total);
    const translation = progress * (trackWidth * scale - width);
    const headX = Math.min(trackWidth - 30, Math.max(0, (translation + width * .3) / scale));
    let sampleIndex = Math.min(samples.length - 1, Math.round(headX / trackWidth * (samples.length - 1)));
    while (sampleIndex < samples.length - 1 && samples[sampleIndex][0] < headX) sampleIndex++;
    while (sampleIndex > 0 && samples[sampleIndex - 1][0] >= headX) sampleIndex--;
    const currentPoint = samples[sampleIndex];
    track.style.transform = `translate3d(${-translation.toFixed(1)}px,0,0) scale(${scale})`;
    traveler.style.transform = `translate3d(${currentPoint[0].toFixed(1)}px,${currentPoint[1].toFixed(1)}px,0)`;
    litRoute.style.clipPath = `inset(0 ${Math.max(0, trackWidth - currentPoint[0]).toFixed(1)}px 0 0)`;
    let nearest = 0, distance = Infinity;
    points.forEach((point, index) => {
      const delta = Math.abs(point - headX);
      if (delta < distance) { distance = delta; nearest = index; }
    });
    const active = distance < step * .5 ? nearest : -1;
    if (active !== activeMoment) {
      activeMoment = active;
      storyCards.forEach((card, index) => {
        card.classList.toggle("on", index === active);
        dots[index].classList.toggle("on", index === active);
      });
      if (active >= 0) {
        typeMessage(active);
        traveler.src = landingImages[moments[active][5]];
      }
    }
    const time = timeAt(headX);
    if (time !== lastClock) { clock.textContent = time; lastClock = time; }
    bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    backgrounds[0].style.opacity = clamp(progress / .33);
    backgrounds[1].style.opacity = clamp((progress - .33) / .33);
    backgrounds[2].style.opacity = clamp((progress - .6) / .3);
    backgrounds[3].style.opacity = clamp((progress - .82) / .18);
    root.style.backgroundColor = `rgba(10,34,54,${clamp((progress - .08) / .3).toFixed(3)})`;
    const day = progress > .6;
    if (day !== lastDay) { lastDay = day; stick.classList.toggle("dy", day); }
    stars.style.opacity = clamp(1 - progress * 2.4);
    const sunlight = clamp((progress - .18) / .38);
    sun.style.opacity = sunlight;
    moon.style.opacity = 1 - sunlight;
    celestial.style.transform = `translate3d(0,${lerp(height * .5, height * .04, progress).toFixed(1)}px,0)`;
    hillOne.style.transform = `translate3d(${(-progress * (trackWidth * scale - width) * .12).toFixed(1)}px,0,0)`;
    hillTwo.style.transform = `translate3d(${(-progress * (trackWidth * scale - width) * .28).toFixed(1)}px,0,0)`;
  }

  function requestUpdate() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; update(); });
  }
  build();
  window.addEventListener("scroll", requestUpdate, { passive: true, signal: controller.signal });
  let lastWidth = innerWidth, lastHeight = innerHeight;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (innerWidth !== lastWidth || Math.abs(innerHeight - lastHeight) > 150) {
        lastWidth = innerWidth; lastHeight = innerHeight; build();
      }
    }, 200);
  }, { signal: controller.signal });
  window.addEventListener("load", update, { signal: controller.signal });
  return () => {
    alive = false;
    controller.abort();
    cancelAnimationFrame(frame);
    clearTimeout(resizeTimer);
    timeouts.forEach(clearTimeout);
    stars.replaceChildren();
    cards.replaceChildren();
  };
}
