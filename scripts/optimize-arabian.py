# Usage: blender -b --python optimize-arabian.py -- original.glb browser.glb
import bpy, sys
from pathlib import Path
source, output = map(lambda p:str(Path(p).resolve()),sys.argv[sys.argv.index('--')+1:sys.argv.index('--')+3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
mod=obj.modifiers.new('Browser LOD 0','DECIMATE')
mod.ratio=.20
mod.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.export_scene.gltf(filepath=output,export_format='GLB',export_apply=True,export_image_format='AUTO',export_yup=True)
