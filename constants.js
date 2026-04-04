export const S = 48;     // space    integer
export const B = 8;      // boundary integer +0.5
export const F = 2;      // extra bleed-prevention for fog of war drawing

export const BG_COLOR = '#222';

export const COLOR_VARIANTS = [
    'black',
    'red',
    'green',
    'blue',
    'yellow',
    'cyan',
    'magenta',
    'white',
];

export const SHAPES = [
    'rect',
    'circle',
    'diamond',
];

export const ELEVATIONS = [
    'horizontal',
    'ascending',
    'spiral',
];

export const MATERIALS = {
    "0": { // floors
        "fill": "white",
        "alpha": 1
    },
    "1": { // walls
        "fill": "#779",
        "alpha": 1,
    },
    "2": { // images
        "fill": "transparent",
        "alpha": 1
    },
    "3": { // doors/separators
        "fill": "red",
        "alpha": 0.5
    },
    "4": { // labels
        "fill": "#822",
        "alpha": 1
    },
    "5": { // shapes
        "fill": "yellow",
        "alpha": 1
    },
    "6": { // stairs/elevation
        "fill": "black",
        "alpha": 0.75
    },
    "7": { // GM Overlay
        "fill": "yellow",
        "alpha": 1
    },
    "8": { // hidden
        "fill": BG_COLOR,
        "xfill": "purple",
        "alpha": 1,
        "xalpha": 0.33
    }
}
