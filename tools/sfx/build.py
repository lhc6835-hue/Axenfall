"""python3 -I tools/sfx/build.py <libs> <out> [name-prefix ...]
<libs> holds two CC0 collections cloned from GitHub: robj1925/free-sfx-library and mcamento8/open-game-sfx-index."""
import sys, os
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import engine as E, recipes as Q, _synth as Y

LIBS, OUT = sys.argv[1], sys.argv[2]
LAV = f'{LIBS}/robj1925/free-sfx-library/sounds/lavender-cc0-sounds'
FSL = f'{LIBS}/robj1925/free-sfx-library/sounds'
OGS = f'{LIBS}/mcamento8/open-game-sfx-index/audio'
MM = LAV + '/MMRetroArcadeSoundsPack1_0_5'
ROOTS = {
    'cur': os.path.join(HERE, 'src'),
    'sfx1': LAV + '/100-CC0-SFX', 'wm': LAV + '/100-CC0-wood-metal-SFX', 'sfx2': LAV + '/100-cc0-sfx-2', 'bang': LAV + '/25-CC0-bang-sfx',
    'mud': LAV + '/25-CC0-mud-sfx', 'loop': LAV + '/30-cc0-sfx-loops', 'slime': LAV + '/40-cc0-water-splash-slime-sfx', 'sci': LAV + '/50-cc0-sci-fi-sfx',
    'bfh': LAV + '/75-cc0-breaking-falling-hit-sfx', 'rpg': LAV + '/80-CC0-RPG-SFX', 'cre': LAV + '/80-CC0-creature-SFX', 'cre2': LAV + '/80-CC0-creature-sfx-2',
    'ex': MM + '/Explosions/wav', 'gun': MM + '/Guns/wav', 'misc': MM + '/Misc/wav', 'mm': MM + '/Vehicles/wav',
    'wf': LAV + '/warfork-cc0', 'beast': LAV + '/beast_or_animal', 'knife': LAV + '/Micro Pack - Kitchen Knives', 'woosh': LAV + '/Micro Pack - Organic Wooshes',
    'paper': LAV + '/Micro Pack - Paper Cutter', 'chair': LAV + '/Micro Pack - Chairmat', 'jsaw': LAV + '/bb - Japanese Pull Saw (Oct 2021)',
    'cello': LAV + '/bb - Novice Cello (Nov 2021)', 'tool': LAV + '/bb - Toolbox Rummaging (Sept 2021)', 'smol': LAV + '/bb - Smol Mechanisms (May 2021)',
    'bottle': LAV + '/bb - Bottle Plops (Apr 2021)',
    'kit': FSL + '/sfx-kit', 'sk': FSL + '/soundkit/sfx', 'pl': FSL + '/plinkfx', 'amb': FSL + '/redeclipse-ambience', 'bell': FSL + '/sound-cc0',
    'kar': FSL + '/stargate-sample-pack/karoryfer',
    'retro': OGS + '/oga-512-retro', 'rs': LAV + '/50-CC0-retro-synth-SFX', 'sf': LAV + '/60-sci-fi-sfx', 'jg': OGS + '/music-jingles',
    'lok': OGS + '/oga-gui-lokif', 'lvup': OGS + '/oga-levelup-powerup', 'hits': OGS + '/oga-hits-punches', 'plop': FSL + '/plopsnd',
    'bart': FSL + '/barty-motion-graphics', 'slidew': LAV + '/bb - Slide Whistle (Aug 2021)', 'retail': LAV + '/BB_Retail Therapy Sample Pack',
    'em': LAV + '/Micro Pack - NazdyNate - Electromagnetic Sounds', 'fug': FSL + '/stargate-sample-pack/fugue-state-audio', 'fsd': FSL + '/stargate-sample-pack/freesound',
    'k': None, 'oga': OGS + '/oga-rpg-pack', 'zom': OGS + '/oga-zombies', 'batt': OGS + '/oga-battle',
}
for a, p in ROOTS.items():
    if p:
        E.add_root(a, p)
E.INDEX['k'] = {}
for p in ('impact-sounds', 'sci-fi-sounds', 'digital-audio', 'rpg-audio', 'casino-audio', 'interface-sounds', 'ui-audio'):
    E.add_root('_', f'{OGS}/{p}')
    for key, v in E.INDEX['_'].items():
        E.INDEX['k'].setdefault(key, v)
# this pack puts its own name in front of every file
E.INDEX['bfh'] = {k.replace('bfh1', '', 1): v for k, v in E.INDEX['bfh'].items()}
Q.build()


def one(name):
    try:
        layers, kw = Q.R[name]
        Q.T, Q.B, Q.N, Q.crackle = (Y.T, Y.B, Y.N, Y.crackle) if name in Q.DRAWN else (E.T, E.B, E.N, E.crackle)
        x = E.mix(name, layers(), **kw)
        E.write(f'{OUT}/{name}.mp3', x)
        return name, len(x) / E.SR, sorted(E.USED[name]), None
    except Exception as e:  # report every bad recipe at once
        return name, 0, [], f'{type(e).__name__}: {e}'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    pre = tuple(sys.argv[3:])
    names = [n for n in Q.R if not pre or n.startswith(pre)]
    bad = 0
    used = set()
    with ProcessPoolExecutor() as ex:
        for n, sec, src, err in ex.map(one, names, chunksize=4):
            used |= set(src)
            if err:
                bad += 1
                print('BAD', n, err)
    size = sum(os.path.getsize(f'{OUT}/{n}.mp3') for n in names if os.path.exists(f'{OUT}/{n}.mp3'))
    print(f'{len(names) - bad}/{len(names)} clips, {size / 1e6:.2f} MB, from {len(used)} recordings')
