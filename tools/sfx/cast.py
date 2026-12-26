"""python3 -I tools/sfx/cast.py <libs>
Finds a recording for every layer the recipes only describe (T, B, N, crackle) and writes cast.json.
The description is drawn as a rough picture of energy over pitch and time, and compared with every recording on the
right shelf at several speeds. A recording that is already used gets less likely each time, so sounds stay apart."""
import json, os, re, sys, hashlib
import numpy as np
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
CACHE = os.environ.get('CAST_CACHE', '/tmp/cast_cache.npz')
import engine as E
SR = E.SR
want = {}      # signature -> (kind, args, kw)
inside = {}    # recipe -> [signatures]


def note(kind):
    def f(*a, g=1.0, at=0.0, **kw):
        a = list(a)
        if kind == 'T':          # f0, f1, d, g, at
            f0, f1, d = a[0], (a[1] if len(a) > 1 else kw.pop('f1', None)), (a[2] if len(a) > 2 else kw.pop('d', .3))
            args = [f0, f1 or f0, d]
        elif kind == 'B':
            args = [list(a[0]), a[1] if len(a) > 1 else kw.pop('d', 1.0)]
        else:
            args = [a[0] if a else kw.pop('d', .3)]
        s = E.sig(kind, args, kw)
        want[s] = (kind, args, kw)
        NOW.append(s)
        return E.Layer(np.zeros(8), g, at)
    return f


NOW = []
for k, n in (('T', 'T'), ('B', 'B'), ('N', 'N'), ('C', 'crackle')):
    setattr(E, n, note(k))


def seen(key, g=1.0, r=1.0, at=0.0, *a, **kw):
    TAKEN.append(key)
    return E.Layer(np.zeros(8), g, at)


TAKEN = []
taken = {}     # recipe -> recordings it names itself
REAL = E.S
E.S = seen
sys.argv = ['build.py', sys.argv[1], '/nonexistent']
import build as BU     # sets the shelves up; the recipes now see the note-takers above

SHELF = {
    'low': r'^(kar/(kick|tom|medievaldrum|framedrum)|fug/.*(kick|tom|sub)|fsd/.*(kick|tom|timpani)|kit/(boom|bass808|basssub|impact)|sk/(deepbass|distantbass|cinematicsub|dubbedsub|muffledsub|deepsub)|k/(impactsoft|impactgenericlight|lowfrequency|impactpunch)|pl/(stomp|landheavy|thud|stepheavy|kick|punch|bodyfall|hitheavy)|hits/|plop/.*(stomp|punch|folder)|retail/(beefythud|goodthunk)|bart/(impact|fs177242)|retro/sfx(soundsimpact|expshortestsoft|expshortsoft|movementjump\d+landing))',
    'down': r'^(k/(laser|phaserdown|highdown|lowdown|zap|spacetrash|phasejump|minimize|drop0)|pl/(laser|pew|zap|ray|fallwhistle|powerdown|popdown|blaster|plasma|railgun|hurt|debris|shieldoff|toggleoff|shutdown|missile|plink|pop)|rs/(synthlaser|shot|synthmisc|retromisc)|sf/|sk/(powerdown|digitalzap|echoedpitch|minimize)|retro/sfx(wpnlaser|soundsfalling|soundsdamage|weaponsingleshot|soundsinteraction|soundsnegative|soundshutdown|soundsneutral|sounddepress)|slidew/(fastdrop|quicklow|tonedrop|flutterdrop|wobbledrop|wobblefall)|kit/(appear|movezoomout|zipout)|misc/oldschool|gun/scifigun)',
    'up': r'^(k/(phaserup|powerup|highup|maximize|phasejump|zapthreetoneup)|pl/(jump|powerup|boost|chargeup|hop|spring|shieldon|toggleon|teleport|speedup|swipe|equip|drink|xporb|bubble)|rs/(powerup|synthmisc|retromisc)|sf/|sk/(ascending|fastascend|airysweep|filteredsweep|maximize|spaceswoosh)|retro/sfx(movementjump\d+$|soundspowerup|soundpoweron|soundsinteraction|movementportal|soundsneutral)|slidew/(fastrise|quickrise|quickhigh|wobblerise)|kit/(zipin|movezoomin|movespring|reversewhooshshort)|misc/oldschool|lvup/)',
    'hum': r'^(loop/|k/(spaceengine|forcefield|enginecircular|thrusterfire|computernoise)|sk/(aggressivebraam|cinematicbraam|cinematictension|space|filteredsci|radiostatic)|em/|amb/|pl/(forcefield|engine|dreaddrone|plasma|shieldon|dread|charge|portal|machine\d)|kit/(bassrumble|riser)|sf/|mm/(engine|helicopter|train)|misc/(electric1|siren)|cello/|fug/synthfx|retro/sfx(vehicle|movementportal))',
    'tone': r'^(plop/(2electricpiano|electricpiano|55|56)|k/(tone1|pepsound|bong|question|twotone|threetone)|pl/(beep|plink|select|confirm|tick|bell|computerbeep|radarping|dingcorrect|harp|musicbox|chirp)|rs/synthbeep|sk/(bellchime|brightbell|syntheticbell|reverberant|chimenot|microwave|vibraphone|warmpiano|confirmui|uihover)|kit/(tone|notification)|misc/beep|retro/sfx(soundsblip|menu|soundshigh|soundsbutton)|cello/|fug/guitarfx)',
    'ring': r'^(k/(impactbell|impactglass|impactmetal|impactplate|glass0|pluck|bong|confirmation|select|chip|impacttin)|sfx1/(bell|gong|glass|metal)|bell/(bell|metal|steel)|misc/bell|pl/(coin|gem|sparkle|star|ringg|harp|musicbox|glass|ice|dingcorrect|metalclang|plink|swordhit|pickup|loot|key)|sk/(glockenspiel|crystal|crystalline|vibraphone|bell|bright|glass|warmpiano|steeldrum|microwave|melodic|fantasy|magical|bigsparkle|sparkl|metalhammer|tick|chime)|kit/(toneding|shimmershort|moneycoin|foleyglass|notificationsuccess(chime|ding|sparkle))|kar/(jewelers|bigmetalrods|sword|pitchfork|shoemakers|chaindrop|ride)|plop/(2electric|electricpiano(vib|piano)|95)|retail/(ceramicbowl|metallid|metalclank|glassglasses)|fug/(foundsounds/|.*(bowl|glass|lid|coin))|fsd/.*(cymbal|triangle|bell)|lok/sharp|bart/(fs571513|fs349504)|wm/(metal|hammer)|bfh/(glass|metal))',
    'air': r'^(woosh/|kit/(whoosh|swish|reversewhoosh|swipe|risers|zip|foleyfabric)|sk/(.*(whoosh|swoosh|swish|sweep|noise|breath|scrape)|compressed)|k/(cloth|cardslide|cardshove|scratch|bookflip|dropleather)|misc/(swipe|hiss|slide|hydraulic)|pl/(whoosh|swing|swipe|dash|wind|slide|glitch$|leafrustle|raind|flamethrower|toss|arrow|page)|batt/swish|oga/(cloth|swing)|amb/|chair/|sfx2/sfx100v2air|bart/fs(683|702773|786514|169867|264777|816262|850347)|rpg/(spell|cloth)|retail/(coursefabric|crumple|iwasstanding)|wf/dash|k/thrusterfire|loop/|bfh/rock)',
    'burst': r'^(ex/|bang/|k/(explosioncrunch|lowfrequency|impactmining|impactwood)|pl/(explosion|rock|debris|crate|shockwave|firework|implosion|stone|treefall)|retro/sfxexp|rs/retroexplosion|sfx1/|sfx2/|bfh/|kit/(appearburst|cinematic|impact)|rpg/stones|misc/|fsd/.*(crash|snare)|kar/(crash|snare)|gun/|k/impactplank|fug/.*(crash|snare)|sk/(glitchyimpact|explosive|longcrash|shortcrash))',
    'tick': r'^(k/(click|tick|switch|toggle|rollover|scroll|impactgeneric|impactplank|impactwoodlight|mouse|chiplay|cardplace|select)|kit/(click|datatick|writing.*tick|keyboard|mechanical)|sk/(.*click|.*tap|fingersnap|lightswitch|crisp|tick|switch|toggle)|pl/(click|tick|tap|button|type|cardplace|cardflip|snap|pickup|dig|step)|smol/(click|button|switch)|fug/.*(hat|rim|clave|clap|maracas)|fsd/.*(hat|rim|clap|snap|clave|shaker)|kar/(hihat|snare|cowteeth|antlers|bones)|plop/(39|115|76|77|8comp|17)|retail/gentle|hits/|knife/|paper/|wm/|tool/)',
    'spark': r'^(misc/electric|k/(zap|laserretro|glitch|spacetrash|computernoise)|pl/(zap|staticburst|firecrackle|lightning|thundercrack|glitch|ignite)|sk/(.*glitch.*|digitalzap|radiostatic|grimy|vhs|camera.*)|kit/(digital|celebrationfireworks|writingscribble)|em/|retail/(crinkle|crumple|bumpy)|bang/fw|loop/|rpg/spellfire|bart/(fs856168|fs416777)|sfx1/.*(spark|elec)|sfx2/.*(spark|elec|crack)|retro/sfxexpodd)',
}
RATES = (.55, .7, .85, 1, 1.2, 1.45, 1.8)
TT = np.array([0, .012, .03, .06, .1, .16, .24, .36, .55, .85, 1.4])
FF = np.geomspace(45, 14000, 27)


def picture(x):
    """energy over 26 pitch bands and 10 stretches of time, roots taken twice so quiet detail counts"""
    x = np.pad(x, (0, max(0, int(TT[-1] * SR) - len(x))))
    P = np.zeros((26, 10))
    for i in range(10):
        a, b = int(TT[i] * SR), int(TT[i + 1] * SR)
        m = max(2048, b - a)
        w = x[a:b]
        X = np.abs(np.fft.rfft(w * np.hanning(len(w)) if len(w) > 900 else w, m)) ** 2
        f = np.fft.rfftfreq(m, 1 / SR)
        c = np.concatenate([[0], np.cumsum(X)])
        j = np.searchsorted(f, FF)
        P[:, i] = np.maximum(0, c[j[1:]] - c[j[:-1]]) / (b - a)
    P = np.sqrt(np.sqrt(P))
    return (P / (np.sqrt((P ** 2).sum()) or 1)).astype(np.float32).ravel()


def pitch(x):
    """the strongest steady tone, and how much of the sound it is"""
    w = x[int(.01 * SR):int(.35 * SR)]
    if len(w) < 1500:
        return 0, 0
    X = np.abs(np.fft.rfft(w * np.hanning(len(w)), 65536)) ** 2
    f = np.fft.rfftfreq(65536, 1 / SR)
    X[(f < 110) | (f > 5000)] = 0
    i = int(np.argmax(X))
    b = (f > f[i] * .97) & (f < f[i] * 1.03)
    return float(f[i]), float(X[b].sum() / (X.sum() or 1))


def hear(key):
    try:
        x = E.load(key)
    except Exception:
        return None
    if len(x) < 300 or len(x) > 12 * SR:
        return None
    x = x[:int(3 * SR)]
    return [picture(E.rate(x, r)[:int(1.4 * SR)]) for r in RATES], pitch(x), len(x) / SR


def describe(kind, a, kw):
    """the picture a description asks for"""
    import _synth as Y
    f = {'T': Y.T, 'B': Y.B, 'N': Y.N, 'C': Y.crackle}[kind]
    return f(*a, **kw).x


def shelf(kind, a, kw):
    if kind == 'B':
        return ['ring']
    if kind == 'C':
        return ['spark']
    if kind == 'N':
        d = kw.get('dec') or a[0] / 3
        if kw.get('sweep') or kw.get('a', 0) > .02:
            return ['air']
        return ['tick'] if d < .03 else ['burst', 'air'] if d > .05 else ['burst', 'tick']
    f0, f1, d = a
    m = (f0 * f1) ** .5
    if m < 175 and f1 < f0 * .9 and f0 < 330 and kw.get('wave', 'sin') in ('sin', 'tri'):
        return ['low']
    if d >= .45 and (m < 300 or kw.get('vib', 0) or kw.get('a', 0) > .05):
        return ['hum']
    if .94 < f1 / f0 < 1.07:
        return ['tone']
    return ['up'] if f1 > f0 else ['down']


def main():
    for n in list(BU.Q.R):
        if n in BU.Q.DRAWN:
            continue
        NOW.clear()
        TAKEN.clear()
        BU.Q.R[n][0]()
        inside[n], taken[n] = list(NOW), {k.split('/')[0] + '/' + E.norm(k.split('/', 1)[1]) for k in TAKEN}
    keys = sorted({f'{a}/{s}' for a in BU.E.INDEX for s in BU.E.INDEX[a] if a not in ('_', 'cur')})
    pools = {q: [k for k in keys if re.match(rx, k)] for q, rx in SHELF.items()}
    allk = sorted({k for v in pools.values() for k in v})
    stamp = hashlib.md5(json.dumps([allk, RATES]).encode()).hexdigest()
    if os.path.exists(CACHE) and str((z := np.load(CACHE, allow_pickle=True))['stamp']) == stamp:
        have = z['have'].item()
    else:
        with ProcessPoolExecutor(3) as ex:
            have = {k: v for k, v in zip(allk, ex.map(hear, allk, chunksize=20)) if v}
        np.savez(CACHE, stamp=stamp, have=np.array(have, dtype=object))
    print({q: len([k for k in v if k in have]) for q, v in pools.items()}, len(want), 'layers wanted')
    M = {q: ([k for k in v if k in have], np.stack([np.stack(have[k][0]) for k in v if k in have])) for q, v in pools.items()}
    uses, cast, marks = {}, {}, []
    where = {}
    for n, ss in inside.items():
        for s in ss:
            where.setdefault(s, []).append(n)
    for s in sorted(want, key=lambda s: -len(where.get(s, []))):
        kind, a, kw = want[s]
        kw = {k: v for k, v in kw.items() if k != 'seed'}
        d = a[-1]
        dec = kw.get('dec') or d / 3
        mates = {c['key'] for n in where.get(s, []) for t in inside[n] if t in cast for c in cast[t]} | {k for n in where.get(s, []) for k in taken[n]}
        notes = None
        if kind == 'B':
            fs = a[0]
            notes = [fs[0]] + [f for f in fs[1:] if min(abs(f / fs[0] - round(f / fs[0])), 1) > .06 and all(abs(f / x - 1) > .05 for x in fs[:1])][:2]
        elif kind == 'T' and shelf(kind, a, kw) == ['tone']:
            notes = [a[0]]
        out = []
        P = picture(describe(kind, a, kw))
        q = shelf(kind, a, kw)
        for f in notes or [None]:
            best = (-9,)
            for sh in q:
                ks, m = M[sh]
                v = m @ P                                     # (recordings, rates)
                for i, k in enumerate(ks):
                    f0, clear = have[k][1]
                    if k in mates or any(c['key'] == k for c in out) and f is None:
                        continue
                    if f:
                        if clear < .3 or not f0:
                            continue
                        r = f / f0
                        while r < .6:
                            r *= 2
                        while r > 1.9:
                            r /= 2
                        if not .55 <= r <= 1.95:
                            continue
                        j = int(np.argmin(np.abs(np.log(np.array(RATES) / r))))
                        c = v[i, j] + .12 * clear
                    else:
                        j = int(np.argmax(v[i]))
                        r, c = RATES[j], v[i, j]
                    if kind == 'B' or sh == 'hum':          # it has to last as long as it was meant to
                        c -= .3 * max(0, 1 - have[k][2] / r / min(d, dec * 2.6))
                    c -= .035 * uses.get(k, 0) + .03 * abs(np.log(r))
                    if c > best[0]:
                        best = (c, k, r)
            if best[0] < 0:
                raise SystemExit(f'nothing for {s}')
            c, k, r = best
            uses[k] = uses.get(k, 0) + 1
            marks.append(c)
            long = have[k][2] / r
            o = dict(key=k, r=round(float(r), 3))
            if long > d * 1.05:
                o['d'] = round(d * 1.05, 3)
                o['fo'] = round(min(d * .5, .3), 3)
            if long > dec * 3 and kw.get('a', 0) < .1:
                o['dec'] = round(dec * 1.7, 3)
            for b in ('lp', 'hp'):
                if kw.get(b):
                    o[b] = kw[b]
            if len(out):
                o['g'] = .8
            out.append(o)
        cast[s] = out
    with open(os.path.join(HERE, 'cast.json'), 'w') as f:
        f.write('{\n' + ',\n'.join(json.dumps(k) + ': ' + json.dumps(v, separators=(',', ':')) for k, v in sorted(cast.items())) + '\n}\n')
    print('likeness: median %.2f, worst tenth %.2f; %d recordings, most used %d times' % (np.median(marks), np.quantile(marks, .1), len(uses), max(uses.values())))


if __name__ == '__main__':
    main()
