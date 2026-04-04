# keys

`y,x` - single cell

`y,x:y2:x2` - boundary areas

- y,x:y+1:x   - horizontal wall
- y,x:y:x+1   - vertical wall
- y,x:y+1:x+1 - corner


```
+---------+---+
|         |   |
|   S C   | V |
|         | W |
|         |   |
+---------+---+
|   H W   | C |
+---------+---+
```

# values

either:
- an object with layer indices and values or
- an array with the same structure (with null for unset keys)

Not all layers need to be present on all cells

My parser converts all arrays to objects to simplify rendering logic not having to deal with both

# layers

- 0: Floors
- 1: Walls
- 2: Images / Tokens
- 3: Separators (Doors, Windows, etc.)
- 4: Text
- 5: Shapes
- 6: Elevation (Stairs)
- 7: GM Overlay
- 8: Mask (Hidden areas)

the rendering order seems to be [0, 5, 6, 1, 3, 2, 4, 7, 8]

# multicells

In the Mipui format, 's' stands for startCell.
It's used for entities that span multiple cells, such as large text blocks, rooms, or multi-cell images.

The logic is as follows:

1. The Anchor Cell: The top-left cell of a multi-cell entity stores the actual data (like the text string or image ID)
and an 'e' (endCell) key to define the area it covers.
2. The Placeholder Cells: All other cells covered by that entity are marked with an 's' (startCell) key that points back to the anchor cell.

This means that a cell with `e` is a multi-cell and can be rendered right away
A cell with `s` is to skip rendering. One can use the reference to edit the other cell if needed.

# cell values

- k - kind (different base shape/geometry)
- v - variant/color tint?
- t - text label contents
- i - image path*
- s - reference to multicell origin
- e - end cell. defines a multicell
- r - "r90" | "r180" " | "r270" | "m"*

# props

- t - y0 topmost cell coordinate
- b - y1 highest Y cell coordinate
- l - x0 leftmost cell coordinate
- r - x1 rightmost cell coordinate
- h - ???*

- n - map name

## separators

- single door  { k: 0, v: 0 }
- double door 
- window       { k: 1, v: 0 }
- bars
- fence

## elevations

- horizontal stairs   { k: 0, v: 0 }
- ascending left      { k: 0, v: 1 }
- spiral stairs       { k: 2, v: 0 }

## shapes

shapes
- square  { k: 0, v: 3, c: 0 }
- circle
- diamond

colors (v)*
- green  { k: 0, v: 0, c: 0 }
- brown
- blue
- red     { k: 0, v: 3, c: 0 }
- orange  { k: 0, v: 5, c: 0 }
- white
- black


* - unsupported by me

# other data

- ver
- lastOpNum
