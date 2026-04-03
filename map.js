export function unserializeCoords(s) {
    const arr = s.split(',');
    return [Number(arr[1]), Number(arr[0])];
}

function unserializeRange(s) {
    return s.split(':').map(unserializeCoords);
}

// this receives objects w/ deltas, not map keys
export function getKey({ x, y, dx, dy }) {
    if (dx === 0 && dy === 0) {
        return `${y},${x}`; // primary cell
    }
    return `${y},${x}:${y + dy},${x + dx}`; // divider or corner
}

export function unserializeDeltaRange(s) {
    if (s.includes(':')) {
        const [[x, y], [x1, y1]] = unserializeRange(s);
        return { x, y, dx: x1 - x, dy: y1 - y };
    }
    const [x, y] = unserializeCoords(s);
    return { x, y, dx: 0, dy: 0 };
}

export function getBoundaryKeys({ x, y }) {
    const keys = [];
    for (let dy = -1; dy <= 1; ++dy) {
        for (let dx = -1; dx <= 1; ++dx) {
            if (dx === 0 && dy === 0) {
                continue;
            }
            const o = { x, y, dx, dy };
            if (dx < 0) {
                o.x = x - 1;
                o.dx = 1;
            }
            if (dy < 0) {
                o.y = y - 1;
                o.dy = 1;
            }
            keys.push(getKey(o));
        }
    }
    return keys;
}

function arrayToObject(arr) {
    const o = {};
    for (let i = 0; i < arr.length; ++i) {
        if (arr[i] !== null) {
            o[i] = arr[i];
        }
    }
    return o;
}

function fromToToCoors(from, to) {
    const [xi, yi] = from;
    const [xf, yf] = to;
    const dx = xf - xi;
    const dy = yf - yi;
    return [dx, dy];
}

export async function fetchMap(path) {
    const res = await fetch(path);
    return await res.json();
}

function parseKey(k) {
    if (k.indexOf(':') !== -1) {
        return unserializeRange(k);
    } else {
        return [unserializeCoords(k), undefined];
    }
}

// Internal WeakMap to store bounding boxes without polluting the map data
const BBOXES = new WeakMap();

const acceptedKeys = new Set(['k', 'v', 't', 'i', 's', 'e', 'r']);

export function process(o) {
    const limits = [
        [1000, -1000],
        [1000, -1000],
    ];

    function updateLimits([x, y]) {
        if (x < limits[0][0]) limits[0][0] = x;
        if (x > limits[0][1]) limits[0][1] = x;
        if (y < limits[1][0]) limits[1][0] = y;
        if (y > limits[1][1]) limits[1][1] = y;
    }

    const keys = Object.keys(o.content);
    const layers = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [], 8: [] };

    function onValue(value) {
        if (typeof value !== 'object') {
            console.warn('unexpected value', value);
            throw new Error('unexpected value');
        }

        const keysToDelete = [];
        for (let [k, v] of Object.entries(value)) {
            if (!isFinite(k) || k % 1 !== 0 || k < 0 || k > 8) {
                keysToDelete.push(k);
                continue;
            }
            for (let k2 of Object.keys(v)) {
                if (!acceptedKeys.has(k2)) {
                    delete v[k2];
                    //console.warn(`deleting k2 ${k2}`);
                }
            }
        }
        for (let k of keysToDelete) {
            delete value[k];
            //console.warn(`deleting k ${k}`);
        }
    }


    for (let k of keys) {
        let v = o.content[k];
        if (Array.isArray(v)) {
            v = arrayToObject(v);
            o.content[k] = v;
        }

        onValue(v);

        let [from, to] = parseKey(k);
        updateLimits(from);
        if (to) updateLimits(to);

        let [x, y] = from;
        let [x1, y1] = to || from;
        let delta = to ? fromToToCoors(from, to) : undefined;
        
        let ex = x1;
        let ey = y1;
        for (let l in v) {
            if (v[l] && typeof v[l] === 'object' && v[l].e) {
                const [nex, ney] = unserializeCoords(v[l].e);
                if (nex > ex) ex = nex;
                if (ney > ey) ey = ney;
            }
        }
        
        const bbox = [x, y, ex, ey];
        BBOXES.set(v, bbox);

        for (let l in v) {
            if (!layers[l]) layers[l] = [];
            layers[l].push({ from, delta, bbox, v_l: v[l] });
        }
    }

    o.props.t = limits[1][0];
    o.props.b = limits[1][1];
    o.props.l = limits[0][0];
    o.props.r = limits[0][1];

    return layers;
}

export function getOffsetAndSize(map) {
    const offset = [
        map.props.l,
        map.props.t,
    ];
    const size = [
        map.props.r - map.props.l,
        map.props.b - map.props.t,
    ];
    return [offset, size];
}

export function iterate(layers, l, cb, range) {
    const list = layers[l];
    if (!list) return;
    
    for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        if (range) {
            const [x, y, ex, ey] = entry.bbox;
            if (ex < range.minX || x > range.maxX || ey < range.minY || y > range.maxY) {
                continue;
            }
        }
        cb(entry.from, entry.delta, entry.v_l);
    }
}
