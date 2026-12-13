# lib/blender_sahne.py — Blender arka plan betigi (lib/blender.js cagirir; elle de: blender -b -P lib/blender_sahne.py -- ayar.json)
# 3B modeli (glb/gltf/obj/fbx/stl/ply) sahneye alir, ortalar, olcekler, 3 isikli studyo kurar, kamerayi etrafinda
# dondurur ve PNG kare dizisi basar. Ayar JSON'u:
#   {"model":"x.glb","cikti_klasor":"kareler/","en":1080,"boy":1920,"fps":30,"sure":8,"tur":1.0,
#    "arka":"#0b0b10","motor":"EEVEE"|"CYCLES","ornek":64,"zemin":true,"yukseklik":0.18}
# Cikis: son satir JSON {"ok":true,"kare":N} ya da {"ok":false,"error":"..."}
import bpy, sys, json, math, os
from mathutils import Vector

def cik(d):
    print("@@BLENDER " + json.dumps(d), flush=True)

def renk(h):
    h = (h or "#0b0b10").lstrip("#")
    if len(h) == 3: h = "".join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)  # sRGB -> dogrusal

def ice_al(yol):
    uz = os.path.splitext(yol)[1].lower()
    if uz in (".glb", ".gltf"): bpy.ops.import_scene.gltf(filepath=yol)
    elif uz == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"): bpy.ops.wm.obj_import(filepath=yol)
        else: bpy.ops.import_scene.obj(filepath=yol)
    elif uz == ".fbx": bpy.ops.import_scene.fbx(filepath=yol)
    elif uz == ".stl":
        if hasattr(bpy.ops.wm, "stl_import"): bpy.ops.wm.stl_import(filepath=yol)
        else: bpy.ops.import_mesh.stl(filepath=yol)
    elif uz == ".ply":
        if hasattr(bpy.ops.wm, "ply_import"): bpy.ops.wm.ply_import(filepath=yol)
        else: bpy.ops.import_mesh.ply(filepath=yol)
    else: raise ValueError("desteklenmeyen model uzantisi: " + uz)

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    a = json.load(open(argv[0], encoding="utf-8"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    ice_al(a["model"])
    mesler = [o for o in sc.objects if o.type == "MESH"]
    if not mesler: raise ValueError("modelde gorunur gövde (mesh) yok")
    # kok bos nesne: tum modeli tek parca ortala/olcekle
    kok = bpy.data.objects.new("vidarc_kok", None); sc.collection.objects.link(kok)
    for o in sc.objects:
        if o.parent is None and o is not kok: o.parent = kok
    bpy.context.view_layer.update()
    kos = [o.matrix_world @ Vector(c) for o in mesler for c in o.bound_box]
    mn = Vector((min(v.x for v in kos), min(v.y for v in kos), min(v.z for v in kos)))
    mx = Vector((max(v.x for v in kos), max(v.y for v in kos), max(v.z for v in kos)))
    boyut = max((mx - mn).x, (mx - mn).y, (mx - mn).z) or 1.0
    s = 2.0 / boyut
    kok.scale = (s, s, s)
    merkez = (mn + mx) / 2
    kok.location = (-merkez.x * s, -merkez.y * s, -mn.z * s)  # tabani z=0'a oturt
    yuks = (mx.z - mn.z) * s
    hedef = Vector((0, 0, yuks / 2))
    # zemin (golge yakalar)
    if a.get("zemin", True):
        bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
        z = bpy.context.active_object
        m = bpy.data.materials.new("vidarc_zemin"); m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = renk(a.get("arka"))
        bsdf.inputs["Roughness"].default_value = 0.85
        z.data.materials.append(m)
    # dunya rengi
    w = bpy.data.worlds.new("vidarc_dunya"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = renk(a.get("arka")); bg.inputs[1].default_value = 0.6
    # 3 isik
    def isik(ad, enerji, konum, boyut_):
        d = bpy.data.lights.new(ad, "AREA"); d.energy = enerji; d.size = boyut_
        o = bpy.data.objects.new(ad, d); sc.collection.objects.link(o); o.location = konum
        yon = hedef - Vector(konum); o.rotation_euler = yon.to_track_quat("-Z", "Y").to_euler()
    isik("anahtar", 900, (3.5, -3.5, 4.0), 3)
    isik("dolgu", 300, (-4.0, -2.0, 2.0), 4)
    isik("arka", 700, (0.0, 4.5, 3.5), 2)
    # kamera: hedef etrafinda doner
    piv = bpy.data.objects.new("vidarc_piv", None); sc.collection.objects.link(piv); piv.location = hedef
    kam_d = bpy.data.cameras.new("vidarc_kam"); kam_d.lens = 50
    kam = bpy.data.objects.new("vidarc_kam", kam_d); sc.collection.objects.link(kam)
    en, boy = int(a.get("en", 1080)), int(a.get("boy", 1920))
    uzak = 5.2 if boy > en else 4.4
    kam.location = (0, -uzak, yuks / 2 + uzak * float(a.get("yukseklik", 0.18)))
    kam.parent = piv
    iz = kam.constraints.new("TRACK_TO"); iz.target = piv; iz.track_axis = "TRACK_NEGATIVE_Z"; iz.up_axis = "UP_Y"
    sc.camera = kam
    fps = int(a.get("fps", 30)); kare = max(1, int(round(float(a.get("sure", 8)) * fps)))
    sc.frame_start, sc.frame_end = 1, kare
    sc.render.fps = fps
    piv.rotation_euler = (0, 0, 0); piv.keyframe_insert("rotation_euler", frame=1)
    piv.rotation_euler = (0, 0, math.tau * float(a.get("tur", 1.0))); piv.keyframe_insert("rotation_euler", frame=kare + 1)
    for fc in (piv.animation_data.action.fcurves if piv.animation_data and piv.animation_data.action and hasattr(piv.animation_data.action, "fcurves") else []):
        for k in fc.keyframe_points: k.interpolation = "LINEAR"
    # render ayari
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = en, boy, 100
    r.image_settings.file_format = "PNG"
    r.filepath = os.path.join(a["cikti_klasor"], "k_")
    motor = str(a.get("motor", "EEVEE")).upper()
    if motor == "CYCLES":
        r.engine = "CYCLES"; sc.cycles.samples = int(a.get("ornek", 64))
        try:
            pref = bpy.context.preferences.addons["cycles"].preferences
            for tip in ("OPTIX", "CUDA", "HIP", "METAL"):
                try: pref.compute_device_type = tip; pref.get_devices(); break
                except Exception: pass
            for d in pref.devices: d.use = True
            sc.cycles.device = "GPU"
        except Exception: pass
    else:
        ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
        r.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in ids else ("BLENDER_EEVEE" if "BLENDER_EEVEE" in ids else "CYCLES")
    try: sc.view_settings.view_transform = "AgX"
    except Exception: pass
    bpy.ops.render.render(animation=True)
    cik({"ok": True, "kare": kare, "motor": r.engine})

try:
    main()
except Exception as e:
    cik({"ok": False, "error": type(e).__name__ + ": " + str(e)[:400]})
    sys.exit(1)
