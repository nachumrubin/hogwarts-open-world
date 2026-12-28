"""Record every line in lines.json with an open speech model (Kokoro-82M, Apache 2.0).

  python3 tools/voices/speak.py MODEL.onnx VOICES_FOLDER WORK_FOLDER [person ...]

Needs kokoro-onnx and soundfile. pack.py then turns the recordings into game files.
"""
import json, sys, os
import numpy as np, onnxruntime as ort, soundfile as sf
from kokoro_onnx.tokenizer import Tokenizer
model, voices, work, *only = sys.argv[1:]; here = os.path.dirname(os.path.abspath(__file__))
opt = ort.SessionOptions(); opt.intra_op_num_threads = 2; net = ort.InferenceSession(model, opt, providers=["CPUExecutionProvider"]); tok = Tokenizer(); os.makedirs(work, exist_ok=True)
names = [i.name for i in net.get_inputs()]
for who, spec in json.load(open(here + "/lines.json")).items():
    if only and who not in only: continue
    bank = np.fromfile(f"{voices}/{spec['voice']}.bin", "<f4").reshape(-1, 1, 256); lang = "en-gb" if spec["voice"][0] == "b" else "en-us"
    for kind, lines in spec.items():
        if not isinstance(lines, list): continue
        for i, text in enumerate(lines):
            ids = tok.tokenize(tok.phonemize(text, lang)); feed = {names[0]: np.array([[0, *ids, 0]], np.int64), names[1]: bank[len(ids)], names[2]: np.array([spec["speed"]], np.float32)}
            sf.write(f"{work}/{who}.{kind}.{i}.wav", np.asarray(net.run(None, feed)[0]).ravel(), 24000)
    print(who, flush=True)
