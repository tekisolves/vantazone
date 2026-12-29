"""HE TALKS WITH HIS WHOLE TOP HALF: people talking and listening, motion captured (Microsoft Rocketbox, MIT), put on the game's skeleton. Writes public/runner5/gestures.json + .bin.
Only from the waist up: his legs stay the game's. Each bone is stored as its turn on its parent, 15 times a second, 8 bytes. Played by src/world/gesture.js.
python tools/runner5/gestures.py <rocketbox folder>"""
import bpy, json, struct, sys, os, numpy as np
from scipy.spatial.transform import Rotation as Ro
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../../public/'; DIR = sys.argv[1] + '/Assets/Animations/all_animations_max_motextr_static/'
CLIPS = {'talk1': 'm_gestic_talk_neutral_01', 'talk2': 'm_gestic_talk_neutral_02', 'talk3': 'm_gestic_talk_neutral_03', 'easy': 'm_gestic_talk_relaxed_01', 'eager': 'm_gestic_talk_excited_01', 'uneasy': 'm_gestic_talk_nervous_01', 'cool': 'm_gestic_talk_cool',
  'listen': 'm_gestic_listen_neutral_01', 'yes': 'm_gestic_listen_accept_01', 'no': 'm_gestic_listen_deny_01', 'shrug': 'm_gestic_shrug_01', 'think': 'm_gestic_thoughtful_01', 'laugh': 'm_gestic_laugh_low'}
FPS = 15; LONGEST = 14   # (s of each: enough never to notice it go round)
BONES = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r']
def glb(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; s = j['skins'][0]; a = j['accessors'][s['inverseBindMatrices']]; v = j['bufferViews'][a['bufferView']]
    M = np.frombuffer(B, 'f4', a['count'] * 16, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, 4, 4).transpose(0, 2, 1); par = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}
    return {j['nodes'][k]['name']: np.linalg.inv(M[i]) for i, k in enumerate(s['joints'])}, {j['nodes'][k]['name']: j['nodes'][par[k]].get('name') if k in par else None for k in s['joints']}
def rot(M): u, _, w = np.linalg.svd(M[:3, :3]); d = np.eye(3); d[2, 2] = np.sign(np.linalg.det(u @ w)); return u @ d @ w
his, _ = glb(OUT + 'runner5/runner5.glb'); game, parent = glb(OUT + 'hero_r3.glb'); fit = json.load(open(OUT + 'runner5/match.json')); back = {v: k for k, v in fit['names'].items()}
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], 'f8')                                                          # Blender (z up) -> the game's file (y up)
fixed = {b: rot(np.array(fit['bones'][b]).reshape(4, 4).T) for b in BONES + ['pelvis']}                          # how his resting shape was turned to fit the game's bones
def world(pose, b):                                                                                              # the game's bone, turned so that HIS arm is where the actor's was
    return (C @ rot(np.array(pose))) @ rot(his[back[b]]).T @ fixed[b].T @ rot(game[b])
blob = b''; info = {}
for name, f in CLIPS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=DIR + f + '.max.fbx'); ar = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); sc = bpy.context.scene; a, z = ar.animation_data.action.frame_range; src = 30
    n = min(LONGEST * FPS, int((z - a) / src * FPS) + 1); Q = np.zeros((n, len(BONES), 4))
    for i in range(n):
        x = a + i * src / FPS; sc.frame_set(int(x), subframe=x % 1); W = {b: world((ar.matrix_world @ ar.pose.bones[back[b]].matrix), b) for b in BONES + ['pelvis']}
        for k, b in enumerate(BONES): Q[i, k] = Ro.from_matrix(W[parent[b]].T @ W[b]).as_quat()
    print('  hips turned from straight ahead:', np.degrees(Ro.from_matrix(W['pelvis'] @ rot(game['pelvis']).T).magnitude()).round(1), 'degrees (small = the axes are right)')
    for i in range(1, n): Q[i][(Q[i] * Q[i - 1]).sum(1) < 0] *= -1
    info[name] = [len(blob), n]; blob += np.round(Q * 32767).astype('<i2').tobytes(); print(name, round(n / FPS, 1), 's, move', np.degrees(2 * np.arccos(np.clip(np.abs((Q * Q[0]).sum(2)), 0, 1))).max(0).round().astype(int).tolist())
open(OUT + 'runner5/gestures.bin', 'wb').write(blob); json.dump({'fps': FPS, 'bones': BONES, 'clips': info}, open(OUT + 'runner5/gestures.json', 'w'), separators=(',', ':')); print('BYTES', len(blob))
