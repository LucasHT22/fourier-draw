const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const fileInput = document.getElementById('fileInput');
const playbtn = document.getElementById('playbtn');
const circlesrange = document.getElementById('circlesrange');
const speedrange = document.getElementById('speedrange');
const W = canvas.width;
const H = canvas.height;

let fourier = [];
let path = [];
let time = 0;
let playing = true;
let speed = 5;

function pointssvg(svgText, targetCount) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw new Error('Invalid or malformed SVG.');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) throw new Error('No <svg> element found');

    const hidden = document.createElement('div');
    hidden.style.position = 'absolute';
    hidden.style.left = '-99999px';
    hidden.style.visibility = 'hidden';
    hidden.appendChild(document.importNode(svgEl, true));
    document.body.appendChild(hidden);

    const realsvg = hidden.querySelector('svg');
    if (!realsvg.getAttribute('width') && !realsvg.getAttribute('viewBox')) {
        realsvg.setAttribute('width', '600');
        realsvg.setAttribute('height', '600');
    }

    const shapes = Array.from(realsvg.querySelectorAll('path, circle, ellipse, line, polyline, polygon, rect')).filter(s => typeof s.getTotalLength === 'function');

    if(shapes.length === 0) {
        document.body.removeChild(hidden);
        throw new Error('No traceable shapes found (path, circle, rect, polygon...) in the svg');
    }

    let lengths = [];
    let totalLength = 0;
    shapes.forEach(s => {
        let len = 0;
        try { len = s.getTotalLength(); } catch(e){ len = 0; }
        lengths.push(len);
        totalLength += len;
    });

    if (totalLength <= 0) {
        document.body.removeChild(hidden);
        throw new Error('The shapes found have zero length');
    }

    const points = [];
    shapes.forEach((s, i) => {
        const len = lengths[i];
        if (len <= 0) return;
        const n = Math.max(Math.round(targetCount * (len / totalLength)));
        for (let j = 0; j < n; j++) {
            const pt = s.getPointAtLength((j / n) * len);
            points.push({ x: pt.x, y: pt.y });
        }
    });

    document.body.removeChild(hidden);
    return points;
}

function normalizepoints(points) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    points.forEach(p => {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
    });
    const w = Math.max(maxX - minX, 1);
    const h = Math.max(maxY - minY, 1);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const scale = 0.7 * Math.min(W, H) / Math.max(W, h);
    return points.map(p => ({
        x: (p.x - cx) * scale,
        y: (p.y - cy) * scale
    }));
}

function dtf(points) {
    const N = points.length;
    const X = [];
    for (let k = 0; k < N; k++) {
        let re = 0;
        let im = 0;
        for(let n = 0; n < N; n++) {
            const phi = (2 * Math.PI * k * n) / N;
            re += points[n].x * Math.cos(phi) + points[n].y * Math.sin(phi);
            im += - points[n].x * Math.sin(phi) + points[n].y * Math.cos(phi);
        }
        re /= N;
        im /= N;
        X.push({
            freq: k <= N / 2 ? k : k - N,
            amp: Math.sqrt(re * re + im * im),
            phase: Math.atan2(im, re)
        });
    }
    X.sort((a, b) => b.amp - a.amp);
    return X;
}

function frame() {
    if  (!fourier.length) {
        requestAnimationFrame(frame);
        return;
    }

    const ox = W / 2;
    const oy = H / 2;
    let x = ox;
    let y = oy;
    const n = parseInt(circlesrange.value, 10);

    for (let i = 0; i < n && i < fourier.length; i++) {
        const px = x;
        const py = y;
        const { freq, amp, phase } = fourier[i];
        x += amp * Math.cos(freq * time + phase);
        y += amp * Math.sin(freq * time + phase);

        ctx.beginPath();
        ctx.arc(px, py, amp, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(17,17,17,0.15)';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.strokeStyle = 'rgba(17,17,17,0.15)';
        ctx.stroke();
    }

    path.unshift({ x: x - ox, y: y - oy });
    if (path.length > fourier.length * 2) path.pop();

    ctx.beginPath();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    path.forEach((p, i) => {
        const dx = p.x + ox, dy = p.y + oy;
        if (i === 0) ctx.moveTo(dx, dy); else ctx.lineTo(dx, dy);
    });
    ctx.stroke();

    if (playing) {
        time += (2 * Math.PI / fourier.length) * (speed / 5);
        if (time > 2 * Math.PI) {
            time = 0;
            path = [];
        }
    }
    requestAnimationFrame(frame);
}

fileInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
        try {
            const points = normalizepoints(pointssvg(ev.target.result, 220));
            fourier = dtf(points);
            circlesrange.max = fourier.length;
            circlesrange.value = fourier.length;
            circlesrange.disabled = false;
            time = 0;
            path = [];
            playing = true;
            playbtn.textContent = 'Pause';
        } catch (err) {
            alert(err.message);
        }
    };
    reader.readAsText(file);
});

playbtn.addEventListener('click', () => {
    playing = !playing;
    playbtn.textContent = playing ? 'Pause' : 'Play';
});
speedrange.addEventListener('input', () => { speed = parseInt(speedrange.value, 10); });

requestAnimationFrame(frame);