"""Bake the porous basalt tile from source/ with Blender 5.2.6 LTS:
"$HOME/Library/VibeCoding/AgentTools/procedural-3d/.venv/bin/python" tools/bake-stone.py
"""
import base64
from pathlib import Path

import bpy
import numpy as np

SEED = 20261227
SIZE = 64
SS = 2  # Geometry subdivisions and bake samples per texel axis.
PAD = 32  # Continue the surface beyond the tile so AO sees neighboring pores.
OUTPUT = Path(__file__).resolve().parents[1] / 'src' / 'stone-tile.js'


def basalt():
    """One period, in texel units. X/Y here are U/V, i.e. game X/Z."""
    rng = np.random.default_rng(SEED)
    y, x = np.indices((SIZE * SS, SIZE * SS)) / SS

    def noise(cells):
        grid = rng.uniform(-1, 1, (cells, cells))
        u, v = x * cells / SIZE, y * cells / SIZE
        i, j = u.astype(int), v.astype(int)
        a, b = u - i, v - j
        a, b = a*a*(3-2*a), b*b*(3-2*b)

        def row(k):
            return (1-a)*grid[k, i] + a*grid[k, (i+1) % cells]

        return (1-b)*row(j) + b*row((j+1) % cells)

    matrix, chips, grit = noise(7), noise(22), noise(62)
    height = 0.55*matrix + 0.29*chips + 0.19*grit + 0.07*noise(101)
    # Distorted vesicles with steep walls and a small chipped lip. Wrap the
    # distance before stretching so that even elongated pits cross the edges.
    pits = np.zeros_like(x)
    rim = np.zeros_like(x)
    for _ in range(185):
        cx, cy = rng.uniform(0, SIZE, 2)
        radius = 0.65 + 1.8*rng.random()**3
        angle = rng.uniform(0, np.pi)
        dx = (x-cx+SIZE/2) % SIZE - SIZE/2
        dy = (y-cy+SIZE/2) % SIZE - SIZE/2
        along = dx*np.cos(angle) + dy*np.sin(angle)
        across = dy*np.cos(angle) - dx*np.sin(angle)
        d = np.hypot(along, across*rng.uniform(1, 1.65)) / radius + 0.12*grit
        bowl = np.clip(1-d*d, 0, 1)
        pits = np.maximum(pits, radius*rng.uniform(0.55, 1.1)*bowl)
        rim = np.maximum(rim, np.clip(1-4*np.abs(d-1), 0, 1))
    height += 0.10*rim - pits
    rough = np.clip(0.79 + 0.08*matrix - 0.12*chips + 0.09*grit + 0.19*pits, 0.59, 1)
    return height, rough


def relief(height, rough):
    # A continuous skirt of repeated geometry, not separate tiles with hard normals.
    axis = np.arange(-PAD*SS, (SIZE+PAD)*SS + 1)
    ix = np.ix_(axis % (SIZE*SS), axis % (SIZE*SS))
    x, y = np.meshgrid(axis / SS, axis / SS)
    vertices = np.stack((x, y, height[ix] - height.min() + 1), axis=-1)
    n = len(axis)
    faces = [(i, i+1, i+n+1, i+n) for j in range(n-1) for i in range(j*n, j*n+n-1)]
    mesh = bpy.data.meshes.new('Vesicular basalt')
    mesh.from_pydata(vertices.reshape(-1, 3).tolist(), [], faces, shade_flat=False)
    attr = mesh.attributes.new('grain', 'FLOAT', 'POINT')
    attr.data.foreach_set('value', rough[ix].astype('f').ravel())
    source = bpy.data.objects.new('Relief', mesh)
    bpy.context.collection.objects.link(source)
    material = bpy.data.materials.new('Basalt')
    tree = material.node_tree
    grain = tree.nodes.new('ShaderNodeAttribute')
    grain.attribute_name = 'grain'
    tree.links.new(grain.outputs['Fac'], tree.nodes['Principled BSDF'].inputs['Roughness'])
    mesh.materials.append(material)
    return source


def bake(height, rough):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.seed = SEED
    scene.cycles.use_adaptive_sampling = False
    source = relief(height, rough)
    # An extra texel on each side lets us compare independently baked repeats.
    side = SIZE + 2
    bpy.ops.mesh.primitive_plane_add(size=side, location=(SIZE/2, SIZE/2, 0))
    target = bpy.context.object
    material = bpy.data.materials.new('Receiver')
    target.data.materials.append(material)
    nodes = material.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    nodes.active = tex
    dim = side * SS
    image = bpy.data.images.new('Linear bake', width=dim, height=dim, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    tex.image = image
    source.select_set(True)

    def channel(kind):
        scene.cycles.samples = 128 if kind == 'AO' else 1
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, normal_space='TANGENT',
                            cage_extrusion=8, max_ray_distance=10, margin=0)
        data = np.empty(dim*dim*4, dtype='f')
        image.pixels.foreach_get(data)
        return data.reshape(side, SS, side, SS, 4).mean(axis=(1, 3))

    rgba = np.dstack((channel('NORMAL')[:, :, :2], channel('AO')[:, :, 0],
                      channel('ROUGHNESS')[:, :, 0]))
    for axis in (1, 0):
        diff = np.abs(np.take(rgba, [0, 1], axis) - np.take(rgba, [-2, -1], axis))
        error = diff.mean(axis=(0, 1))
        print('UV'[1-axis], 'repeat mean absolute error:', error)
        assert np.all(error < [0.001, 0.001, 0.025, 0.001])
    return rgba[1:-1, 1:-1]


def pack(rgba, height):
    # 4-bit affine codebooks: finer steps for roughness, 128 for a flat normal.
    base = np.array([16, 16, 30, 150])
    step = np.array([14, 14, 15, 7])
    q = np.rint((rgba*255 - base) / step).clip(0, 15).astype('uint8')
    linear = (q*step + base) / 255
    assert np.all(np.std(linear, axis=(0, 1)) > 0.02)
    assert np.max(np.sum((2*linear[:, :, :2]-1)**2, axis=2)) <= 1
    # Slopes between opposite texel edges give the expected normal signs,
    # including the wrap at the last row/column. No V flip on upload.
    for axis in (1, 0):
        edge = height - np.roll(height, -SS, axis=axis)
        slope = np.roll(edge, -1, axis=1-axis)[::SS, ::SS]
        corr = np.corrcoef(slope.ravel(), linear[:, :, 1-axis].ravel())[0, 1]
        print('UV'[1-axis], 'negative slope correlation:', corr)
        assert corr > 0.8
    print('RGBA min / mean / max / sd:')
    for stat in (np.min, np.mean, np.max, np.std):
        print(stat(linear, axis=(0, 1)))
    packed = (q[:, :, ::2] << 4) | q[:, :, 1::2]
    return base64.b64encode(packed.tobytes()).decode('ascii')


if __name__ == '__main__':
    height, rough = basalt()
    payload = pack(bake(height, rough), height)
    OUTPUT.write_text(f'''// Generated by tools/bake-stone.py (Cycles CPU, seed {SEED}).
// Linear RGBA8: tangent XY (+U = world X, +V = world Z), visibility, roughness.
// Repeat both axes. Row 0 is V=0; do not flip, premultiply or apply sRGB.
const packed = '{payload}';

export function stonePixels() {{
  const bytes = atob(packed);
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0, p = 0; i < bytes.length; i += 2) {{
    const rg = bytes.charCodeAt(i), ba = bytes.charCodeAt(i + 1);
    pixels[p++] = 16 + 14 * (rg >> 4);
    pixels[p++] = 16 + 14 * (rg & 15);
    pixels[p++] = 30 + 15 * (ba >> 4);
    pixels[p++] = 150 + 7 * (ba & 15);
  }}
  return pixels;
}}
''', encoding='utf-8')
