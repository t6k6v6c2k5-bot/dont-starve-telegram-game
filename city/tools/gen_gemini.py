"""Generate sprite sheets from assets/PROMPTS_KRYVYI_RIH.md with the Gemini image API.

Usage: GEMINI_KEY_FILE=/path/to/key python3 tools/gen_gemini.py 22 21 18 ...  [--model gemini-3.1-flash-image] [--ref assets/raw/02_houses.jpg]
Writes assets/raw/<name>.png (the name comes from the prompt's heading). The key is read from a file, never from the repo.
"""
import argparse, base64, json, os, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROMPTS = ROOT / "assets" / "PROMPTS_KRYVYI_RIH.md"
RAW = ROOT / "assets" / "raw"
API = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"


def prompts():
    text = PROMPTS.read_text()
    out = {}
    for m in re.finditer(r"^## (\S+)\.png.*?\n```\n(.*?)\n```", text, re.S | re.M):
        name, body = m.group(1), m.group(2).strip()
        out[name.split("_")[0]] = (name, body)
    neg = re.search(r"## Negative.*?```\n(.*?)\n```", text, re.S)
    return out, neg.group(1).strip() if neg else ""


def generate(model, prompt, ref=None, aspect="16:9"):
    parts = [{"text": prompt}]
    if ref:
        mime = "image/png" if ref.suffix == ".png" else "image/jpeg"
        parts.insert(0, {"inline_data": {"mime_type": mime, "data": base64.b64encode(ref.read_bytes()).decode()}})
        parts.insert(1, {"text": "Match the pixel-art style, outline weight and palette of this reference image, but draw only the new content described below."})
    body = {"contents": [{"parts": parts}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect}}}
    key = Path(os.environ["GEMINI_KEY_FILE"]).read_text().strip()
    req = urllib.request.Request(API.format(model), data=json.dumps(body).encode(),
                                 headers={"content-type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(req, timeout=300) as r:
        d = json.load(r)
    for c in d.get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            data = p.get("inlineData") or p.get("inline_data")
            if data:
                return base64.b64decode(data["data"])
    raise RuntimeError("no image in response: " + json.dumps(d)[:600])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--model", default="gemini-3.1-flash-image")
    ap.add_argument("--ref")
    ap.add_argument("--aspect", default="16:9")
    a = ap.parse_args()
    P, neg = prompts()
    for i in a.ids:
        name, body = P[i]
        prompt = body + ("\nAvoid: " + neg if neg else "")
        img = generate(a.model, prompt, Path(a.ref) if a.ref else None, a.aspect)
        out = RAW / (name + ".png")
        out.write_bytes(img)
        print("saved", out, len(img), flush=True)


if __name__ == "__main__":
    main()
