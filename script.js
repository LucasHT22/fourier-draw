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