# mipui-redux

I stumbled into [mipui](https://www.mipui.net) while preparing my DM sessions and found the project interesting
and its format intriguing. I didn't love the dependency on firebase and thought it would be interesting to try
and attempt a simple subset being rendered and locally controlled. That's what you can find here.

In case of doubt, I went for the clearer/simpler approach. Rendering is super basic but easy to customize.

This project is mostly AI free. Used gemini sparsely to discuss, setup input improvements and ad hoc fixes.

# simplified features

- one can edit cells, but only one cell at a time, by clicking
- (floors and masks draw larger blocks)

# supported features

- simplified rendering of all layers
- very simple
- multi-cell rendering yet to be confirmed for correctness (rendered but not creatable ATM)

# different takes from mipui

- there is no remote database
- the way we achieve multiple synchronized views is by message passing between different browser windows in the same machine
- zoom and pan are synched to client window (as are map editing operations, super naive approach)

# keyboard bindings

- arrow keys - pan (you can pan with multiple fingers on trackpad as well)
- z,x - zoom (you can pinch instead)
- w - spawn a secondary, client window (which you can promote to another monitor and show your players) it will not render labels and has slightly different theme from admin view (most notably: FOW is opaque!)
- t - toggle text display for all text labels (starts disabled for client views)
- s - saves current map to local file
- l - loads current map from local file

# project structure

- `main.js` - bootstrap. input handling
- `constants.js` - constants affecting rendering (dimensions, theme)
- `map.js` - map parsing/interface logic
- `render.js` - rendering logic, using canvas 2D API and SVG rendering to sprites
- `hud.js` - simple overlay - allows changing layer being edited, rotation for images