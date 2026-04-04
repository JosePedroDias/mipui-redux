import { S, B, F, MATERIALS, COLOR_VARIANTS } from './constants.js';
import { iterate, unserializeCoords } from './map.js';

let _tintCanvas = null;
function getTintCanvas(w, h) {
    if (!_tintCanvas) {
        _tintCanvas = document.createElement('canvas');
    }
    _tintCanvas.width = w;
    _tintCanvas.height = h;
    return _tintCanvas;
}

const images = {};
function getImage(path) {
    if (!images[path]) {
        images[path] = new Image();
        images[path].src = path;
    }
    return images[path];
}

// https://simon.html5.org/dump/html5-canvas-cheat-sheet.html

export function createCanvas(w, h) {
    const canvasEl = document.createElement('canvas');
    canvasEl.setAttribute('width', w);
    canvasEl.setAttribute('height', h);
    canvasEl.style.imageRendering = 'pixelated';
    document.body.appendChild(canvasEl);
    return canvasEl;
}

export function drawGrid(ctx, size) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = 'purple';
    for (let iy = 0; iy <= size[1]; ++iy) {
        const y = iy * S;
        for (let ix = 0; ix <= size[0]; ++ix) {
            const x = ix * S;
            //ctx.strokeRect(x, y, S-B, S-B); // cell
            ctx.strokeRect(x+S-B, y, B, S-B); // vertical boundary
            ctx.strokeRect(x, y+S-B, S-B, B); // horizontal boundary
            //ctx.strokeRect(x+S-B, y+S-B, B, B); // corner
        }
    }
    ctx.globalAlpha = 1;
}

export function drawExtension(ctx, size) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'white';
    const xi = 0;
    const xy = 0;
    const xf = S * (size[0] + 1);
    const yf = S * (size[1] + 1);
    ctx.fillRect(xi, xy, xf, yf);
}

export function drawMap(ctx, offset, layers, l, admin, range) {
    const mat = MATERIALS[l];
    if (!mat) return;
    
    const layerAlpha = admin ? (mat.xalpha !== undefined ? mat.xalpha : mat.alpha) : mat.alpha;
    if (layerAlpha === 0) return;

    const layerFill = admin ? (mat.xfill !== undefined ? mat.xfill : mat.fill) : mat.fill;

    ctx.save();
    ctx.globalAlpha = layerAlpha;
    ctx.fillStyle = layerFill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    function cb([ix, iy], delta, vv) {
        let xx = 0;
        let yy = 0;
        if (delta) {
            xx = delta[0];
            yy = delta[1];
        }

        if (vv === undefined || !('k' in vv) || 's' in vv) return;

        const mix = ix - offset[0];
        const miy = iy - offset[1];

        const x = S * mix + xx * (S-B);
        const y = S * miy + yy * (S-B);
        let dx = xx === 0 ? S - B : B;
        let dy = yy === 0 ? S - B : B;

        if ('e' in vv) {
            const [ex, ey] = unserializeCoords(vv.e);
            dx = (ex - (mix + offset[0]) + 1) * S - B;
            dy = (ey - (miy + offset[1]) + 1) * S - B;
        }

        if (l === 8 && !admin) {
            dx += F;
            dy += F;
        }

        // Handle Rotation
        let angle = 0;
        if (vv.r) {
            if (vv.r === 'r90') angle = Math.PI / 2;
            else if (vv.r === 'r180') angle = Math.PI;
            else if (vv.r === 'r270') angle = (Math.PI * 3) / 2;
        }

        ctx.save();
        ctx.translate(x + dx / 2, y + dy / 2);
        if (angle !== 0) ctx.rotate(angle);

        // Apply per-cell color variant for floors (0) and shapes (5)
        if ((l === 0 || l === 5) && vv.v !== undefined && COLOR_VARIANTS[vv.v]) {
            ctx.fillStyle = COLOR_VARIANTS[vv.v];
        }

        if (vv.i) {
            const img = getImage(vv.i);
            if (img.complete) {
                if (vv.v > 0 && COLOR_VARIANTS[vv.v]) {
                    // Draw image + tint on an offscreen canvas to avoid bleeding onto other pixels
                    const offscreen = getTintCanvas(dx, dy);
                    const octx = offscreen.getContext('2d');
                    octx.clearRect(0, 0, dx, dy);
                    octx.drawImage(img, 0, 0, dx, dy);
                    octx.globalCompositeOperation = 'source-atop';
                    octx.globalAlpha = 0.6;
                    octx.fillStyle = COLOR_VARIANTS[vv.v];
                    octx.fillRect(0, 0, dx, dy);
                    octx.globalCompositeOperation = 'source-over';
                    octx.globalAlpha = 1;
                    ctx.drawImage(offscreen, -dx / 2, -dy / 2);
                } else {
                    ctx.drawImage(img, -dx / 2, -dy / 2, dx, dy);
                }
            }
        } else if ('t' in vv) {
            ctx.font = `${S/2}px sans-serif`;
            const w = ctx.measureText(vv.t).width;
            let sz = S/2;
            if (w > dx) sz = S/2 * dx/w;
            ctx.font = `${sz}px sans-serif`;
            ctx.fillText(vv.t, 0, 0);
        } else if (l === 5 && vv.k === 1) {
            // Circle shape
            ctx.beginPath();
            ctx.arc(0, 0, Math.min(dx, dy) / 2, 0, Math.PI * 2);
            ctx.fill();
        } else if (l === 5 && vv.k === 2) {
            // Diamond shape
            ctx.beginPath();
            ctx.moveTo(0, -dy / 2);
            ctx.lineTo(dx / 2, 0);
            ctx.lineTo(0, dy / 2);
            ctx.lineTo(-dx / 2, 0);
            ctx.closePath();
            ctx.fill();
        } else if (l === 6 && (vv.k === 0 || vv.k === 1)) {
            // Horizontal stairs (k=0) or ascending stairs (k=1)
            const steps = 6;
            const gap = dx / steps;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 2;
            for (let s = 0; s < steps; s++) {
                const sx = -dx / 2 + gap * (s + 0.5);
                const halfH = dy / 2;
                // For ascending, shrink line height from 100% to ~33%
                const t = vv.k === 1 ? 1 - (s / (steps - 1)) * 0.5 : 1;
                ctx.beginPath();
                ctx.moveTo(sx, -halfH * t);
                ctx.lineTo(sx, halfH * t);
                ctx.stroke();
            }
        } else if (l === 6 && vv.k === 2) {
            // Spiral stairs: 270-degree arc with radiating lines
            const r = Math.min(dx, dy) / 2 - 2;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 2;
            // Arc from 90° to 360° (bottom, left, top, right)
            ctx.beginPath();
            ctx.arc(0, 0, r, Math.PI / 2, 0, true);
            ctx.stroke();
            // Radiating stair lines
            const startAngle = Math.PI / 2;
            const sweepAngle = -(Math.PI * 3) / 2;
            const lines = 7;
            for (let s = 0; s < lines; s++) {
                const a = startAngle + sweepAngle * (s / (lines - 1));
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                ctx.stroke();
            }
        } else {
            ctx.fillRect(-dx / 2, -dy / 2, dx, dy);
        }
        ctx.restore();
    }
    
    iterate(layers, l, cb, range);
    ctx.restore();
}
