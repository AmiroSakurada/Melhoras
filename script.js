/* =========================================================
   NÓS DOIS — joguinho com os sprites de vocês
   Vanilla JS. Usa o sprites.png (ela parada, ele parado, e o
   abraço/beijo) + o cenário novo (guirlanda, luminária e o
   cantinho de grama com banco), tudo ambientado à noite.
   ========================================================= */

(() => {
    "use strict";

    /* ---------------- referências de DOM ---------------- */
    const canvas = document.getElementById("game");
    const ctx = canvas.getContext("2d");
    const startScreen = document.getElementById("startScreen");
    const startBtn = document.getElementById("startBtn");
    const hud = document.getElementById("hud");
    const gameWrap = document.getElementById("gameWrap");
    const endScreen = document.getElementById("endScreen");
    const muteBtn = document.getElementById("muteBtn");
    const leftBtn = document.getElementById("leftBtn");
    const rightBtn = document.getElementById("rightBtn");
    const photoBtn = document.getElementById("photoBtn");
    const replayBtn = document.getElementById("replayBtn");
    const instruction = document.getElementById("instruction");

    ctx.imageSmoothingEnabled = false;

    const W = canvas.width;   // 320
    const H = canvas.height;  // 180
    const groundY = 150;

    /* ---------------- sprite sheet real (personagens) ---------------- */
    // recortes encontrados dentro de sprites.png
    const sheet = new Image();
    sheet.src = "sprites.png";

    const SRC = {
        girl: { sx: 4, sy: 61, sw: 71, sh: 125 },
        guy: { sx: 78, sy: 61, sw: 75, sh: 125 },
        couple: { sx: 156, sy: 61, sw: 96, sh: 125 },
    };

    // altura alvo na cena (mantém a proporção original de cada recorte)
    const TARGET_H = 100;
    function sizeOf(rect) {
        const scale = TARGET_H / rect.sh;
        return { w: rect.sw * scale, h: rect.sh * scale };
    }
    const girlSize = sizeOf(SRC.girl);
    const guySize = sizeOf(SRC.guy);
    const coupleSize = sizeOf(SRC.couple);

    function drawSprite(rect, size, x, y, mirror = false) {
        ctx.save();
        ctx.translate(x, y);
        if (mirror) {
            ctx.translate(size.w, 0);
            ctx.scale(-1, 1);
        }
        ctx.drawImage(sheet, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, size.w, size.h);
        ctx.restore();
    }

    /* ---------------- cenário novo (a imagem que vc mandou) ---------------- */
    // três recortes tirados da arte: a guirlanda de luzinhas, a luminária
    // e o cantinho de grama com flores + banco. Todos com fundo transparente,
    // já pensados pra noite (por isso ficam ótimos por cima do céu escuro).
    let assetsLoaded = 0;
    const TOTAL_SCENE_ASSETS = 4;
    function markLoaded() { assetsLoaded++; }

    const garland = new Image();
    garland.onload = markLoaded;
    garland.src = "garland.png"; // guirlanda de luzinhas (162x73 originais)

    const lamp = new Image();
    lamp.onload = markLoaded;
    lamp.src = "lamp.png"; // luminária/lampião (51x48 originais)

    const grassTile = new Image();
    grassTile.onload = markLoaded;
    grassTile.src = "grass-flowers.png"; // grama + flores, pensada pra repetir (168x91 originais)

    const bench = new Image();
    bench.onload = markLoaded;
    bench.src = "bench.png"; // só o banquinho (72x91 originais)

    // tamanhos de exibição na cena (escalados pra caber bonitinho no canvas 320x180)
    const garlandDisp = { w: 130, h: Math.round(130 * (73 / 162)) };
    const lampDisp = { w: 40, h: Math.round(40 * (48 / 51)) };
    const grassDisp = { w: 111, h: 60 };
    const benchDisp = { w: 48, h: 60 };

    const lampX = W - lampDisp.w - 14;
    const lampY = 8;
    const benchX = W - benchDisp.w - 14; // do lado dela
    const benchY = H - benchDisp.h;

    /* ---------------- cenário de fundo (céu, colinas, chão) ---------------- */
    const stars = Array.from({ length: 45 }, () => {
        const depth = Math.random();
        return {
            x: Math.random() * W,
            y: Math.random() * (groundY - 55),
            twinkle: Math.random() * Math.PI * 2,
            size: depth > 0.75 ? 1.5 : 1,
            speed: 500 + depth * 700,
        };
    });

    // vaga-lumes flutuando perto da grama
    const fireflies = Array.from({ length: 9 }, () => ({
        baseX: Math.random() * W,
        baseY: groundY - 10 - Math.random() * 30,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.4,
        range: 10 + Math.random() * 14,
    }));

    // nuvens finas à deriva (bem devagar, na frente das estrelas)
    const clouds = Array.from({ length: 4 }, (_, i) => ({
        y: 18 + i * 16 + Math.random() * 10,
        speed: 4 + Math.random() * 5,
        w: 30 + Math.random() * 26,
        startOffset: Math.random() * W,
        opacity: 0.08 + Math.random() * 0.08,
    }));

    let nextShootingStar = 4 + Math.random() * 6;
    let shootingStar = null;

    let staticLayer = null;
    function buildStaticLayer() {
        const off = document.createElement("canvas");
        off.width = W;
        off.height = H;
        const o = off.getContext("2d");
        o.imageSmoothingEnabled = false;

        // céu — mais profundo/escuro pra ressaltar as luzinhas da guirlanda
        const sky = o.createLinearGradient(0, 0, 0, groundY);
        sky.addColorStop(0, "#0a0b22");
        sky.addColorStop(0.55, "#181840");
        sky.addColorStop(0.85, "#33254e");
        sky.addColorStop(1, "#42305a");
        o.fillStyle = sky;
        o.fillRect(0, 0, W, groundY);

        // colinas distantes (parallax, tons de roxo escuro)
        drawHillRange(o, groundY - 30, "#1c1938", 0.55, 10);
        drawHillRange(o, groundY - 16, "#251d45", 0.7, 14);

        // chão
        const groundGrad = o.createLinearGradient(0, groundY, 0, H);
        groundGrad.addColorStop(0, "#20351a");
        groundGrad.addColorStop(0.4, "#172813");
        groundGrad.addColorStop(1, "#0a120c");
        o.fillStyle = groundGrad;
        o.fillRect(0, groundY, W, H - groundY);

        return off;
    }

    function drawHillRange(o, baseY, color, amplitude, segments) {
        o.fillStyle = color;
        o.beginPath();
        o.moveTo(0, groundY);
        for (let i = 0; i <= segments; i++) {
            const x = (i / segments) * W;
            const y = baseY - Math.sin(i * 1.7 + amplitude * 10) * 10 * amplitude - 6;
            o.lineTo(x, y);
        }
        o.lineTo(W, groundY);
        o.closePath();
        o.fill();
    }

    function drawBush(o, x, y, withFlowers, t = 0, phase = 0) {
        const sway = t ? Math.sin(t / 900 + phase) * 0.04 : 0;
        o.save();
        o.translate(x, y);
        o.rotate(sway);
        o.translate(-x, -y);
        o.fillStyle = "#1b3319";
        o.beginPath();
        o.ellipse(x, y, 17, 9, 0, 0, Math.PI * 2);
        o.fill();
        o.fillStyle = "#294d26";
        o.beginPath();
        o.ellipse(x - 6, y - 2, 10, 6.5, 0, 0, Math.PI * 2);
        o.fill();
        o.fillStyle = "#345f2f";
        o.beginPath();
        o.ellipse(x + 5, y - 1, 8, 5.5, 0, 0, Math.PI * 2);
        o.fill();
        if (withFlowers) {
            const petals = ["#ff8fab", "#ffce6b", "#f5efe4"];
            for (let i = 0; i < 5; i++) {
                o.fillStyle = petals[i % petals.length];
                o.fillRect(x - 10 + i * 5, y - 4 - (i % 2) * 2, 2, 2);
            }
        }
        o.restore();
    }

    function drawBackground(t) {
        if (!staticLayer) staticLayer = buildStaticLayer();
        ctx.drawImage(staticLayer, 0, 0);

        stars.forEach((s) => {
            const a = 0.35 + 0.45 * Math.abs(Math.sin(t / s.speed + s.twinkle));
            ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
            ctx.fillRect(s.x, s.y, s.size, s.size);
        });

        // nuvens finas à deriva
        clouds.forEach((c) => {
            const x = ((t / 1000 * c.speed + c.startOffset) % (W + c.w * 2)) - c.w;
            ctx.fillStyle = `rgba(150, 160, 210, ${c.opacity})`;
            ctx.beginPath();
            ctx.ellipse(x, c.y, c.w, c.w * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // estrela cadente ocasional
        if (!shootingStar && t / 1000 > nextShootingStar) {
            shootingStar = { x: 20 + Math.random() * (W * 0.5), y: 10 + Math.random() * 30, t: 0 };
        }
        if (shootingStar) {
            shootingStar.t += 1 / 60;
            const prog = shootingStar.t / 0.5;
            if (prog >= 1) {
                shootingStar = null;
                nextShootingStar = t / 1000 + 6 + Math.random() * 10;
            } else {
                const sx = shootingStar.x + prog * 46;
                const sy = shootingStar.y + prog * 26;
                const grad = ctx.createLinearGradient(sx - 16, sy - 9, sx, sy);
                grad.addColorStop(0, "rgba(255,255,255,0)");
                grad.addColorStop(1, `rgba(255,255,255,${0.9 * (1 - prog)})`);
                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(sx - 16, sy - 9);
                ctx.lineTo(sx, sy);
                ctx.stroke();
            }
        }

        // ---- guirlanda de luzinhas (do cenário novo), repetida pela largura ----
        if (garland.complete && garland.naturalWidth) {
            const y = 4;
            let x = -20;
            let i = 0;
            while (x < W) {
                // brilho quentinho pulsando por trás de cada trecho da guirlanda
                const glowA = 0.18 + 0.12 * Math.abs(Math.sin(t / 500 + i));
                const cx = x + garlandDisp.w / 2;
                const cy = y + garlandDisp.h * 0.55;
                const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, garlandDisp.w * 0.55);
                glow.addColorStop(0, `rgba(255,190,110,${glowA})`);
                glow.addColorStop(1, "rgba(255,190,110,0)");
                ctx.fillStyle = glow;
                ctx.fillRect(x - 10, y - 10, garlandDisp.w + 20, garlandDisp.h + 24);

                ctx.drawImage(garland, x, y, garlandDisp.w, garlandDisp.h);
                x += garlandDisp.w - 8; // leve sobreposição pra parecer um fio contínuo
                i++;
            }
        }

        // ---- luminária/lampião, uma vez, cantinho superior direito ----
        if (lamp.complete && lamp.naturalWidth) {
            const glow = ctx.createRadialGradient(
                lampX + lampDisp.w / 2, lampY + lampDisp.h * 0.35, 2,
                lampX + lampDisp.w / 2, lampY + lampDisp.h * 0.35, 30
            );
            const pulse = 0.5 + 0.5 * Math.sin(t / 650);
            glow.addColorStop(0, `rgba(255,244,214,${0.28 + pulse * 0.12})`);
            glow.addColorStop(1, "rgba(255,244,214,0)");
            ctx.fillStyle = glow;
            ctx.fillRect(lampX - 24, lampY - 24, lampDisp.w + 48, lampDisp.h + 48);

            ctx.drawImage(lamp, lampX, lampY, lampDisp.w, lampDisp.h);
        }

        // ---- grama com flores (do cenário novo), repetida IGUAL dos dois lados ----
        if (grassTile.complete && grassTile.naturalWidth) {
            const gy = H - grassDisp.h;
            let gx = -12;
            while (gx < W) {
                ctx.drawImage(grassTile, gx, gy, grassDisp.w, grassDisp.h);
                gx += grassDisp.w - 6; // leve sobreposição, sem "costura" visível
            }
        }

        // ---- banquinho (do cenário novo), só do lado dela ----
        if (bench.complete && bench.naturalWidth) {
            ctx.drawImage(bench, benchX, benchY, benchDisp.w, benchDisp.h);
        }

        // vaga-lumes
        fireflies.forEach((f) => {
            const x = f.baseX + Math.sin(t / 1000 * f.speed + f.phase) * f.range;
            const y = f.baseY + Math.cos(t / 1300 * f.speed + f.phase) * (f.range * 0.4);
            const a = 0.4 + 0.5 * Math.abs(Math.sin(t / 600 + f.phase));
            const fGlow = ctx.createRadialGradient(x, y, 0, x, y, 4);
            fGlow.addColorStop(0, `rgba(214,255,120,${a})`);
            fGlow.addColorStop(1, "rgba(214,255,120,0)");
            ctx.fillStyle = fGlow;
            ctx.fillRect(x - 4, y - 4, 8, 8);
        });
    }

    /* ---------------- corações (partículas) ---------------- */
    const HEART_PATTERN = [
        ".X.X.",
        "XXXXX",
        "XXXXX",
        ".XXX.",
        "..X..",
    ];
    let hearts = [];

    function spawnHearts(x, y, count = 10) {
        for (let i = 0; i < count; i++) {
            hearts.push({
                x: x + (Math.random() - 0.5) * 30,
                y: y + (Math.random() - 0.5) * 10,
                vy: -18 - Math.random() * 14,
                vx: (Math.random() - 0.5) * 10,
                life: 1,
                size: 1.4 + Math.random() * 1.4,
                color: Math.random() > 0.5 ? "#ff8fab" : "#ff5c7a",
                delay: Math.random() * 0.5,
            });
        }
    }

    function updateHearts(dt) {
        hearts.forEach((p) => {
            if (p.delay > 0) { p.delay -= dt; return; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt * 0.5;
        });
        hearts = hearts.filter((p) => p.life > 0);
    }

    function drawHearts() {
        hearts.forEach((p) => {
            if (p.delay > 0) return;
            ctx.globalAlpha = Math.max(p.life, 0);
            HEART_PATTERN.forEach((row, r) => {
                for (let c = 0; c < row.length; c++) {
                    if (row[c] !== "X") continue;
                    ctx.fillStyle = p.color;
                    ctx.fillRect(
                        Math.round(p.x + c * p.size),
                        Math.round(p.y + r * p.size),
                        p.size,
                        p.size
                    );
                }
            });
            ctx.globalAlpha = 1;
        });
    }

    /* ---------------- estado do jogo ---------------- */
    const girlX = W - girlSize.w - 20;   // posição fixa dela
    let guyX = 20;                       // posição dele (controlável)
    const SPEED = 70;
    let moveDir = 0;
    let walkTime = 0;
    let gameState = "playing";           // playing | kissing | done
    let kissTimer = 0;
    let kissPop = 0;                     // 0 -> 1, animação de "chegar pertinho"
    let lastStepSound = 0;

    const KISS_DURATION = 2.6;

    function resetGame() {
        guyX = 20;
        gameState = "playing";
        kissTimer = 0;
        kissPop = 0;
        hearts = [];
        instruction.textContent = "chegue pertinho dela... 🥺";
        endScreen.classList.add("hidden");
    }

    /* ---------------- entrada (teclado + toque) ---------------- */
    const keys = {};
    window.addEventListener("keydown", (e) => {
        if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) e.preventDefault();
        keys[e.code] = true;
    });
    window.addEventListener("keyup", (e) => { keys[e.code] = false; });

    function bindHold(btn, dir) {
        const start = (e) => { e.preventDefault(); moveDir = dir; playClick(500); };
        const end = (e) => { e.preventDefault(); if (moveDir === dir) moveDir = 0; };
        btn.addEventListener("touchstart", start, { passive: false });
        btn.addEventListener("touchend", end, { passive: false });
        btn.addEventListener("touchcancel", end, { passive: false });
        btn.addEventListener("mousedown", start);
        btn.addEventListener("mouseup", end);
        btn.addEventListener("mouseleave", end);
    }
    bindHold(leftBtn, -1);
    bindHold(rightBtn, 1);

    function readInput() {
        let dir = moveDir;
        if (keys["ArrowLeft"] || keys["KeyA"]) dir = -1;
        if (keys["ArrowRight"] || keys["KeyD"]) dir = 1;
        return dir;
    }

    /* ---------------- áudio (só o essencial, sintetizado) ---------------- */
    let actx = null;
    let master = null;
    let muted = false;
    const MASTER_VOL = 1.0;

    function ensureAudio() {
        if (actx) return;
        actx = new (window.AudioContext || window.webkitAudioContext)();
        master = actx.createGain();
        master.gain.value = MASTER_VOL;
        master.connect(actx.destination);
    }

    function tone({ freq = 440, dur = 0.15, type = "sine", vol = 0.2, glideTo = null, delay = 0 }) {
        if (!actx || muted) return;
        const t0 = actx.currentTime + delay;
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(glideTo, 1), t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain).connect(master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
    }

    function playStep() {
        tone({ freq: 170 + Math.random() * 50, dur: 0.07, type: "square", vol: 0.22 });
        tone({ freq: 90, dur: 0.05, type: "sine", vol: 0.15 });
    }

    function playKissSound() {
        tone({ freq: 750, dur: 0.2, type: "triangle", vol: 0.5, glideTo: 140 });
        tone({ freq: 950, dur: 0.12, type: "sine", vol: 0.32, delay: 0.05, glideTo: 300 });
    }

    function playHeartChime() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
            tone({ freq: f, dur: 0.55, type: "sine", vol: 0.28, delay: i * 0.12 });
        });
    }

    function playClick(freq = 700) {
        if (!actx) return;
        tone({ freq, dur: 0.09, type: "square", vol: 0.28, glideTo: freq * 1.4 });
    }

    let ambientOn = false;
    let ambientInterval = null;
    function startAmbient() {
        if (ambientOn) return;
        ambientOn = true;
        const chordSets = [
            [261.63, 329.63, 392.0],   // C E G
            [293.66, 349.23, 440.0],   // D F A
        ];
        let i = 0;
        ambientInterval = setInterval(() => {
            if (muted) return;
            const chord = chordSets[i % chordSets.length];
            chord.forEach((f, j) => {
                tone({ freq: f / 2, dur: 3.4, type: "sine", vol: 0.09, delay: j * 0.05 });
            });
            i++;
        }, 3600);
    }

    muteBtn.addEventListener("click", () => {
        ensureAudio();
        muted = !muted;
        muteBtn.textContent = muted ? "🔇" : "🔊";
        if (master) master.gain.value = muted ? 0 : MASTER_VOL;
        if (!muted) playClick(880);
    });

    /* ---------------- fluxo de telas ---------------- */
    startBtn.addEventListener("click", () => {
        ensureAudio();
        playClick(700);
        startAmbient();
        startScreen.classList.add("hidden");
        hud.classList.remove("hidden");
        gameWrap.classList.remove("hidden");
        resetGame();
        requestAnimationFrame(loop);
    });

    replayBtn.addEventListener("click", () => {
        playClick(600);
        resetGame();
        gameWrap.classList.remove("hidden");
        hud.classList.remove("hidden");
    });

    photoBtn.addEventListener("click", () => {
        playClick(950);
        capturePhoto();
    });

    function capturePhoto() {
        const off = document.createElement("canvas");
        off.width = 360;
        off.height = 250;
        const octx = off.getContext("2d");
        octx.imageSmoothingEnabled = false;

        octx.fillStyle = "#fbf1e0";
        octx.fillRect(0, 0, off.width, off.height);
        octx.drawImage(canvas, 20, 18, 320, 180);

        octx.strokeStyle = "#12142b";
        octx.lineWidth = 4;
        octx.strokeRect(20, 18, 320, 180);

        octx.fillStyle = "#a24f26";
        octx.textAlign = "center";
        octx.font = "26px 'Caveat', cursive";
        octx.fillText("te amo, meu amor 💕", off.width / 2, 225);

        const finish = () => {
            const url = off.toDataURL("image/png");
            const a = document.createElement("a");
            a.href = url;
            a.download = "nos-dois-beijando.png";
            document.body.appendChild(a);
            a.click();
            a.remove();
        };

        if (document.fonts && document.fonts.ready) {
            document.fonts.load("26px 'Caveat'").then(finish).catch(finish);
        } else {
            finish();
        }
    }

    /* ---------------- loop principal ---------------- */
    let lastTime = performance.now();

    function loop(now) {
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        update(dt, now);
        render(now);
        requestAnimationFrame(loop);
    }

    function update(dt, now) {
        if (gameState === "playing") {
            const dir = readInput();
            if (dir !== 0) {
                guyX += dir * SPEED * dt;
                guyX = Math.max(6, Math.min(guyX, girlX - 8));
                walkTime += dt;
                if (now - lastStepSound > 220) {
                    playStep();
                    lastStepSound = now;
                }
            }

            const distance = girlX - (guyX + guySize.w);
            if (distance < 6) {
                gameState = "kissing";
                kissTimer = 0;
                kissPop = 0;
                playKissSound();
                playHeartChime();
                spawnHearts(girlX - 4, groundY - girlSize.h + 10, 14);
                instruction.textContent = "💋💕";
            }
        } else if (gameState === "kissing") {
            kissTimer += dt;
            kissPop = Math.min(1, kissPop + dt * 3.2); // pop de aproximação, ~0.3s
            if (Math.random() < 0.045) {
                spawnHearts(girlX - 4, groundY - girlSize.h + 6, 2);
            }
            if (kissTimer > KISS_DURATION) {
                gameState = "done";
                hud.classList.add("hidden");
                endScreen.classList.remove("hidden");
            }
        }

        updateHearts(dt);
    }

    // easing tipo "back out" pro pop do abraço
    function easeOutBack(t) {
        const c1 = 1.70158, c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }

    function render(now) {
        ctx.clearRect(0, 0, W, H);
        drawBackground(now);

        const kissing = gameState === "kissing" || gameState === "done";
        const moving = gameState === "playing" && readInput() !== 0;

        if (!kissing) {
            // ela parada, respirando suavemente
            const girlBob = Math.sin(now / 480) * 1.2;
            drawSprite(SRC.girl, girlSize, girlX, groundY - girlSize.h + girlBob, true);

            // ele andando: pula levinho, inclina pro lado que anda, e "amassa" no pulo
            const dir = readInput();
            const walkPhase = Math.abs(Math.sin(walkTime * 10));
            const bob = moving ? walkPhase * -3 : Math.sin(now / 500) * 1;
            const lean = moving ? dir * Math.sin(walkTime * 10) * 0.05 : 0;
            const squashY = moving ? 1 - walkPhase * 0.05 : 1;
            const squashX = moving ? 1 + walkPhase * 0.035 : 1;

            ctx.save();
            const cx = guyX + guySize.w / 2;
            const cy = groundY;
            ctx.translate(cx, cy);
            ctx.rotate(lean);
            ctx.scale(squashX, squashY);
            ctx.translate(-cx, -cy);
            drawSprite(SRC.guy, guySize, guyX, groundY - guySize.h + bob, true);
            ctx.restore();
        } else {
            // abraço/beijo: crossfade suave dos sprites individuais pro sprite do abraço
            const pop = easeOutBack(kissPop);
            const pulse = 1 + Math.sin(now / 260) * 0.015;
            const scale = pop * pulse;
            const sway = Math.sin(now / 700) * 0.02;

            if (kissPop < 1) {
                ctx.globalAlpha = 1 - kissPop;
                drawSprite(SRC.girl, girlSize, girlX, groundY - girlSize.h, true);
                drawSprite(SRC.guy, guySize, guyX, groundY - guySize.h, true);
                ctx.globalAlpha = 1;
            }

            const coupleX = girlX + girlSize.w / 2 - coupleSize.w / 2;
            const coupleY = groundY - coupleSize.h;
            const cx = coupleX + coupleSize.w / 2;
            const cy = groundY;

            ctx.save();
            ctx.globalAlpha = Math.min(1, kissPop * 1.4);
            ctx.translate(cx, cy);
            ctx.rotate(sway);
            ctx.scale(scale, scale);
            ctx.translate(-cx, -cy);
            drawSprite(SRC.couple, coupleSize, coupleX, coupleY, false);
            ctx.restore();
        }

        drawHearts();

        // vinheta suave (um pouco mais forte pra reforçar o clima noturno)
        const vig = ctx.createRadialGradient(W / 2, H / 2, H / 3, W / 2, H / 2, H);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,0,0,.42)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
    }

    /* desenha o primeiro frame parado atrás da tela inicial, assim que a imagem carregar */
    sheet.onload = () => {
        drawBackground(0);
        drawSprite(SRC.girl, girlSize, girlX, groundY - girlSize.h, true);
        drawSprite(SRC.guy, guySize, guyX, groundY - guySize.h, true);
    };
})();