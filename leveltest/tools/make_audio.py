# 듣기 문제 소리 파일(audio/*.mp3) 만들기 - Kokoro 음성(Apache-2.0)
# 준비: pip install kokoro-onnx soundfile, 모델 kokoro-v1.0.onnx / voices-v1.0.bin
# 사용법: python make_audio.py lsn.json model.onnx voices.bin audio_folder
# lsn.json = [{id, lv, say:[{who:'A'|'B', t:'...'}]}]
import sys, json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

VOICE = {'A': 'af_heart', 'B': 'am_michael'}   # A=여자 목소리, B=남자 목소리

def main(src, model, voices, outdir):
    k = Kokoro(model, voices)
    for it in json.load(open(src, encoding='utf-8')):
        speed = 0.85 if it['lv'] <= 2 else 0.92
        parts, sr = [], 24000
        for i, ln in enumerate(it['say']):
            a, sr = k.create(ln['t'], voice=VOICE.get(ln['who'], 'af_heart'), speed=speed, lang='en-us')
            if i:
                parts.append(np.zeros(int(sr * 0.6), dtype=np.float32))
            parts.append(a.astype(np.float32))
        pad = np.zeros(int(sr * 0.25), dtype=np.float32)
        audio = np.concatenate([pad] + parts + [pad])
        wav = f"{outdir}/{it['id']}.wav"
        sf.write(wav, audio, sr)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '64k', f"{outdir}/{it['id']}.mp3"], check=True)
        subprocess.run(['rm', wav])
        print(it['id'], round(len(audio) / sr, 1), 's')

if __name__ == '__main__':
    main(*sys.argv[1:5])
