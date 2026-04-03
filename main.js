import { fetchMap, process, getOffsetAndSize, getKey } from './map.js';
import { createCanvas, drawExtension, drawGrid, drawMap } from './render.js';
import { S, B, BG_COLOR } from './constants.js';
import { HUD } from './hud.js';

const params = new URLSearchParams(window.location.search);
const admin = params.get('client') !== '1';

if (!admin) {
    document.title = 'Mipui Redux Client';
}

let Z = 0.5;      // viewport zoom
const O = [0, 0]; // viewport offset
const offMult = 20;
const zoomMult = 1.33;
const openedWindows = [];
let showText = false;

let map = {
    "ver": "1.0",
    "props": {
        "t": 0,
        "b": 0,
        "l": 0,
        "r": 0,
        "n": "map"
    },
    "content": {
        "0,0": {}
    }
}
let layers = {};

// Standard Mipui Z-order: Floors, Shapes, Elevation, Walls, Separators, Images, Text, GM, Mask
const RENDER_ORDER = [0, 5, 6, 1, 3, 2, 4, 7, 8];

async function go() {
    //map = await fetchMap('maps/layers_test.mipui');

    layers = process(map);

    let W = window.innerWidth;
    let H = window.innerHeight;

    const canvasEl = createCanvas(W, H);
    const ctx = canvasEl.getContext('2d');

    let renderPending = false;
    function requestRender() {
        if (renderPending) return;
        renderPending = true;
        requestAnimationFrame(() => {
            render();
            renderPending = false;
        });
    }

    const hud = admin ? new HUD(map, () => {
        layers = process(map);
        requestRender();
    }) : null;

    function render() {
        const [offset, size] = getOffsetAndSize(map);

        // Calculate visible range in map coordinates
        const minMX = (0 - W / 2) / Z - O[0] + (size[0] * S) / 2;
        const maxMX = (W - W / 2) / Z - O[0] + (size[0] * S) / 2;
        const minMY = (0 - H / 2) / Z - O[1] + (size[1] * S) / 2;
        const maxMY = (H - H / 2) / Z - O[1] + (size[1] * S) / 2;
        
        const minIX = Math.floor(minMX / S) + offset[0];
        const maxIX = Math.floor(maxMX / S) + offset[0];
        const minIY = Math.floor(minMY / S) + offset[1];
        const maxIY = Math.floor(maxMY / S) + offset[1];
        
        const visibleRange = {
            minX: minIX - 1,
            maxX: maxIX + 1,
            minY: minIY - 1,
            maxY: maxIY + 1
        };

        // Clear with black to create the "outside map" effect
        ctx.fillStyle = BG_COLOR;
        ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);

        ctx.save();

        // 1. origin to screen center
        ctx.translate(W / 2, H / 2);

        // 2. scale from screen center
        ctx.scale(Z, Z);        

        // 3. apply user-defined pan offset
        ctx.translate(O[0], O[1]);

        // 4. center the map's bounding box
        // (size * S) is the total pixel dimension of the map
        ctx.translate(-(size[0] * S) / 2, -(size[1] * S) / 2);

        //drawExtension(ctx, size);
        for (let l of RENDER_ORDER) {
            // Text layer (4) is always shown for admin, but can be hidden for clients
            if (l === 4 && !admin && !showText) continue;
            drawMap(ctx, offset, layers, l, admin, visibleRange);
        }
        //drawGrid(ctx, size);

        ctx.restore();

        if (admin) {
            openedWindows.forEach(win => {
                if (!win.closed) {
                    win.postMessage({ Z, O, mapContent: map.content, showText }, '*');
                }
            });
        }
    }

    if (!admin) {
        window.addEventListener('message', (ev) => {
            if (ev.data.Z !== undefined && ev.data.O !== undefined) {
                Z = ev.data.Z;
                O[0] = ev.data.O[0];
                O[1] = ev.data.O[1];
                if (ev.data.mapContent) {
                    map.content = ev.data.mapContent;
                    layers = process(map);
                }
                if (ev.data.showText !== undefined) {
                    showText = ev.data.showText;
                }
                requestRender();
            }
        });
    }

    requestRender();

    window.addEventListener('resize', () => {
        W = window.innerWidth;
        H = window.innerHeight;
        canvasEl.width = W;
        canvasEl.height = H;
        requestRender();
    });

    // dx and dy aren't coords, but deltas!
    function screenToMap(sx, sy) {
        const [offset, size] = getOffsetAndSize(map);

        // reverse transformation sequence
        const mx = (sx - W / 2) / Z - O[0] + (size[0] * S) / 2;
        const my = (sy - H / 2) / Z - O[1] + (size[1] * S) / 2;

        const ix = Math.floor(mx / S);
        const iy = Math.floor(my / S);

        // calculate remainder within the cell
        const rx = mx - ix * S;
        const ry = my - iy * S;

        const x = ix + offset[0];
        const y = iy + offset[1];

        // dx=1 if we are in the vertical divider gap, dy=1 if in the horizontal
        const dx = rx < (S - B) ? 0 : 1;
        const dy = ry < (S - B) ? 0 : 1;

        return { x, y, dx, dy };
    }

    canvasEl.addEventListener('mousedown', (ev) => {
        const { x, y, dx, dy } = screenToMap(ev.clientX, ev.clientY);
        
        const key = getKey({ x, y, dx, dy });

        if (admin) {
            hud.toggleCell(key, { x, y, dx, dy });
        } else {
            const data = map.content[key];
            console.log(`Clicked: ${key}`, data);
        }
    });

    let lastTouchX = 0;
    let lastTouchY = 0;
    let initialPinchDist = 0;
    let initialZoom = 1;

    canvasEl.addEventListener('touchstart', (ev) => {
        ev.preventDefault();
        if (ev.touches.length === 1) {
            lastTouchX = ev.touches[0].clientX;
            lastTouchY = ev.touches[0].clientY;
        } else if (ev.touches.length === 2) {
            initialPinchDist = Math.hypot(
                ev.touches[0].clientX - ev.touches[1].clientX,
                ev.touches[0].clientY - ev.touches[1].clientY
            );
            initialZoom = Z;
        }
    }, { passive: false });

    canvasEl.addEventListener('touchmove', (ev) => {
        ev.preventDefault();
        if (ev.touches.length === 1) {
            const dx = ev.touches[0].clientX - lastTouchX;
            const dy = ev.touches[0].clientY - lastTouchY;
            O[0] += dx / Z;
            O[1] += dy / Z;
            lastTouchX = ev.touches[0].clientX;
            lastTouchY = ev.touches[0].clientY;
            requestRender();
        } else if (ev.touches.length === 2) {
            const currentDist = Math.hypot(
                ev.touches[0].clientX - ev.touches[1].clientX,
                ev.touches[0].clientY - ev.touches[1].clientY
            );
            Z = initialZoom * (currentDist / initialPinchDist);
            requestRender();
        }
    }, { passive: false });

    canvasEl.addEventListener('touchend', (ev) => {
        ev.preventDefault();
        // reset state for remaining fingers if one lifted
        if (ev.touches.length === 1) {
            lastTouchX = ev.touches[0].clientX;
            lastTouchY = ev.touches[0].clientY;
        }
    }, { passive: false });

    canvasEl.addEventListener('wheel', (ev) => {
        ev.preventDefault(); // stop the "back" swipe
        if (ev.ctrlKey) {
            // trackpad pinch-to-zoom
            const zoomSpeed = 0.01;
            Z -= ev.deltaY * zoomSpeed * Z;
            Z = Math.max(0.01, Math.min(10, Z)); // Clamp it
        } else {
            // trackpad panning (two-finger swipe)
            O[0] -= ev.deltaX / Z;
            O[1] -= ev.deltaY / Z;
        }
        requestRender();
    }, { passive: false });

    document.body.addEventListener('keydown', (ev) => {
        const k = ev.key;
        if      (k === 'ArrowLeft')  O[0] += offMult / Z;
        else if (k === 'ArrowRight') O[0] -= offMult / Z;
        else if (k === 'ArrowUp')    O[1] += offMult / Z;
        else if (k === 'ArrowDown')  O[1] -= offMult / Z;
        else if (k === 'z') Z *= zoomMult;
        else if (k === 'x') Z *= 1/zoomMult;
        else if (k === 't') {
            showText = !showText;
            requestRender();
        }
        else if (k === 'w' && admin) {
            const url = new URL(window.location.href);
            url.searchParams.set('client', '1');
            const win = window.open(url.href, '_blank');
            if (win) openedWindows.push(win);
        }
        else if (k === 's') {
            const pad = (n) => String(n).padStart(2, '0');
            const now = new Date();
            const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
            const mapName = (map.props.n || 'map').replace(/\s+/g, '_');
            const filename = `${mapName}_${ts}.mipui`;
            layers = process(map); // to update size, ie, tblr props
            const blob = new Blob([JSON.stringify(map)], {type: 'application/json'});
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
        }
        else if (k === 'l') {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.mipui,.json';
            input.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (re) => {
                    map = JSON.parse(re.target.result);
                    layers = process(map);
                    if (hud) hud.updateMap(map);
                    requestRender();
                };
                reader.readAsText(file);
            };
            input.click();
        }
        else if (hud && k === '0') hud.selectLayer(0);
        else if (hud && k === '1') hud.selectLayer(1);
        else if (hud && k === '2') hud.selectLayer(2);
        else if (hud && k === '3') hud.selectLayer(3);
        else if (hud && k === '4') hud.selectLayer(4);
        else if (hud && k === '5') hud.selectLayer(5);
        else if (hud && k === '6') hud.selectLayer(6);
        else if (hud && k === '7') hud.selectLayer(7);
        else if (hud && k === '8') hud.selectLayer(8);
        else return;
        ev.preventDefault();
        ev.stopPropagation();
        requestRender();
    });
}

go();
