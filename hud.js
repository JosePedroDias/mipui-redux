import { getBoundaryKeys, unserializeDeltaRange } from './map.js';
import { COLOR_VARIANTS, SHAPES, ELEVATIONS } from './constants.js';

const LAYERS = {
    0: '0: floors',
    1: '1: walls',
    2: '2: images',
    3: '3: separators',
    4: '4: text',
    5: '5: shapes',
    6: '6: elevation',
    7: '7: GM overlay',
    8: '8: mask'
};

const ROTATIONS = [null, 'r90', 'r180', 'r270'];

const IMAGES = [
    'armor.svg',
    'axe.svg',
    'bag.svg',
    'book.svg',
    'bush.svg',
    'coin.svg',
    'fire.svg',
    'fish.svg',
    'grave.svg',
    'helmet.svg',
    'meat.svg',
    'monster.svg',
    'orc.svg',
    'potion.svg',
    'skull.svg',
    'spell.svg',
    'spider.svg',
    'sword.svg',
    'tomb.svg',
    'trap.svg',
    'treasure.svg',
    'tree.svg',
    'vase.svg',
    'vial1.svg',
    'vial2.svg',
    'witch-hat.svg',
];

function imageToImagePath(f) {
    return `assets/${f}`;
}

export class HUD {
    constructor(map, renderCb) {
        this.map = map;
        this.render = renderCb;
        this.selectedLayer = 0; // Default to floors
        this.selectedRotationIndex = 0;
        this.selectedImagePath = imageToImagePath(IMAGES[0]);
        this.selectedColorIndex = 0;
        this.selectedShapeIndex = 0;
        this.selectedElevationIndex = 0;
        this.selectEl = undefined;
        this.imageSelectEl = undefined;
        this.colorSelectEl = undefined;
        this.shapeSelectEl = undefined;
        this.elevationSelectEl = undefined;
        this.nameInputEl = undefined;
        this.createUI();
    }

    selectLayer(index) {
        this.selectedLayer = index;
        this.selectEl.value = index;
        this._updateSelectVisibility();
    }

    _updateSelectVisibility() {
        const isImages = this.selectedLayer === 2;
        const isColorLayer = this.selectedLayer === 0 || this.selectedLayer === 2 || this.selectedLayer === 5;
        const isShapes = this.selectedLayer === 5;
        const isElevation = this.selectedLayer === 6;

        this.imageSelectEl.style.display = isImages ? 'inline-block' : 'none';
        this.colorSelectEl.style.display = isColorLayer ? 'inline-block' : 'none';
        this.shapeSelectEl.style.display = isShapes ? 'inline-block' : 'none';
        this.elevationSelectEl.style.display = isElevation ? 'inline-block' : 'none';
    }

    createUI() {
        const hud = document.createElement('div');
        hud.id = 'hud-ribbon';
        
        const label = document.createElement('label');
        label.innerText = 'layer: ';
        hud.appendChild(label);

        const select = document.createElement('select');
        this.selectEl = select;
        Object.entries(LAYERS).forEach(([id, name]) => {
            const opt = document.createElement('option');
            opt.value = id;
            opt.innerText = name;
            if (id == this.selectedLayer) opt.selected = true;
            select.appendChild(opt);
        });

        select.onchange = (e) => {
            this.selectedLayer = parseInt(e.target.value);
            this._updateSelectVisibility();
        };
        hud.appendChild(select);

        // Image Selector
        const imageSelect = document.createElement('select');
        this.imageSelectEl = imageSelect;
        imageSelect.style.marginLeft = '10px';
        imageSelect.style.display = 'none';

        IMAGES.forEach(img => {
            const opt = document.createElement('option');
            opt.value = `assets/${img}`;
            opt.innerText = img.replace('.svg', '');
            if (opt.value === this.selectedImagePath) opt.selected = true;
            imageSelect.appendChild(opt);
        });

        imageSelect.onchange = (e) => {
            this.selectedImagePath = e.target.value;
        };
        hud.appendChild(imageSelect);

        // Color Selector (for floors and shapes layers)
        const colorSelect = document.createElement('select');
        this.colorSelectEl = colorSelect;
        colorSelect.style.marginLeft = '10px';
        //colorSelect.style.display = 'none';

        COLOR_VARIANTS.forEach((color, i) => {
            const opt = document.createElement('option');
            opt.value = i;
            opt.innerText = color;
            opt.style.backgroundColor = color;
            opt.style.color = (color === 'black') ? 'white' : 'black';
            if (i === this.selectedColorIndex) opt.selected = true;
            colorSelect.appendChild(opt);
        });

        colorSelect.onchange = (e) => {
            this.selectedColorIndex = parseInt(e.target.value);
        };
        hud.appendChild(colorSelect);

        // Shape Selector (for shapes layer only)
        const shapeSelect = document.createElement('select');
        this.shapeSelectEl = shapeSelect;
        shapeSelect.style.marginLeft = '10px';
        shapeSelect.style.display = 'none';

        SHAPES.forEach((shape, i) => {
            const opt = document.createElement('option');
            opt.value = i;
            opt.innerText = shape;
            if (i === this.selectedShapeIndex) opt.selected = true;
            shapeSelect.appendChild(opt);
        });

        shapeSelect.onchange = (e) => {
            this.selectedShapeIndex = parseInt(e.target.value);
        };
        hud.appendChild(shapeSelect);

        // Elevation Selector (for elevation layer only)
        const elevationSelect = document.createElement('select');
        this.elevationSelectEl = elevationSelect;
        elevationSelect.style.marginLeft = '10px';
        elevationSelect.style.display = 'none';

        ELEVATIONS.forEach((elev, i) => {
            const opt = document.createElement('option');
            opt.value = i;
            opt.innerText = elev;
            if (i === this.selectedElevationIndex) opt.selected = true;
            elevationSelect.appendChild(opt);
        });

        elevationSelect.onchange = (e) => {
            this.selectedElevationIndex = parseInt(e.target.value);
        };
        hud.appendChild(elevationSelect);

        // Rotation Button
        const rotBtn = document.createElement('button');
        rotBtn.id = 'rotation-btn';
        rotBtn.innerText = 'Rotate: 0°';
        rotBtn.style.marginLeft = '15px';
        rotBtn.onclick = () => {
            this.selectedRotationIndex = (this.selectedRotationIndex + 1) % ROTATIONS.length;
            const deg = this.selectedRotationIndex * 90;
            rotBtn.innerText = `Rotate: ${deg}°`;
        };
        hud.appendChild(rotBtn);

        const nameLabel = document.createElement('label');
        nameLabel.innerText = ' map name: ';
        nameLabel.style.marginLeft = '15px';
        hud.appendChild(nameLabel);

        const nameInput = document.createElement('input');
        this.nameInputEl = nameInput;
        nameInput.type = 'text';
        nameInput.value = this.map.props.n || '';
        nameInput.oninput = (e) => {
            this.map.props.n = e.target.value;
        };
        nameInput.onkeydown = (e) => {
            e.stopPropagation();
        };
        hud.appendChild(nameInput);

        document.body.appendChild(hud);
    }

    updateMap(newMap) {
        this.map = newMap;
        if (this.nameInputEl) {
            this.nameInputEl.value = this.map.props.n || '';
        }
    }

    _unsetCell(key) {
        const cell = this.map.content[key] || {};
        delete cell[this.selectedLayer];
    }

    _setCell(key, layerContent) {
        const cell = this.map.content[key] || {};
        cell[this.selectedLayer] = layerContent;
        this.map.content[key] = cell;
        this._updateLimits(unserializeDeltaRange(key));
    }

    _updateLimits({ x, y, dx, dy }) {
        const x1 = x + dx;
        const y1 = y + dy;
        this.map.props.l = Math.min(this.map.props.l, x);
        this.map.props.t = Math.min(this.map.props.t, y);
        this.map.props.r = Math.max(this.map.props.r, x1);
        this.map.props.b = Math.max(this.map.props.b, y1);
        /*console.log({
            l: this.map.props.l,
            r: this.map.props.r,
            t: this.map.props.t,
            b: this.map.props.b,
        });*/
    }

    toggleCell(key, { x, y, dx, dy }) {
        const cell = this.map.content[key] || {};
        const layerContent = cell[this.selectedLayer];
        const rotation = ROTATIONS[this.selectedRotationIndex];
        const isBigCell = dx === 0 && dy === 0 && [0, 8].includes(this.selectedLayer);

        if (this.selectedLayer === 4) {
            // text Layer
            const currentText = layerContent ? layerContent.t : "";
            const newText = prompt("Enter text (leave empty to remove):", currentText);
            
            if (newText === null) return; // cancelled
            if (newText.trim() === "") {
                delete cell[this.selectedLayer];
            } else {
                cell[this.selectedLayer] = { k: 0, v: 0, t: newText, r: rotation };
            }
        } else if (layerContent) {
            // toggle off
            delete cell[this.selectedLayer];
            if (isBigCell) {
                for (let k of getBoundaryKeys({ x, y })) {
                    this._unsetCell(k);
                }
            }
        } else {
            // toggle on
            let layerContent = { k: 0, v: 0 };
            if (rotation) layerContent.r = rotation;
            
            if (this.selectedLayer === 2) {
                layerContent.i = this.selectedImagePath;
            }
            if (this.selectedLayer === 0 || this.selectedLayer === 2 || this.selectedLayer === 5) {
                layerContent.v = this.selectedColorIndex;
            }
            if (this.selectedLayer === 5) {
                layerContent.k = this.selectedShapeIndex;
            }
            if (this.selectedLayer === 6) {
                layerContent.k = this.selectedElevationIndex;
            }
            cell[this.selectedLayer] = layerContent;

            this._updateLimits({ x, y, dx, dy });

            if (isBigCell) {
                for (let k of getBoundaryKeys({ x, y })) {
                    this._setCell(k, structuredClone(layerContent));
                }
            }
        }

        if (Object.keys(cell).length === 0) {
            delete this.map.content[key];
        } else {
            this.map.content[key] = cell;
        }

        this.render();
    }
}
