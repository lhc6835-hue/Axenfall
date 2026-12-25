"""The Christmas map's music for a full orchestra, from old tunes that are all public domain.

    battle     Deck the Halls, We Wish You a Merry Christmas, God Rest Ye Merry Gentlemen, Joy to the World
    midnight   the bell's own: twelve strokes, then Silent Night in minor, the Westminster chimes, Silent Night in major

    nave       world 1, organ and bells: Ding Dong Merrily on High, O Come O Come Emmanuel, Angels We Have Heard on High
    oven       world 2, a march with hammers: Good King Wenceslas, We Three Kings, Jolly Old Saint Nicholas
    rink       world 3, bells like ice: Carol of the Bells (Leontovych, 1914), What Child Is This
    throne     world 4: O Come All Ye Faithful and Hark! The Herald Angels Sing, first in minor, then in all their light
    the bosses of worlds 1-4: carols turned to minor
      warden (Deck the Halls, Westminster chimes)      overlord (Joy to the World, God Rest Ye)
      golem (We Wish You a Merry Christmas)            duelist (God Rest Ye, What Child Is This)
      crystal (Ding Dong Merrily, O Come Emmanuel)     crown (We Three Kings, What Child Is This, Carol of the Bells)
      present (the Sugar Plum Fairy, Jolly Old Saint Nicholas)
      tree (O Christmas Tree in minor, The First Noel, O Christmas Tree in major)
      origin (O Come Emmanuel, Carol of the Bells, God Rest Ye, and Joy to the World in major)

    python3 tools/music/yule.py battle|midnight|nave|oven|rink|throne|<boss> OUT.wav        needs: mido, numpy, fluidsynth, FluidR3_GM.sf2 (MIT, Frank Wen)

Every section is a melody plus one chord per beat; the players below build their own parts from those two.
Each group of players is rendered apart and then mixed, so that the tune always stays on top.
"""
import os, random, subprocess, sys, tempfile
import mido
import numpy as np

SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR, TPB = 44100, 480
random.seed(25)
PC = {'C': 0, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'Bb': 10, 'B': 11}


def pitch(n):
    return PC[n[:-1]] + 12 * (int(n[-1]) + 1)


def tune(text):
    """'A4:1.5 G4:.5 | ...' -> [(pitch or None, beats)]"""
    out = []
    for w in text.replace('|', ' ').split():
        n, _, d = w.partition(':')
        out.append((None if n == 'r' else pitch(n), float(d or 1)))
    return out


def chords(text):
    """'D*4 A7 D' -> one chord a beat, as (root, pitch classes)"""
    out = []
    for w in text.replace('|', ' ').split():
        c, _, k = w.partition('*')
        r = PC[c[:2]] if c[:2] in PC else PC[c[0]]
        q = c[2:] if c[:2] in PC else c[1:]
        out += [(r, [(r + i) % 12 for i in {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10)}[q]])] * int(k or 1)
    return out


# ---------------------------------------------------------------- the carols
DECK = (tune('''A4:1.5 G4:.5 F#4 E4 | D4 E4 F#4 D4 | E4:.5 F#4:.5 G4:.5 E4:.5 F#4:1.5 E4:.5 | D4 C#4 D4:2
A4:1.5 G4:.5 F#4 E4 | D4 E4 F#4 D4 | E4:.5 F#4:.5 G4:.5 E4:.5 F#4:1.5 E4:.5 | D4 C#4 D4:2
E4:1.5 F#4:.5 G4 E4 | F#4:1.5 G4:.5 A4 E4 | F#4:.5 G#4:.5 A4 B4:.5 C#5:.5 D5 | C#5 B4 A4:2
A4:1.5 G4:.5 F#4 E4 | D4 E4 F#4 D4 | B4:.5 B4:.5 B4:.5 B4:.5 A4:1.5 G4:.5 | F#4 E4 D4:2'''),
        chords('''D*3 A | D*2 Bm D | A7*2 D*2 | D A7 D*2 | D*3 A | D*2 Bm D | A7*2 D*2 | D A7 D*2
A7*4 | D*3 A | D A E7 D | A E7 A*2 | D*3 A | D*2 Bm D | G*2 D*2 | D A7 D*2'''))
WISH = (tune('''G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 E4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 | B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2 D4
G4 G4 G4 | F#4:2 F#4 | G4 F#4 E4 | D4:2 A4 | B4 A4 G4 | D5 D4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2 D4'''),
        chords('''G*3 | C*3 | A7*3 | D*3 | B7*3 | Em*3 | C Am D7 | G*3 | G*3 | D*3 | Em D A7 | D*3 | G D G | G*3 | C Am D7 | G*3'''))
REST = (tune('''E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3 E4 | E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3 B4
C5 A4 B4 C5 | D5 E5 B4 A4 | G4 E4 F#4 G4 | A4:2 G4 A4 | B4:2 C5 B4 | B4 A4 G4 F#4 | E4:2 G4:.5 F#4:.5 E4 | A4:2 G4 A4 | B4 C5 D5 E5 | B4 A4 G4 F#4 | E4:4'''),
        chords('''Em*3 Am | Em*2 C D | Em*2 Am7*2 | B*3 Em | Em*3 Am | Em*2 C D | Em*2 Am7*2 | B*2 G*2
Am*2 G Am | G C G D | Em*2 Bm Em | D*2 G D | G*2 Am G | Em Am Em B7 | Em*4 | D*2 G D | G Am G C | Em Am Em B7 | Em*4'''))
JOY = (tune('''D5:2 C#5:1.5 B4:.5 | A4:3 G4 | F#4:2 E4:2 | D4:3 A4 | B4:3 B4 | C#5:3 C#5 | D5:3 D5 | D5 C#5 B4 A4 | A4:1.5 G4:.5 F#4 D5 | D5 C#5 B4 A4 | A4:1.5 G4:.5 F#4 F#4
F#4 F#4 F#4 F#4:.5 G4:.5 | A4:3 G4:.5 F#4:.5 | E4 E4 E4 E4:.5 F#4:.5 | G4:3 F#4:.5 E4:.5 | D4 D5:2 B4 | A4:1.5 G4:.5 F#4 G4 | F#4:2 E4:2 | D4:4'''),
       chords('''D*2 A*2 | D*3 Em | D*2 A7*2 | D*4 | G*4 | A*4 | D*4 | D*2 G D | D*4 | D*2 G D | D*4
D*4 | D*4 | A7*4 | A7*4 | D*3 G | D*3 G | D*2 A7*2 | D*4'''))
INTRO = (tune('A4:.5 A4:.5 A4 D5:2 | A4:.5 A4:.5 A4 E5:2 | F#5:1.5 E5:.5 D5 B4 | A4:2 C#5:2'), chords('D*4 | A*4 | D*2 G*2 | A7*4'))
TO_JOY = (tune('A4:.5 A4:.5 A4 B4:2 | A4:.5 B4:.5 C#5 E5:2'), chords('A*2 G*2 | A7*4'))

# the clock strikes twelve
TOLL = (tune('r:12'), chords('Dm*12'))
TOLL2 = (tune('D4:3 | F4:3 | E4:3 | C#4:3 | F4:3 | Bb4:3 | A4:3 | C#5:3'), chords('Dm*6 A7*6 Dm*3 Gm*3 A7*6'))
NIGHT = (tune('''A4:1.5 Bb4:.5 A4 | F4:3 | A4:1.5 Bb4:.5 A4 | F4:3 | E5:2 E5 | C#5:3 | D5:2 D5 | A4:3
Bb4:2 Bb4 | D5:1.5 C5:.5 Bb4 | A4:1.5 Bb4:.5 A4 | F4:3 | Bb4:2 Bb4 | D5:1.5 C5:.5 Bb4 | A4:1.5 Bb4:.5 A4 | F4:3
E5:2 E5 | G5:1.5 E5:.5 C#5 | D5:3 | F5:3 | D5:1.5 A4:.5 F4 | A4:1.5 G4:.5 E4 | D4:6'''),
         chords('''Dm*6 | Dm*3 Bb*3 | A7*6 | Dm*6 | Gm*6 | Dm*6 | Gm*3 Bb*3 | Dm*6 | A7*6 | Dm*3 Bb*3 | Dm*3 A7*3 | Dm*6'''))
CHIME = (tune('F5 D5 E5 | A4:3 | A4 E5 F5 | D5:3 | F5 E5 D5 | A4:3 | A4 E5 F5 | D5:3'), chords('Dm*2 A | A*3 | A*2 Dm | Dm*3 | Bb*2 Gm | A7*3 | A7*2 Dm | Dm*3'))
DAWN = (tune('''A4:1.5 B4:.5 A4 | F#4:3 | A4:1.5 B4:.5 A4 | F#4:3 | E5:2 E5 | C#5:3 | D5:2 D5 | A4:3
B4:2 B4 | D5:1.5 C#5:.5 B4 | A4:1.5 B4:.5 A4 | F#4:3 | B4:2 B4 | D5:1.5 C#5:.5 B4 | A4:1.5 B4:.5 A4 | F#4:3
E5:2 E5 | G5:1.5 E5:.5 C#5 | D5:3 | F#5:3 | D5:1.5 A4:.5 F#4 | A4:1.5 G4:.5 E4 | D4:6'''),
        chords('D*6 | D*3 Bm*3 | A7*6 | D*6 | G*6 | D*6 | G*3 Em*3 | D*3 Bm*3 | A7*6 | D*3 Bm*3 | D*3 A7*3 | D*6'))
TURN = (tune('A4:3 | Bb4:3 | G4:3 | A4:3'), chords('Dm*3 | Gm*3 | A7*6'))

# world 1
CHANGES = (tune('Bb5 A5 G5 F5 | Eb5 D5 C5 Bb4 | Bb5 G5 A5 F5 | G5 Eb5 F5:2'), chords('Bb F Eb Bb | Cm Bb F Bb | Bb Eb F*2 | Eb*2 F*2'))
_D = 'Bb4 Bb4 C5:.5 Bb4:.5 A4:.5 G4:.5 | F4:3 F4 | G4 Bb4 Bb4 A4 | Bb4:2 Bb4:2 |'
_DC = 'Bb*2 F Eb | Bb*4 | Eb*2 Bb F | Bb*4 |'
_G = 'F5:1.5 Eb5:.5 D5:.5 Eb5:.5 F5:.5 D5:.5 | Eb5:1.5 D5:.5 C5:.5 D5:.5 Eb5:.5 C5:.5 | D5:1.5 C5:.5 Bb4:.5 C5:.5 D5:.5 Bb4:.5 | C5:1.5 Bb4:.5 A4:.5 Bb4:.5 C5:.5 A4:.5 | Bb4:1.5 A4:.5 G4:.5 A4:.5 Bb4:.5 G4:.5 | A4:1.5 G4:.5 F4 F4 | G4 Bb4 Bb4 A4 | Bb4:2 Bb4:2'
DING = (tune(_D + _D + _G), chords(_DC + _DC + 'Bb*4 | F*4 | Bb*2 Gm*2 | F*4 | Gm*2 Eb*2 | F*2 Bb*2 | Eb*2 Bb F | Bb*4'))
EMMAN = (tune('''r:3 G4 | Bb4 D5 D5 D5 | C5 Eb5 D5 C5 | Bb4:3 C5 | D5 Bb4 G4 Bb4 | C5 A4 G4 F4 | G4:3 C5
C5 G4 G4 A4 | Bb4:2 A4 G4 | F4:3 Bb4 | C5 D5 D5 D5 | C5 Eb5 D5 C5 | Bb4:3 F5 | F5:3 D5 | D5:3 D5 | C5 Eb5 D5 C5 | Bb4:3 C5 | D5 Bb4 G4 Bb4 | C5 A4 G4 F4 | G4:4'''),
         chords('''Gm*4 | Gm*4 | Cm*2 Gm F | Bb*3 F | Gm*4 | F*2 Cm F | Gm*3 F
Cm*3 F | Gm*2 F Cm | F*3 Bb | F Gm*3 | Cm*2 Gm F | Bb*4 | Bb*3 Gm | Gm*4 | Cm*2 Gm F | Bb*3 F | Gm*4 | F*2 Cm F | Gm*4'''))
_A = 'D5 D5 D5 F5 | F5:1.5 Eb5:.5 D5:2 | D5 C5 D5 F5 | D5:1.5 C5:.5 Bb4:2 |'
_AC = 'Bb*4 | F*2 Bb*2 | Bb F Bb*2 | Bb F Bb*2 |'
_GL = 'F5:2 G5:.5 F5:.5 Eb5:.5 D5:.5 | Eb5:2 F5:.5 Eb5:.5 D5:.5 C5:.5 | D5:2 Eb5:.5 D5:.5 C5:.5 Bb4:.5 | C5:1.5 F4:.5 F4:2 | Bb4 C5 D5 Eb5 |'
_GC = 'Bb*2 Gm*2 | Cm*2 F*2 | Bb*2 Eb*2 | F*4 | Bb F Bb Eb |'
ANGELS = (tune(_A + _A + _GL + 'D5:2 C5:2 |' + _GL + 'D5:2 C5:2 | Bb4:4'), chords(_AC + _AC + _GC + 'Bb*2 F*2 |' + _GC + 'Bb*2 F*2 | Bb*4'))
# world 2
FORGE = (tune('r:4 | r:4 | r:2 D4:.5 D4:.5 D4 | G4:2 D5:2'), chords('Em*4 | Em*4 | C*2 D*2 | G*2 D*2'))
KING = (tune('''G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2
D5 C5 B4 A4 | B4 A4 G4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | D4 D4 E4 F#4 | G4 G4 A4:2 | D5 C5 B4 A4 | G4:2 C5:2 | G4:4'''),
        chords('''G*3 D | G*2 D*2 | C G C D | G*4 | Em*3 D | Em*2 G*2 | C G C D | G*4
G C G D | G D Em*2 | C G C D | G*4 | G*2 C D | Em*2 D*2 | G C G D | Em*2 C*2 | G*4'''))
KINGS3 = (tune('''B4:2 A4 | G4:2 E4 | F#4 G4 F#4 | E4:3 | B4:2 A4 | G4:2 E4 | F#4 G4 F#4 | E4:3
G4:2 G4 | A4:2 A4 | B4:2 B4 | D5 C5 B4 | A4 B4 A4 | G4:2 F#4 | E4:3 | r:2 B4'''),
          chords('Em*3 | Em*3 | B7*3 | Em*3 | Em*3 | Em*3 | B7*3 | Em*3 | G*3 | D*3 | Em*3 | G Am G | Am G D | Em*2 B7 | Em*3 | B7*3'))
_N = 'B4 B4 B4 B4 | A4 A4 A4:2 | G4 G4 G4 G4 | B4:4 | E4 E4 E4 E4 | D4 D4 G4:2 |'
_NC = 'G*4 | D*4 | Em*4 | G*4 | C*4 | G*4 |'
NICK = (tune(_N + 'A4 G4 A4 B4 | A4:4 |' + _N + 'A4 G4 A4 B4 | G4:4'), chords(_NC + 'D G D G | D*4 |' + _NC + 'D G D7 G | G*4'))
# world 3: four notes round and round, and under them a line that goes down step by step
_B = 'Bb4 A4:.5 Bb4:.5 G4 |'
ICE = (tune(_B * 4), chords('Gm*12'))
_BC = 'Gm*3 | Gm7*3 | Eb*3 | Gm*3 |'
_O = 'G5 G5:.5 G5:.5 F5:.5 Eb5:.5 | D5 D5:.5 D5:.5 C5:.5 Bb4:.5 | C5 C5:.5 C5:.5 D5:.5 C5:.5 | G4 G4:.5 G4:.5 G4 |'
_OC = 'Gm*3 | Gm*3 | Cm*3 | Gm*3 |'
_R = 'D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 | C5 Bb4 A4 |'
BELLS = (tune(_B * 8 + _O * 2 + _R * 2 + _B * 4), chords(_BC * 2 + _OC * 2 + 'D*3 | D7*3 | D*3 | D7*3 |' + _BC))
GREEN = (tune('''r:2 G4 | Bb4:2 C5 | D5:1.5 Eb5:.5 D5 | C5:2 A4 | F4:1.5 G4:.5 A4 | Bb4:2 G4 | G4:1.5 F#4:.5 G4 | A4:2 F#4 | D4:2 G4
Bb4:2 C5 | D5:1.5 Eb5:.5 D5 | C5:2 A4 | F4:1.5 G4:.5 A4 | Bb4:1.5 A4:.5 G4 | F#4:1.5 E4:.5 F#4 | G4:3 | G4:3
F5:3 | F5:1.5 E5:.5 D5 | C5:2 A4 | F4:1.5 G4:.5 A4 | Bb4:2 G4 | G4:1.5 F#4:.5 G4 | A4:2 F#4 | D4:3
F5:3 | F5:1.5 E5:.5 D5 | C5:2 A4 | F4:1.5 G4:.5 A4 | Bb4:1.5 A4:.5 G4 | F#4:1.5 E4:.5 F#4 | G4:3'''),
         chords('''Gm*3 | Gm*3 | Gm*3 | F*3 | F*3 | Gm*3 | Eb*3 | D*3 | D*2 Gm | Gm*3 | Gm*3 | F*3 | F*3 | Gm*3 | D*3 | Gm*3 | Gm*3
Bb*3 | Bb*3 | F*3 | F*3 | Gm*3 | Eb*3 | D*3 | D*3 | Bb*3 | Bb*3 | F*3 | F*3 | Gm*3 | D*3 | Gm*3'''))
# world 4
DREAD = (tune('G4:2 D4:2 | Eb4:2 D4:2 | G4:2 Bb4:2 | A4:4'), chords('Gm*4 | Eb*2 D*2 | Gm*4 | D*4'))
FAITH_M = (tune('''r:3 G4 | G4:2 D4 G4 | A4:2 D4:2 | Bb4 A4 Bb4 C5 | Bb4:2 A4 G4 | G4:2 F4 Eb4 | F4 G4 A4 Bb4 | F4:2 Eb4:1.5 D4:.5 | D4:4
D5:2 C5 Bb4 | C5:2 Bb4:2 | A4 Bb4 G4 A4 | F#4:1.5 E4:.5 D4 G4 | G4 F#4 G4 A4 | G4:2 D4 Bb4 | Bb4 A4 Bb4 C5 | Bb4:2 A4 Bb4 | C5 Bb4 A4 G4 | F#4:2 G4 C5 | Bb4:2 A4:1.5 G4:.5 | G4:4'''),
           chords('''Gm*4 | Gm*4 | D*4 | Gm D Gm Cm | Gm*2 D Gm | Eb*2 Bb Cm | Bb Eb F Bb | Bb*2 Cm*2 | D*4
Gm*2 Cm Gm | Cm*2 Gm*2 | D Gm Cm D | D*3 Gm | Gm D Gm D | Gm*4 | Gm D Gm Cm | Gm*2 D Gm | Cm Gm D Gm | D*2 Gm Cm | Gm*2 D*2 | Gm*4'''))
FAITH = (tune('''r:3 G4 | G4:2 D4 G4 | A4:2 D4:2 | B4 A4 B4 C5 | B4:2 A4 G4 | G4:2 F#4 E4 | F#4 G4 A4 B4 | F#4:2 E4:1.5 D4:.5 | D4:4
D5:2 C5 B4 | C5:2 B4:2 | A4 B4 G4 A4 | F#4:1.5 E4:.5 D4 G4 | G4 F#4 G4 A4 | G4:2 D4 B4 | B4 A4 B4 C5 | B4:2 A4 B4 | C5 B4 A4 G4 | F#4:2 G4 C5 | B4:2 A4:1.5 G4:.5 | G4:4'''),
         chords('''G*4 | G*4 | D*4 | G D G C | G*2 D G | Em*2 Bm Em | D G D G | D*2 A7*2 | D*4
G*2 C G | D7*2 G*2 | D G Em D | D*3 G | G D G D | G*4 | G D G C | G*2 D G | C G D Em | D*2 G C | G*2 D7*2 | G*4'''))
HARK_M = (tune('''D4 G4 G4:1.5 F#4:.5 | G4 Bb4 Bb4 A4 | D5 D5 D5:1.5 C5:.5 | Bb4 A4 Bb4:2 | D4 G4 G4:1.5 F#4:.5 | G4 Bb4 Bb4 A4 | D5 A4 A4:1.5 G4:.5 | F4 Eb4 D4:2
D5 D5 D5 G4 | C5 Bb4 Bb4 A4 | D5 D5 D5 G4 | C5 Bb4 Bb4 A4 | Eb5 Eb5 Eb5 D5 | C5 Bb4 C5:2 | A4 Bb4:.5 C5:.5 D5:1.5 G4:.5 | G4 A4 Bb4:2
Eb5:1.5 Eb5:.5 Eb5 D5 | C5 Bb4 C5:2 | A4 Bb4:.5 C5:.5 D5:1.5 G4:.5 | G4 A4 G4:2'''),
          chords('''Gm*4 | Gm*3 D | Gm*4 | Gm D Gm*2 | Gm*4 | Gm*3 D | D*4 | Bb Cm Gm*2
Gm*4 | Cm Gm Gm D | Gm*4 | Cm Gm Gm D | Cm*3 Gm | Cm Gm Cm*2 | D Gm*3 | Cm D Gm*2 | Cm*3 Gm | Cm Gm Cm*2 | D Gm*3 | Cm D Gm*2'''))
HARK = (tune('''D4 G4 G4:1.5 F#4:.5 | G4 B4 B4 A4 | D5 D5 D5:1.5 C5:.5 | B4 A4 B4:2 | D4 G4 G4:1.5 F#4:.5 | G4 B4 B4 A4 | D5 A4 A4:1.5 G4:.5 | F#4 E4 D4:2
D5 D5 D5 G4 | C5 B4 B4 A4 | D5 D5 D5 G4 | C5 B4 B4 A4 | E5 E5 E5 D5 | C5 B4 C5:2 | A4 B4:.5 C5:.5 D5:1.5 G4:.5 | G4 A4 B4:2
E5:1.5 E5:.5 E5 D5 | C5 B4 C5:2 | A4 B4:.5 C5:.5 D5:1.5 G4:.5 | G4 A4 G4:2'''),
        chords('''G*4 | G*3 D | G*4 | G D G*2 | G*4 | G*3 D | D*4 | D A7 D*2
G*4 | C G G D | G*4 | C G G D | C*3 G | Am Em Am*2 | D G*3 | C D G*2 | C*3 G | Am Em Am*2 | D G*3 | C D G*2'''))
DUSK = (tune('G4:2 F4:2 | Eb4:2 D4:2'), chords('Eb*2 F*2 | Cm*2 D*2'))
_L = 'G4:3 | F4:3 | Eb4:3 | D4:3 |'
def shift(piece, k):
    mel, ch = piece
    return [(n if n is None else n + k, d) for n, d in mel], [((q + k) % 12, [(x + k) % 12 for x in pcs]) for q, pcs in ch]


# the bosses: everyone's favourites with the light gone out of them
DECK_M = (tune('''A4:1.5 G4:.5 F4 E4 | D4 E4 F4 D4 | E4:.5 F4:.5 G4:.5 E4:.5 F4:1.5 E4:.5 | D4 C#4 D4:2
A4:1.5 G4:.5 F4 E4 | D4 E4 F4 D4 | E4:.5 F4:.5 G4:.5 E4:.5 F4:1.5 E4:.5 | D4 C#4 D4:2
E4:1.5 F4:.5 G4 E4 | F4:1.5 G4:.5 A4 E4 | F4:.5 G4:.5 A4 Bb4:.5 C5:.5 D5 | C5 Bb4 A4:2
A4:1.5 G4:.5 F4 E4 | D4 E4 F4 D4 | Bb4:.5 Bb4:.5 Bb4:.5 Bb4:.5 A4:1.5 G4:.5 | F4 E4 D4:2'''),
          chords('''Dm*3 A | Dm*2 Bb Dm | A7*2 Dm*2 | Dm A7 Dm*2 | Dm*3 A | Dm*2 Bb Dm | A7*2 Dm*2 | Dm A7 Dm*2
A7*4 | Dm*3 A | Dm*2 Gm Dm | F Gm A*2 | Dm*3 A | Dm*2 Bb Dm | Gm*2 Dm*2 | Dm A7 Dm*2'''))
JOY_M = (tune('''D5:2 C5:1.5 Bb4:.5 | A4:3 G4 | F4:2 E4:2 | D4:3 A4 | Bb4:3 Bb4 | C5:3 C5 | D5:3 D5 | D5 C5 Bb4 A4 | A4:1.5 G4:.5 F4 D5 | D5 C5 Bb4 A4 | A4:1.5 G4:.5 F4 F4
F4 F4 F4 F4:.5 G4:.5 | A4:3 G4:.5 F4:.5 | E4 E4 E4 E4:.5 F4:.5 | G4:3 F4:.5 E4:.5 | D4 D5:2 Bb4 | A4:1.5 G4:.5 F4 G4 | F4:2 E4:2 | D4:4'''),
         chords('''Dm*2 F*2 | Dm*3 Gm | Dm*2 A7*2 | Dm*4 | Gm*4 | F*4 | Dm*4 | Dm F Gm Dm | Dm*4 | Dm F Gm Dm | Dm*4
Dm*4 | Dm*4 | A7*4 | A7*4 | Dm*3 Gm | Dm*3 Gm | Dm*2 A7*2 | Dm*4'''))
WISH_M = (tune('''G4 G4:.5 A4:.5 G4:.5 F4:.5 | Eb4 Eb4 Eb4 | A4 A4:.5 Bb4:.5 A4:.5 G4:.5 | F#4 D4 D4 | Bb4 Bb4:.5 C5:.5 Bb4:.5 A4:.5 | G4 Eb4 D4:.5 D4:.5 | Eb4 A4 F#4 | G4:2 D4
G4 G4 G4 | F#4:2 F#4 | G4 F4 Eb4 | D4:2 A4 | Bb4 A4 G4 | D5 D4 D4:.5 D4:.5 | Eb4 A4 F#4 | G4:2 D4'''),
          chords('''Gm*3 | Cm*3 | D7*3 | D*3 | Bb*3 | Eb*2 Gm | Cm D D7 | Gm*3 | Gm*3 | D*3 | Eb Bb Cm | D*3 | Gm D Gm | Gm*3 | Cm D D7 | Gm*3'''))
HAMMER = (tune('r:12'), chords('Gm*12'))
_DM = 'G4 G4 A4:.5 G4:.5 F4:.5 Eb4:.5 | D4:3 D4 | Eb4 G4 G4 F#4 | G4:2 G4:2 |'
_DMC = 'Gm*2 D Cm | Gm*4 | Cm*2 Gm D | Gm*4 |'
DING_M = (tune(_DM * 2 + 'D5:1.5 C5:.5 Bb4:.5 C5:.5 D5:.5 Bb4:.5 | C5:1.5 Bb4:.5 A4:.5 Bb4:.5 C5:.5 A4:.5 | Bb4:1.5 A4:.5 G4:.5 A4:.5 Bb4:.5 G4:.5 | A4:1.5 G4:.5 F#4:.5 G4:.5 A4:.5 F#4:.5 | G4:1.5 F4:.5 Eb4:.5 F4:.5 G4:.5 Eb4:.5 | F#4:1.5 E4:.5 D4 D4 | Eb4 G4 G4 F#4 | G4:2 G4:2'),
          chords(_DMC * 2 + 'Gm*4 | F*4 | Gm*2 Eb*2 | D*4 | Cm*2 Eb*2 | D*4 | Cm*2 Gm D | Gm*4'))
def again(*ps):
    return sum((m for m, _ in ps), []), sum((c for _, c in ps), [])


# the unopened present: a music box that won't stop
SUGAR = (tune('r:1 G5:.5 E5:.5 G5 F#5 | Eb5 E5 D5:.5 D5:.5 D5 | C#5:.5 C#5:.5 C#5 C5:.5 C5:.5 C5 | B4:.5 E5:.5 C5:.5 E5:.5 B4 r'),
         chords('Em*3 B7 | B7 Em Bm*2 | A7*2 Am*2 | Em Am B7*2'))
_NM = 'Bb4 Bb4 Bb4 Bb4 | A4 A4 A4:2 | G4 G4 G4 G4 | Bb4:4 | Eb4 Eb4 Eb4 Eb4 | D4 D4 G4:2 |'
_NMC = 'Gm*4 | D*4 | Eb*4 | Gm*4 | Cm*4 | Gm*4 |'
NICK_M = shift((tune(_NM + 'A4 G4 A4 Bb4 | A4:4 |' + _NM + 'A4 G4 A4 Bb4 | G4:4'), chords(_NMC + 'D Gm D Gm | D*4 |' + _NMC + 'D Gm D7 Gm | Gm*4')), -3)
# the great tree: it grows, darkens, and is lit
GROW = (tune('D4:3 | F4:3 | A4:3 | C#5:3'), chords('Dm*3 | Bb*3 | F*3 | A*3'))
_T = 'D4:.75 D4:.25 D4 E4 | F4:.75 F4:.25 F4:1.5 F4:.5 | E4:.5 F4:.5 G4 C#4 | E4 D4'
_TC = 'Dm*2 A | Dm*3 | A7*3 | A Dm*2 |'
TREE_M = (tune(_T + ' A4 | A4:.5 F4:.5 Bb4:1.5 A4:.5 | A4:.5 G4:.5 G4:1.5 G4:.5 | G4:.5 E4:.5 A4:1.5 G4:.5 | G4:.5 F4:.5 F4 A3 |' + _T + ' A3'),
          chords(_TC + 'Dm Gm*2 | Gm*3 | A7*3 | Dm*3 |' + _TC))
_T = 'D4:.75 D4:.25 D4 E4 | F#4:.75 F#4:.25 F#4:1.5 F#4:.5 | E4:.5 F#4:.5 G4 C#4 | E4 D4'
_TC = 'D*2 A | D*3 | A7*3 | A D*2 |'
TREE = (tune(_T + ' A4 | A4:.5 F#4:.5 B4:1.5 A4:.5 | A4:.5 G4:.5 G4:1.5 G4:.5 | G4:.5 E4:.5 A4:1.5 G4:.5 | G4:.5 F#4:.5 F#4 A3 |' + _T + ' A3'),
        chords(_TC + 'D G*2 | Em*3 | A7*3 | D*3 |' + _TC))
_F = 'D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 B4:.5 C#5:.5 | D5 C#5 B4 | A4:2 B4:.5 C#5:.5 | D5 C#5 B4 | A4 B4 C#5 | D5 A4 G4 | F#4:2 F#4:.5 E4:.5 |'
_FC = 'D*3 | D*2 G | D A G | D*2 G | Bm A G | D G A | D D A7 | D*3 |'
NOEL = (tune(_F * 2 + 'D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 D5:.5 C#5:.5 | B4:2 B4 | A4:3 | D5 C#5 B4 | A4 B4 C#5 | D5 A4 G4 | F#4:3'),
        chords(_FC * 2 + 'D*3 | D*3 | G*3 | D*3 | Bm A G | D G A | D D A7 | D*3'))
COUNTER = {'bells': _L * 2 + 'r:24 | r:12 |' + _L, 'bells2': _L * 2 + 'Bb4:3 | G4:3 | Eb4:3 | D4:3 |' * 2 + 'F#4:3 | A4:3 | D4:3 | F#4:3 |' + _L, 'bells3': _L * 2 + 'Bb4:3 | G4:3 | Eb4:3 | D4:3 |' * 2 + 'F#4:3 | A4:3 | D4:3 | F#4:3 |' + _L}
COUNTER['_bells'] = COUNTER['_bells3'] = COUNTER['bells3']

# name, (melody, chords), beats a bar, tempo at the start and end, how many players: 0 light .. 3 everyone, octave of the tune
PIECES = {'battle': [
    ('intro', INTRO, 4, 150, 150, 3), ('deck', DECK, 4, 152, 152, 1), ('deck2', DECK, 4, 152, 152, 3),
    ('wish', WISH, 3, 186, 186, 1), ('wish2', WISH, 3, 186, 186, 2),
    ('rest', REST, 4, 154, 154, 2), ('tojoy', TO_JOY, 4, 150, 140, 3), ('joy', JOY, 4, 148, 148, 3),
], 'midnight': [
    ('toll', TOLL, 3, 176, 176, 0), ('toll2', TOLL2, 3, 176, 176, 2), ('night', NIGHT, 3, 176, 176, 2),
    ('chime', CHIME, 3, 176, 176, 1), ('chime2', CHIME, 3, 176, 176, 3), ('night2', NIGHT, 3, 180, 180, 3),
    ('dawn', DAWN, 3, 158, 152, 3), ('turn', TURN, 3, 166, 176, 2),
], 'nave': [
    ('changes', CHANGES, 4, 172, 172, 2), ('ding', DING, 4, 172, 172, 1), ('ding2', DING, 4, 172, 172, 3),
    ('emman', EMMAN, 4, 160, 160, 2), ('angels', ANGELS, 4, 166, 166, 3),
], 'oven': [
    ('forge', FORGE, 4, 164, 164, 1), ('king', KING, 4, 164, 164, 1), ('king2', KING, 4, 164, 164, 3),
    ('kings3', KINGS3, 3, 180, 180, 1), ('kings4', KINGS3, 3, 180, 180, 2), ('nick', NICK, 4, 168, 168, 2), ('king5', KING, 4, 166, 166, 3),
], 'rink': [
    ('ice', ICE, 3, 184, 184, 0), ('bells', BELLS, 3, 184, 184, 1), ('bells2', BELLS, 3, 184, 184, 2),
    ('green', GREEN, 3, 172, 172, 2), ('bells3', BELLS, 3, 186, 186, 3),
], 'throne': [
    ('dread', DREAD, 4, 150, 150, 2), ('faithm', FAITH_M, 4, 152, 152, 2), ('harkm', HARK_M, 4, 156, 156, 3),
    ('faith', FAITH, 4, 150, 150, 1), ('hark', HARK, 4, 150, 150, 3), ('dusk', DUSK, 4, 146, 150, 2),
], 'warden': [
    ('toll', TOLL, 3, 176, 176, 0), ('_deck', DECK_M, 4, 168, 168, 2), ('_deck3', DECK_M, 4, 168, 168, 3), ('_chime', CHIME, 3, 180, 180, 1),
    ('_chime2', CHIME, 3, 180, 180, 2), ('_deck4', DECK_M, 4, 170, 170, 3),
], 'overlord': [
    ('_call', shift(DREAD, -5), 4, 160, 160, 3), ('_joy', JOY_M, 4, 162, 162, 2), ('_rest', shift(REST, -2), 4, 166, 166, 2), ('_joy3', JOY_M, 4, 162, 162, 3),
], 'golem': [
    ('_hammer', HAMMER, 3, 174, 174, 1), ('_wish', WISH_M, 3, 174, 174, 2), ('_wish3', WISH_M, 3, 174, 174, 3), ('_wishc', shift(WISH_M, 5), 3, 176, 176, 2),
    ('_wishc3', shift(WISH_M, 5), 3, 178, 178, 3), ('_wish4', WISH_M, 3, 178, 178, 3),
], 'duelist': [
    ('_rest1', REST, 4, 172, 172, 2), ('_green', shift(GREEN, -3), 3, 194, 194, 2), ('_rest3', REST, 4, 174, 174, 3),
], 'crystal': [
    ('_ice', ICE, 3, 184, 184, 0), ('_ding', DING_M, 4, 170, 170, 1), ('_ding3', DING_M, 4, 170, 170, 3), ('_emman', EMMAN, 4, 162, 162, 1), ('_ding4', DING_M, 4, 172, 172, 3),
], 'crown': [
    ('_kings', shift(KINGS3, 3), 3, 180, 180, 2), ('_kings3', shift(KINGS3, 3), 3, 180, 180, 3), ('_greeng', GREEN, 3, 180, 180, 2),
    ('_bells', BELLS, 3, 186, 186, 2), ('_kings4', shift(KINGS3, 3), 3, 180, 180, 3),
], 'origin': [
    ('_dread', DREAD, 4, 152, 152, 3), ('_emman3', EMMAN, 4, 154, 154, 3), ('_bells3', BELLS, 3, 186, 186, 3), ('_restg', shift(REST, 3), 4, 166, 166, 3),
    ('joyg', shift(JOY, 5), 4, 150, 150, 3), ('_dusk', DUSK, 4, 148, 152, 2),
], 'present': [
    ('_box', SUGAR, 4, 150, 150, 0), ('_box2', again(SUGAR, SUGAR), 4, 154, 154, 2), ('_saint', NICK_M, 4, 162, 162, 2), ('_saint3', NICK_M, 4, 162, 162, 3),
    ('_box1', again(shift(SUGAR, -7), SUGAR), 4, 154, 154, 1), ('_box3', again(shift(SUGAR, -7), SUGAR), 4, 156, 156, 3), ('saint', NICK, 4, 164, 164, 3), ('_box4', again(SUGAR, SUGAR), 4, 156, 156, 3),
], 'tree': [
    ('_grow', GROW, 3, 176, 176, 2), ('_tree', TREE_M, 3, 176, 176, 2), ('_tree3', TREE_M, 3, 176, 176, 3), ('_treeg', shift(TREE_M, 5), 3, 178, 178, 2), ('_tree4', TREE_M, 3, 178, 178, 3),
    ('noel', NOEL, 3, 170, 170, 2), ('_grow2', GROW, 3, 174, 176, 3), ('_treeg3', shift(TREE_M, 5), 3, 178, 178, 3), ('_tree5', TREE_M, 3, 178, 178, 3), ('tree', TREE, 3, 168, 168, 2), ('tree2', shift(TREE, 5), 3, 168, 168, 3),
]}
BOSSES = {'warden', 'overlord', 'golem', 'duelist', 'crystal', 'crown', 'origin', 'present', 'tree'}
PIECE = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in PIECES else 'battle'
SECTIONS = PIECES[PIECE]
BOSS = PIECE in BOSSES
CLOCK = PIECE in ('midnight', 'warden')  # a clock ticks under it and a deep bell strikes
DARK = {'rest', 'toll', 'toll2', 'night', 'night2', 'turn', 'emman', 'kings3', 'kings4', 'green', 'dread', 'faithm', 'harkm', 'dusk'}
EASY = PIECE != 'battle'  # running notes at half the speed
SPARK = {'deck', 'wish', 'wish2', 'chime', 'chime2', 'dawn', 'ding', 'king', 'nick', 'ice', 'bells', 'bells2', 'green', 'faith', '_chime', '_ice', '_ding', '_emman', '_greeng', '_bells', '_box2', '_box1', 'noel'}  # where the celesta runs along

# ---------------------------------------------------------------- the players: group -> name -> (program, pan, volume)
BAND = {
    'tune': {'violins': (48, 40, 112), 'trumpet': (56, 76, 104), 'trumpet2': (56, 86, 84), 'flute': (73, 54, 92), 'piccolo': (72, 58, 74), 'hornT': (60, 30, 96)},
    'bells': {'glock': (9, 34, 112), 'tubular': (14, 90, 104), 'celesta': (8, 28, 100), 'harp': (46, 22, 118)},
    'body': {'horns': (60, 36, 100), 'bones': (57, 88, 88), 'choir': (52, 64, 96), 'organ': (19, 64, 84), 'strings': (49, 74, 92), 'spicc': (48, 50, 96), 'trem': (44, 60, 84)},
    'low': {'cello': (42, 84, 104), 'bass': (43, 92, 112), 'tuba': (58, 80, 92), 'timpani': (47, 64, 118), 'taiko': (116, 64, 100)},
    'drums': {'kit': (48, 64, 110)},
}
MIX = {'tune': 0.0, 'bells': -4.0, 'body': -4.0, 'low': -1.0, 'drums': -7.0}  # dB of each group against the tune
if BOSS: MIX.update(low=2.5, drums=-5.0)  # weight
WIDTH = 0.8  # of the stereo picture; kept in so that a phone's single speaker loses nothing
parts = {g: {p: [] for p in ps} for g, ps in BAND.items()}
HOME = {p: g for g, ps in BAND.items() for p in ps}


def play(who, at, note, beats, vel, loose=0.008):
    at += random.uniform(-loose, loose)
    parts[HOME[who]][who].append((max(0, at), note, beats, int(max(1, min(127, vel + random.uniform(-5, 5))))))


def near(pcs, want, lo, hi):
    return min((n for n in range(lo, hi + 1) if n % 12 in pcs), key=lambda n: (abs(n - want), n))


def under(pcs, note):
    """the second voice: a chord note a third to a sixth below the tune"""
    return next((note - i for i in (3, 4, 5, 6, 7, 8, 9) if (note - i) % 12 in pcs), note - 12)


tempi, beat0, horn, bone = [], 0.0, 62, 53
for name, (mel, ch), bar, t0, t1, full in SECTIONS:
    n = len(ch)
    assert abs(sum(d for _, d in mel) - n) < 1e-6 and n % bar == 0, (name, sum(d for _, d in mel), n)
    for i in range(n):
        tempi.append((beat0 + i, t0 + (t1 - t0) * i / max(1, n - 1)))
    minor = name in DARK or name[0] == '_'
    # a second tune in long notes, low in the brass
    at = beat0
    for note, d in tune(COUNTER.get(name, '')):
        if note is not None:
            play('hornT', at, note, d * 0.98, 98 + 5 * full)
            if full >= 2: play('trumpet2', at, note, d * 0.95, 84 + 6 * full)
        at += d
    ring4 = name.strip('_')[:5] in ('ice', 'bells')  # the four notes belong to strings and bells, not to the brass
    # the tune
    at = beat0
    for note, d in mel:
        if note is not None:
            c = ch[int(at - beat0)][1]
            v = 92 + 6 * full + (6 if (at - beat0) % bar == 0 else 0)
            long = d * (0.95 if d >= 1 else 0.88)
            play('violins', at, note, long, v)
            if full >= 1: play('violins', at, note + 12, long, v - 6)
            if (full >= 2 or name == 'deck' and at - beat0 >= 32) and (not ring4 or full == 3): play('trumpet', at, note, d * 0.86, v - 2)
            if full >= 3 and not ring4: play('trumpet2', at, under(c, note), d * 0.84, v - 10)
            if full <= 2: play('flute', at, note + 12, long, v - 6)
            if full == 3 or name in ('wish2', 'king', 'nick'): play('piccolo', at, note + 12 if note > 74 else note + 24 - (12 if note > 72 else 0), d * 0.9, v - 14)
            if minor: play('hornT', at, note - 12, long, v + 2)
            if d >= 0.5: play('glock', at, note + 12, d, v - (6 if d >= 1 else 16))
        at += d
    # everyone else, beat by beat
    for i in range(n):
        at, (root, pcs), first = beat0 + i, ch[i], i % bar == 0
        new = first or ch[i] != ch[i - 1]
        run = 1
        while (i + run) % bar and i + run < n and ch[i + run] == ch[i]: run += 1
        if new:  # held chords, each voice moving as little as it can
            horn = near(pcs, horn if 57 <= horn <= 67 else 62, 55, 69)
            bone = near(pcs, bone if 48 <= bone <= 58 else 53, 46, 60)
            if full >= 1:
                play('horns', at, horn, run * 0.97, 70 + 8 * full); play('horns', at, near(pcs, horn + 4, horn + 2, horn + 9), run * 0.97, 66 + 8 * full)
                for k in (0, 1, 2): play('strings', at, near(pcs, 60 + 5 * k, 57 + 5 * k, 66 + 5 * k), run * 0.99, 66 + 7 * full)
            if full >= 2:
                play('bones', at, bone, run * 0.9, 70 + 8 * full); play('bones', at, near(pcs, bone + 5, bone + 3, bone + 9), run * 0.9, 68 + 8 * full)
                for k in (0, 1, 2, 3): play('choir', at, near(pcs, 58 + 5 * k, 55 + 5 * k, 64 + 5 * k), run * 0.98, 70 + 8 * full)
            if PIECE == 'nave' or name in ('faith', 'hark', 'dread', '_call', '_joy3', '_dread', '_emman3', 'joyg', '_grow', '_grow2'):  # the organ: the whole chord, and its root an octave down
                for k in (0, 1, 2): play('organ', at, near(pcs, 58 + 6 * k, 55 + 6 * k, 66 + 6 * k), run * 0.97, 74 + 7 * full)
                play('organ', at, 36 + root, run * 0.97, 72 + 7 * full)
            if minor or name == 'tojoy':
                for k in (0, 1): play('trem', at, near(pcs, 67 + 5 * k, 64, 78), run, 84)
        # the low end: root on the strong beats, the fifth in between, in short bows
        r = 36 + (root - 36) % 12
        r = r if r < 47 else r - 12
        fifth = next((r + k for k in (7, 6) if (r + k) % 12 in pcs), r)
        strong = first or bar == 4 and i % 4 == 2 or new
        lown = r if strong else fifth
        play('bass', at, lown - 12 if lown - 12 >= 28 else lown, 0.7, 88 + 6 * full)
        for h in (0, 0.5): play('cello', at + h, (lown if h == 0 else r + 12), 0.36, 80 + 7 * full - 10 * (h > 0))
        if full >= 2 and strong: play('tuba', at, lown, 0.8, 76 + 6 * full)
        if strong and (full >= 2 or first): play('timpani', at, 40 + (root - 40) % 12, 0.9, 74 + 11 * full)
        # running notes: spiccato strings in eighths, harp and celesta rippling through the chord in sixteenths
        tones = [x for x in range(60, 97) if x % 12 in pcs]
        for h in range(0, 4, 2 if EASY else 1):
            u = (i * 4 + h) // (2 if EASY else 1) % 16
            j = u if u < 8 else 16 - u
            if full >= 1: play('harp', at + h / 4, tones[min(j, len(tones) - 1)], 0.5, 72 + 6 * full + (8 if h == 0 else 0))
            if name in SPARK: play('celesta', at + h / 4, tones[min(j + 2, len(tones) - 1)], 0.4, 62 + 5 * full)
        for h in range(4 if minor and not EASY else 2):
            step = 0.25 if minor and not EASY else 0.5
            play('spicc', at + h * step, near(pcs, (67, 71, 64, 71)[(i + h) % 4], 60, 76), step * 0.62, 72 + 6 * full + (10 if h == 0 else 0))
        # bells at the head of each bar, percussion
        if first and (full >= 2 or i % (bar * 2) == 0): play('tubular', at, 60 + (root - 60) % 12, bar, 88 + 6 * full)
        if CLOCK and first:
            # the great bell, and the drum under it; from the second half on the drum answers on the last beat
            if name in ('toll', 'toll2', 'turn') or i % 6 == 0: play('tubular', at, 50, 3, 118); play('tubular', at, 38, 3, 104)
            if full: play('taiko', at, 45, 1, 96 + 8 * full)
        if CLOCK and full == 3 and i % 6 == 5: play('taiko', at, 50, 0.5, 92); play('taiko', at + 0.5, 50, 0.5, 100)
        kit = lambda h, k, v: play('kit', at + h, k, 0.4, v, 0.004)
        if PIECE == 'nave' and name in ('changes', 'ding2', 'angels') and i % 2 == 0: play('tubular', at, near(pcs, 74, 67, 79), 2, 92)
        if PIECE in ('oven', 'golem'):  # two hammers on one anvil: long, short-short
            if bar == 4:
                if i % 2 == 0: kit(0, 68, 96)
                else: kit(0, 67, 82); kit(0.5, 67, 90)
                if first and full: play('taiko', at, 45, 1, 92 + 8 * full)
                if i % 4 == 2: play('taiko', at, 48, 0.8, 84 + 6 * full)
            elif first: kit(0, 68, 88); BOSS or play('taiko', at, 45, 1, 90 + 8 * full)
        if BOSS:  # war drums that never let go; sleigh bells even here
            if not (CLOCK and first) and full:
                if first: play('taiko', at, 43, 1, 98 + 7 * full)
                elif i % bar >= 2: play('taiko', at, 48, 0.6, 82 + 7 * full)
                if i % bar == bar - 1: play('taiko', at + 0.5, 48, 0.5, 86 + 7 * full)
            if minor: kit(0, 83, 80); kit(0.5, 83, 58)
            if PIECE == 'origin' and first and i % (bar * 2) == 0: play('tubular', at, 43 if 'joy' not in name else 55, 4, 114)
        if PIECE == 'throne':  # a great bell every other bar, war drums where it is dark
            if first and i % 8 == 0: play('tubular', at, 43, 4, 116)
            if minor and i % 4 in (0, 2, 3): play('taiko', at, 43 if first else 48, 0.8, (98 if first else 84) + 6 * full)
            if minor and i % 4 == 3: play('taiko', at + 0.5, 48, 0.5, 86 + 6 * full)
            elif not minor and first: play('taiko', at, 43, 1, 88 + 8 * full)
        if PIECE == 'rink' and first and full >= 2: play('taiko', at, 43, 1, 88 + 7 * full)
        if CLOCK: kit(0, 76 if i % 2 == 0 else 77, 84 if full < 2 else 66)  # tick, tock
        if PIECE == 'battle' or name == 'dawn' or not CLOCK and not minor:
            for h in (0, 0.5): kit(h, 83, 92 if h == 0 else 70)  # sleigh bells
        if full >= 1: kit(0.5, 54, 52 + 8 * full)
        if first: kit(0, 35, 84 + 8 * full)
        if full >= 2:
            if bar == 4 and i % 2 == 1 or bar == 3 and i % 3: kit(0, 40, 62 + 6 * full)
            if minor and not EASY:
                kit(0.5, 40, 44); kit(0.75, 40, 52)
        if first: kit(0, 81, 74)
        if i == 0 and full >= 2 or first and full == 3 and i % (bar * 8) == 0: kit(0, 49, 100)
    # a roll and a harp sweep into the next section
    end = beat0 + n
    if name in ('toll', 'ice', '_ice', '_hammer'):
        beat0 += n
        continue
    for k in range(16):
        play('kit', end - 2 + k / 8, 40, 0.1, 34 + 3.6 * k, 0.003)
        play('timpani', end - 2 + k / 8, 40 + (ch[-1][0] - 40) % 12, 0.12, 50 + 3.4 * k, 0.003)
    sweep = [x for x in range(55, 100) if x % 12 in ch[-1][1]]
    for k, x in enumerate(sweep): play('harp', end - 1 + k / len(sweep), x, 0.6, 84)
    beat0 += n


# ---------------------------------------------------------------- to sound
def seconds(beats):
    t = 0.0
    for i, (b, bpm) in enumerate(tempi):
        e = tempi[i + 1][0] if i + 1 < len(tempi) else beats
        if beats <= b: break
        t += (min(beats, e) - b) * 60 / bpm
    return t


def render(group):
    m = mido.MidiFile(ticks_per_beat=TPB)
    head = mido.MidiTrack(); m.tracks.append(head); last = None; prev = 0
    for b, bpm in tempi:
        if bpm != last:
            head.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm), time=int(b * TPB) - prev)); prev = int(b * TPB); last = bpm
    for k, (who, (prog, pan, vol)) in enumerate(BAND[group].items()):
        c = 9 if who == 'kit' else k
        tr = mido.MidiTrack(); m.tracks.append(tr)
        ev = [(0, 0, mido.Message('program_change', channel=c, program=prog))] + [(0, 0, mido.Message('control_change', channel=c, control=a, value=v)) for a, v in ((7, vol), (10, pan), (91, 62), (93, 0))]
        for at, note, d, v in parts[group][who]:
            ev += [(int(at * TPB), 2, mido.Message('note_on', channel=c, note=note, velocity=v)), (int((at + d) * TPB), 1, mido.Message('note_off', channel=c, note=note))]
        t = 0
        for at, _, msg in sorted(ev, key=lambda e: (e[0], e[1])): tr.append(msg.copy(time=at - t)); t = at
    with tempfile.TemporaryDirectory() as d:
        m.save(d + '/a.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.35', '-r', str(SR), '-o', 'synth.reverb.room-size=0.72', '-o', 'synth.reverb.level=0.55', '-o', 'synth.reverb.width=0.8', '-o', 'synth.reverb.damp=0.25',
                        '-o', 'synth.polyphony=512', '-O', 'float', '-T', 'raw', '-F', d + '/a.raw', SF, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return np.fromfile(d + '/a.raw', np.float32).reshape(-1, 2).astype(np.float64)


if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    L = int(seconds(beat0) * SR)
    with ThreadPoolExecutor(3) as ex: stems = dict(zip(BAND, ex.map(render, BAND)))
    out = np.zeros((L, 2))
    ref = np.sqrt((stems['tune'][:L] ** 2).mean())
    for g, x in stems.items():
        k = 10 ** (MIX[g] / 20) * ref / np.sqrt((x[:L] ** 2).mean())
        print('%-6s gain %.2f width %.2f' % (g, k, np.sqrt(((x[:, 0] - x[:, 1]) ** 2).mean() / ((x[:, 0] + x[:, 1]) ** 2).mean())))
        out += k * x[:L]
        tail = x[L:2 * L] * k
        out[:len(tail)] += tail  # what still rings at the end goes over the beginning: the loop has no seam
    mid, side = out.mean(1), (out[:, 0] - out[:, 1]) / 2
    out = np.stack([mid + WIDTH * side, mid - WIDTH * side], 1)
    out *= 10 ** (-17.5 / 20) / np.sqrt((out ** 2).mean())
    out = np.tanh(out * 1.05) / 1.05
    print('length %.1f s, peak %.2f' % (L / SR, abs(out).max()))
    t = 0
    for name, (_, ch), *_ in SECTIONS: print('  %-6s %6.1f s' % (name, seconds(t))); t += len(ch)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', '2', '-i', '-', sys.argv[-1]], stdin=subprocess.PIPE)
    p.communicate(out.astype('<f8').tobytes())
