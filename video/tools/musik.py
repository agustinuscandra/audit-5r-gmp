"""Musik latar instrumental (dibuat sendiri, bebas royalti).
Pad lembut + arpeggio petik + bass, 100 BPM, progresi Cmaj7 – Am7 – Fmaj7 – G6.
Jalankan: python3 tools/musik.py  ->  public/audio/musik.wav
"""
import wave, numpy as np

SR, BPM, DUR = 44100, 100, 62.0
beat = 60 / BPM
n = int(SR * DUR)
t = np.arange(n) / SR
L = np.zeros(n); R = np.zeros(n)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = [[48, 55, 59, 64, 67], [45, 52, 55, 60, 64], [41, 48, 52, 57, 64], [43, 50, 55, 59, 64]]  # Cmaj7 Am7 Fmaj7 G6
chord_len = 8 * beat

def env_adsr(length, a, r):
    e = np.ones(length)
    ai, ri = int(a * SR), int(r * SR)
    e[:ai] = np.linspace(0, 1, ai) ** 2
    e[-ri:] *= np.linspace(1, 0, ri) ** 2
    return e

def add(sig, start, gain_l, gain_r):
    i = int(start * SR); j = min(n, i + len(sig))
    if i >= n: return
    L[i:j] += sig[: j - i] * gain_l; R[i:j] += sig[: j - i] * gain_r

k = 0
while k * chord_len < DUR:
    ch = CH[k % 4]; s = k * chord_len
    ln = int((chord_len + 1.5) * SR); tt = np.arange(ln) / SR
    # Pad: tiap nada 3 osilator sedikit detune, kiri/kanan berbeda
    for m in ch[1:]:
        f = hz(m)
        sl = sum(np.sin(2 * np.pi * f * (1 + d) * tt) for d in (-0.003, 0, 0.002))
        sr_ = sum(np.sin(2 * np.pi * f * (1 + d) * tt) for d in (-0.002, 0, 0.003))
        e = env_adsr(ln, 1.2, 1.6)
        add(sl * e * 0.018, s, 1, 0); add(sr_ * e * 0.018, s, 0, 1)
    # Bass: akar akord, setiap 2 ketuk
    for b in range(4):
        f = hz(ch[0] - 12); bl = int(2 * beat * SR); bt = np.arange(bl) / SR
        sig = (np.sin(2 * np.pi * f * bt) + 0.3 * np.sin(4 * np.pi * f * bt)) * np.exp(-bt * 2.2) * env_adsr(bl, 0.01, 0.2)
        add(sig * 0.10, s + b * 2 * beat, 1, 1)
    # Arpeggio petik (seperdelapan), pola naik-turun
    pola = [1, 2, 3, 4, 3, 2, 1, 2] * 2
    for q, idx in enumerate(pola):
        f = hz(ch[idx] + 12); pl = int(0.9 * SR); pt = np.arange(pl) / SR
        sig = (np.sin(2 * np.pi * f * pt) + 0.25 * np.sin(4 * np.pi * f * pt) + 0.08 * np.sin(6 * np.pi * f * pt)) * np.exp(-pt * 5.5)
        sig *= env_adsr(pl, 0.004, 0.1)
        pan = 0.5 + 0.3 * np.sin(q / 3)
        add(sig * 0.045, s + q * beat / 2, 1 - pan + 0.5, pan + 0.5)
    k += 1

# Gema sederhana (dua ketukan bertingkat) dan fade in / fade out
for d, g in ((0.36, 0.25), (0.72, 0.12)):
    off = int(d * SR)
    L[off:] += R[:-off] * g; R[off:] += L[:-off] * g
fade = np.ones(n)
fade[: int(2 * SR)] = np.linspace(0, 1, int(2 * SR))
fade[-int(4 * SR):] = np.linspace(1, 0, int(4 * SR))
L *= fade; R *= fade
peak = max(np.abs(L).max(), np.abs(R).max())
st = (np.stack([L, R], 1) / peak * 0.8 * 32767).astype(np.int16)
with wave.open("public/audio/musik.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print("ok", DUR, "detik")
