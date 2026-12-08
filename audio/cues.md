# Lulu the Pig - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,205,072 samples = 66.772 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.5 LU, max momentary -8.9 LUFS, max short-term -12.5 LUFS
- Stems: voice -13.8 LUFS, music -24.9 LUFS, sfx -32.6 LUFS (voice gain +6.40 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 6.01 dB, active (>0.1 dB) on 15.72 % of samples, >0.5 dB on 6.55 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         2.5 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.4 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-3.94 | -12.3 | -21.9 | -36.2 | -21.8 | 9.4 | 8.7 | 4.2 |
| setting | 3.94-12.13 | -13.3 | -23.8 | -30.4 | -23.0 | 9.7 | 8.7 | 3.8 |
| action | 12.13-18.34 | -13.5 | -23.5 | -43.0 | -23.4 | 9.9 | 9.4 | 2.9 |
| burst (dropout) | 18.34-25.33 | -13.9 | -46.7 | -29.9 | -29.9 | 16.0 | 16.5 | 10.6 |
| return | 25.33-41.20 | -13.9 | -25.9 | -34.6 | -25.3 | 11.5 | 11.6 | 6.1 |
| bowl | 41.20-57.65 | -14.4 | -26.0 | -35.1 | -25.8 | 11.4 | 11.6 | 6.4 |
| consequence | 57.65-62.03 | -14.7 | -25.2 | -35.2 | -24.8 | 10.1 | 9.3 | 4.8 |
| callback | 62.03-66.77 | -14.9 | -26.0 | -37.9 | -25.8 | 10.8 | 11.2 | 4.4 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -11.3, setting -8.9, action -9.1, return -9.0, bowl -10.4, consequence -9.1, callback -12.2, dropout -9.1.

Rides (music only, dB): 3.55-4.05 s -3.0, 53.40-53.85 s -4.0, 66.10-66.60 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'thirty-three men climbed out.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under eighteen safe dives, routine |
| 12.45 | 374 | action march: temporary guest becomes family (theme repeats) |
| 17.40 | 522 | action: snare roll crescendo into the dead stop on the heart attack |
| 18.34 | 550 | DEAD STOP on the heart attack - music silent through alarm/barking/nobody, respectful |
| 25.40 | 762 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes as Lulu squeezes out and plays dead |
| 41.30 | 1239 | analogy: music-box theme A1 over the furry traffic cone analogy |
| 45.40 | 1362 | driver stops and follows: march returns, 6 whistlers, theme A1-A4 |
| 53.85 | 1616 | DEAD STOP on fifteen minutes - held breath |
| 55.95 | 1678 | survived + ASPCA award: warm pad returns |
| 62.10 | 1863 | callback: temporary guest family, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 66.35 | 1990 | final Bb chord on back to life, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.8 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | camp air: breeze, gulls, lake water (hook-setting) | -29 | -29.0 | -42.8 | +0.00 |
| 2 | 1.090 | 32.7 | bell_knock | car brakes to a stop before Lulu (hook) | -8 | -14.0 | -27.8 | +0.00 |
| 3 | 3.940 | 118.2 | family_murmur | lake murmur + gulls near Lake Erie | -10 | -16.0 | -30.0 | +0.00 |
| 4 | 8.900 | 267.0 | warning_clank | fishing dock clank + rigging rattle | -7 | -13.0 | -26.8 | +0.00 |
| 5 | 18.340 | 550.2 | amb_blast (bed, integrated) | quiet interior bed (heart attack, gentle, respectful) | -18 | -18.0 | -31.8 | +0.00 |
| 6 | 18.340 | 550.2 | impact_boom | heart attack moment: soft thud, then quiet | -12 | -18.0 | -31.8 | +0.00 |
| 7 | 21.360 | 640.8 | doors_smash | alarm clock thrown: glassy clatter (no voices) | -5 | -11.0 | -24.8 | +0.00 |
| 8 | 23.000 | 690.0 | cat_bell | Bear barking, far room bell (gentle) | -16 | -22.0 | -35.8 | +0.20 |
| 9 | 25.334 | 760.0 | amb_farm2 (bed, integrated) | warm camp air returns (dog door-road-cone-award-callback) | -30 | -30.0 | -43.8 | +0.00 |
| 10 | 25.334 | 760.0 | release_clank | Lulu decides: collar/tag clink + determined shuffle | -10 | -16.0 | -29.8 | +0.00 |
| 11 | 30.540 | 916.2 | squeeze_creak | dog-door squeeze creak | -9 | -15.0 | -28.8 | +0.00 |
| 12 | 35.050 | 1051.5 | fall_whistle | Lulu walks into road: whoosh + trotter taps | -6 | -12.0 | -25.8 | +0.00 |
| 13 | 37.390 | 1121.7 | house_wreck | cars swerve: whoosh + soft thud (gentle) | -5 | -11.0 | -24.8 | +0.00 |
| 14 | 42.560 | 1276.8 | hands_strain | traffic cone analogy: soft whoosh + creak | -10 | -16.0 | -29.8 | +0.00 |
| 15 | 47.300 | 1419.0 | exploded_hit | driver stops: brake squeal + door clink | -6 | -12.0 | -25.8 | +0.00 |
| 16 | 52.810 | 1584.3 | empty_swell | ambulance swell as help arrives | -10 | -16.0 | -29.8 | +0.00 |
| 17 | 56.360 | 1690.8 | empty_pop | survived surgery: pop + relief | -5 | -11.0 | -24.8 | +0.00 |
| 18 | 57.647 | 1729.4 | chickens_gone | award audience murmur, Lulu honoured | -13 | -19.0 | -33.1 | +0.00 |
| 19 | 57.647 | 1729.4 | survived_clank | medal honoured: quiet brass clanks | -11 | -17.0 | -30.8 | +0.00 |
| 20 | 62.032 | 1861.0 | crater_steps | quiet steps as family callback | -16 | -22.0 | -35.8 | +0.00 |
| 21 | 62.832 | 1885.0 | theatre_step | quiet step 2/3 at trailer | -16 | -22.0 | -35.8 | +0.20 |
| 22 | 63.632 | 1909.0 | theatre_step | quiet step 3/3 at trailer | -16 | -22.0 | -35.8 | +0.00 |
| 23 | 65.872 | 1976.2 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.8 | +0.30 |
