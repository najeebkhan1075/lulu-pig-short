# Lulu the Pig picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.735 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.94, 2: 8.299, 3: 12.134, 4: 15.237, 5: 17.162, 6: 20.789, 7: 22.635, 8: 24.325, 9: 25.334, 10: 27.599, 11: 30.362, 12: 33.936, 13: 37.091, 14: 38.493, 15: 41.203, 16: 45.326, 17: 49.188, 18: 52.134, 19: 53.274, 20: 55.932, 21: 57.647, 22: 62.032, 23: 64.062}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting near Lake Erie
SETTING_END = SENT[3]                    # temporary guest
HOOP = SENT[2]
SLIP = 8.90                              # Jack fishing / Bear + Lulu
BURST = 25.334                           # Luckily, Lulu understood
BURST_SENT = 27.599                      # Unluckily, 150 pounds
BLAST = 47.30                            # driver stopped
WALL = 37.39                             # cars swerved
GALLONS = 21.36                          # alarm clock thrown
WAVE = 35.05                             # walked into the road
TEA = 23.00                              # Bear barked
WAKE = SENT[21]                          # ASPCA award
SNAP = 18.34                             # heart attack, soft thud then quiet
DIED2 = SENT[19]
LUCKILY = SENT[9]
UNLUCKY = SENT[10]
VAT = 30.54                              # squeezed through dog door
HOOPS = SENT[15]
STRAIN = 42.56                           # traffic cone analogy
BALLOON = 52.81                          # ambulance called
POP = 56.36                              # survived heart surgery
AFTER = SENT[21]                         # ASPCA hero award
CENTURY = SENT[22]
THEATRE = SENT[22]                       # temporary guest callback
STILL = SENT[22]
END = DUR

# music dropout: silent through the heart attack / alarm clock /
# barking / nobody came, returning on Luckily. Respectful.
QUAKE = 18.34                            # heart attack (music dead stop, respectful)
DROPOUT_START = QUAKE
RETURN = SENT[9]                         # Luckily, Lulu understood
CRASH = SNAP
BOWL_ANALOGY = SENT[15]                  # traffic cone analogy
LAKE = SENT[22]                          # callback

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
