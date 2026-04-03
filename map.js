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

export function updateBBox(o, k) {
    const v = o.content[k];
    if (!v) return;
    let [from, to] = parseKey(k);
    let [x, y] = from;
    let [x1, y1] = to || from;
    let ex = x1;
    let ey = y1;
    for (let l in v) {
        if (v[l] && typeof v[l] === 'object' && v[l].e) {
            const [nex, ney] = unserializeCoords(v[l].e);
            if (nex > ex) ex = nex;
            if (ney > ey) ey = ney;
        }
    }
    v._bbox = [x, y, ex, ey];
}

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

    function onValue(v) {
        if (typeof v !== 'object') {
            console.warn('unexpected value', v);
            throw new Error('unexpected value');
        }
    }

    for (let k of keys) {
        let [from, to] = parseKey(k);
        updateLimits(from);
        if (to) {
            updateLimits(to);
        }
        let v = o.content[k];
        if (Array.isArray(v)) {
            v = arrayToObject(v);
            o.content[k] = v;
        }
        onValue(v);
        updateBBox(o, k);
    }

    o.props.t = limits[1][0];
    o.props.b = limits[1][1];
    o.props.l = limits[0][0];
    o.props.r = limits[0][1];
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

export function iterate(o, cb, range) {
    const keys = Object.keys(o.content);
    for (let k of keys) {
        const v = o.content[k];
        if (range && !v._bbox) {
            updateBBox(o, k);
        }
        if (range && v._bbox) {
            const [x, y, ex, ey] = v._bbox;
            if (ex < range.minX || x > range.maxX || ey < range.minY || y > range.maxY) {
                continue;
            }
        }
        let [from, to] = parseKey(k);
        let delta;
        if (to) {
            delta = fromToToCoors(from, to);
        }
        cb(from, delta, v);
    }
}
