# "Shift Work": the game's background music, an upbeat mine workers' stomp.
# Pure numpy synthesis (no samples, no licences): boot stomps, pickaxes ringing
# on the off-beat like a work gang, an oom-pah tuba, a plucked banjo and a
# whistled tune. 16 bars at 128 BPM, made to loop seamlessly.
#   python3 scripts/music/mine-song.py   ->  src/assets/music/mine-song.mp3
import numpy as np, wave, subprocess, os

SR = 32000
BPM = 128
BEAT = 60 / BPM
BARS = 16
LEN = int(SR * BEAT * 4 * BARS)
rng = np.random.default_rng(7)
out = np.zeros(LEN + SR * 2)

def hz(semi):  # semitones from A4
    return 440 * 2 ** (semi / 12)
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def f(name):  # 'D4' -> Hz
    n, o = name[:-1], int(name[-1])
    return hz(NOTE[n] - 9 + (o - 4) * 12)

def put(x, at, gain=1.0):
    i = int(at * SR)
    end = min(len(out), i + len(x))
    out[i:end] += x[: end - i] * gain

def lp(x, a):  # one-pole low-pass, a in 0..1 (higher = darker)
    y = np.empty_like(x); s = 0.0
    for k in range(len(x)):
        s = s * a + x[k] * (1 - a); y[k] = s
    return y

def lp_fast(x, a):
    # block one-pole using cumulative trick is not exact; use scipy-free IIR via loop on short sounds only
    return lp(x, a)

t_cache = {}
def tt(dur):
    n = int(SR * dur)
    return np.arange(n) / SR

# ---- Drums ----
def stomp():  # boot on a wooden floor: low thump + board knock
    t = tt(0.35)
    f0 = 95 * np.exp(-t / 0.05) + 48
    body = np.sin(2 * np.pi * np.cumsum(f0) / SR) * np.exp(-t / 0.12)
    knock = lp(rng.standard_normal(len(t)), 0.85) * np.exp(-t / 0.02) * 1.6
    return body * 1.1 + knock

def clank(pitch=1.0):  # pickaxe on rock / anvil: inharmonic metal ring
    t = tt(0.5)
    parts = [(1.0, 1.0, 0.18), (2.76, 0.6, 0.09), (5.4, 0.35, 0.05), (8.9, 0.2, 0.03)]
    x = sum(a * np.sin(2 * np.pi * 1180 * pitch * r * t) * np.exp(-t / d) for r, a, d in parts)
    hit = rng.standard_normal(len(t)) * np.exp(-t / 0.004) * 0.6
    return (x + hit) * 0.5

def shaker(acc=False):
    t = tt(0.07)
    n = rng.standard_normal(len(t))
    n = n - lp(n, 0.6)  # high-pass
    return n * np.exp(-t / (0.018 if not acc else 0.03)) * (0.5 if acc else 0.3)

def clap():
    t = tt(0.18)
    n = rng.standard_normal(len(t)); n = n - lp(n, 0.5)
    env = sum(np.exp(-np.maximum(t - d, 0) / 0.01) * (t >= d) for d in (0, 0.008, 0.017)) + np.exp(-t / 0.06) * 0.6
    return n * env * 0.35

# ---- Tuba (oom-pah bass) ----
def tuba(freq, dur):
    t = tt(dur)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5 * t)
    ph = 2 * np.pi * np.cumsum(freq * vib) / SR
    x = sum(np.sin(k * ph) / k ** 1.3 for k in range(1, 7))
    env = (1 - np.exp(-t / 0.02)) * np.exp(-t / (dur * 0.9))
    return x * env * 0.55

# ---- Banjo (Karplus-Strong pluck) ----
def pluck(freq, dur=0.6, bright=0.5):
    n = int(SR * dur)
    N = max(2, int(SR / freq))
    buf = rng.uniform(-1, 1, N)
    buf = lp(buf, 1 - bright)
    y = np.zeros(n)
    y[:N] = buf
    k = N
    while k < n:
        seg = y[k - N : min(k, n - N)] if k + N <= n else y[k - N : n - N]
        m = min(N, n - k)
        prev = y[k - N : k - N + m]
        prev2 = y[k - N - 1 : k - N - 1 + m] if k - N - 1 >= 0 else np.concatenate([[0], prev[:-1]])
        if len(prev2) < m: prev2 = np.concatenate([[0], prev[:-1]])
        y[k : k + m] = 0.996 * 0.5 * (prev + prev2)
        k += m
    t = np.arange(n) / SR
    return y * np.exp(-t / (dur * 0.6)) * 0.5

# ---- Whistle / tin-whistle lead ----
def whistle(freq, dur):
    t = tt(dur)
    vib = 1 + 0.008 * np.sin(2 * np.pi * 6.2 * t) * (1 - np.exp(-t / 0.15))
    ph = 2 * np.pi * np.cumsum(freq * vib) / SR
    x = np.sin(ph) + 0.12 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)
    breath = (rng.standard_normal(len(t)) - lp(rng.standard_normal(len(t)), 0.3)) * 0.03
    env = np.minimum(1, t / 0.025) * np.exp(-t / (dur * 2.5))
    rel = int(SR * 0.03)
    env[-rel:] *= np.linspace(1, 0, rel)
    return (x + breath) * env * 0.32

# ---- The song ----
CH = {'D': ['D3', 'F#3', 'A3'], 'G': ['G2', 'B2', 'D3'], 'A': ['A2', 'C#3', 'E3'], 'Bm': ['B2', 'D3', 'F#3'], 'A7': ['A2', 'C#3', 'G3']}
PROG = ['D', 'G', 'A', 'D', 'D', 'G', 'A7', 'D', 'Bm', 'G', 'D', 'A', 'Bm', 'G', 'A7', 'D']

def up(n, o):  # note name one octave up
    return n[:-1] + str(int(n[-1]) + o)

for bar, ch in enumerate(PROG):
    b0 = bar * 4 * BEAT
    root, third, fifth = CH[ch]
    # stomp on 1 and 3, a lighter one on the "and" of 4 for drive
    for beat in (0, 2):
        put(stomp(), b0 + beat * BEAT, 0.9)
    put(stomp(), b0 + 3.5 * BEAT, 0.45)
    # pickaxes ring on 2 and 4 with a clap, like a work gang swinging together
    for beat in (1, 3):
        put(clank(1.0 if beat == 1 else 0.94), b0 + beat * BEAT, 0.42)
        put(clap(), b0 + beat * BEAT, 0.8)
    # an extra pickaxe pickup at the end of every 4th bar
    if bar % 4 == 3:
        put(clank(1.12), b0 + 3.5 * BEAT, 0.3); put(clank(1.2), b0 + 3.75 * BEAT, 0.3)
    # shaker on every 8th, accent on the off-beats
    for e in range(8):
        put(shaker(e % 2 == 1), b0 + e * BEAT / 2, 1.0)
    # oom-pah: root on 1, fifth on 3, passing 8th at the end of the bar
    put(tuba(f(root) / 2, BEAT * 0.9), b0, 1.0)
    put(tuba(f(fifth) / 2, BEAT * 0.9), b0 + 2 * BEAT, 0.9)
    put(tuba(f(root) / 2 * 2 ** (2 / 12), BEAT * 0.45), b0 + 3.5 * BEAT, 0.6)
    # banjo: chord stabs on the off-beats plus a rolling arpeggio
    roll = [root, up(third, 1), up(fifth, 1), up(root, 1), up(fifth, 1), up(third, 1), up(root, 1), up(fifth, 1)]
    for e, n in enumerate(roll):
        put(pluck(f(n), 0.5, 0.65), b0 + e * BEAT / 2, 0.55 if e % 2 else 0.4)

# Whistled tune (D major), from bar 3; each entry is (note, beats)
A_PHRASE = [('A4', 1), ('D5', 0.5), ('E5', 0.5), ('F#5', 1), ('E5', 0.5), ('D5', 0.5),
            ('B4', 1), ('D5', 1), ('G5', 1), ('F#5', 1),
            ('E5', 0.5), ('F#5', 0.5), ('E5', 0.5), ('C#5', 0.5), ('A4', 1), ('E5', 1),
            ('D5', 1.5), ('A4', 0.5), ('D5', 2)]
B_PHRASE = [('F#5', 1), ('F#5', 0.5), ('E5', 0.5), ('D5', 1), ('B4', 1),
            ('G5', 1), ('F#5', 0.5), ('E5', 0.5), ('D5', 2),
            ('F#5', 0.5), ('A5', 0.5), ('A5', 1), ('F#5', 1), ('D5', 1),
            ('E5', 1), ('C#5', 1), ('A4', 2)]
END = [('F#5', 1), ('F#5', 0.5), ('E5', 0.5), ('D5', 1), ('B4', 1),
       ('G5', 1), ('F#5', 0.5), ('E5', 0.5), ('D5', 2),
       ('A4', 0.5), ('B4', 0.5), ('D5', 1), ('E5', 0.5), ('F#5', 0.5), ('E5', 1),
       ('D5', 3), ('A4', 1)]

def melody(phrase, start_bar):
    at = start_bar * 4 * BEAT
    for n, beats in phrase:
        put(whistle(f(n), beats * BEAT * 0.95), at, 1.0)
        at += beats * BEAT

melody(A_PHRASE, 0); melody(A_PHRASE, 4); melody(B_PHRASE, 8); melody(END, 12)

# Mix: a small room, then fold the tail back onto the start so the loop is seamless.
def room(x):
    y = x.copy()
    for d, g in [(0.031, 0.22), (0.047, 0.18), (0.067, 0.14), (0.089, 0.1), (0.113, 0.07)]:
        k = int(d * SR); y[k:] += x[:-k] * g
    return y
mix = room(out)
loop = mix[:LEN].copy()
tail = mix[LEN:]
loop[: len(tail)] += tail
# gentle bus compression (soft clip) and level
loop = np.tanh(loop / np.max(np.abs(loop)) * 1.6) / np.tanh(1.6) * 0.85

root = os.path.join(os.path.dirname(__file__), '..', '..')
wav = '/tmp/mine-song.wav'
w = wave.open(wav, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((loop * 32767).astype(np.int16).tobytes()); w.close()
os.makedirs(os.path.join(root, 'src/assets/music'), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(root, 'src/assets/music/mine-song.mp3')], check=True)
print('seconds', LEN / SR)
