# Merge finished part folders into the main video. Copy into projects/<main>/ and run: python3 merge.py
# Reads "parts" from the main video.json (e.g. ["intro-m1", "intro-m2"]); a part counts only once it has a DONE file.
# Each part <prefix>-<g> provides scenes-<g>.tsx, narration.json, vo.json, public/vo/*.mp3, index.tsx (SCENES
# lines) and any extra "speech" entries in its video.json.
# The main folder keeps its own scenes in scenes-m0.tsx and its own narration in base-narration.json, where an
# entry {"id": "_parts"} marks where the parts go (e.g. after title + roadmap, before the drill + outro). Its
# index.tsx lists its own scenes, with a `  // parts` line and an `  // end parts` line where the parts' SCENES lines
# go (rerunning replaces what's between them).
import json, os, re, shutil
V = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(V)
cfg = json.load(open(f"{V}/video.json"))
base = json.load(open(f"{V}/base-narration.json"))
cut = [n["id"] for n in base].index("_parts")
head, tail = base[:cut], base[cut + 1:]
narr, lines, exports = list(head), [], ['export * from "./scenes-m0";']
vo = {e["id"]: e for e in json.load(open(f"{V}/vo.json"))} if os.path.exists(f"{V}/vo.json") else {}
os.makedirs(f"{V}/public/vo", exist_ok=True)
done = []
for part in cfg["parts"]:
    d, g = f"{R}/{part}", part.rsplit("-", 1)[1]
    if not os.path.exists(f"{d}/DONE"): continue
    done.append(part)
    shutil.copy(f"{d}/scenes-{g}.tsx", f"{V}/scenes-{g}.tsx")
    exports.append(f'export * from "./scenes-{g}";')
    narr += json.load(open(f"{d}/narration.json"))
    for e in json.load(open(f"{d}/vo.json")):
        vo[e["id"]] = e
        shutil.copy(f"{d}/public/vo/{e['id']}.mp3", f"{V}/public/vo/{e['id']}.mp3")
    for k, v in json.load(open(f"{d}/video.json")).get("speech", {}).items():
        cfg["speech"].setdefault(k, v)
    lines += [l.strip() for l in open(f"{d}/index.tsx").read().splitlines() if re.match(rf'\s*\{{ id: "{g}-', l)]
narr += tail
json.dump(narr, open(f"{V}/narration.json", "w"), indent=1, ensure_ascii=False)
json.dump([vo[n["id"]] for n in narr if n["id"] in vo], open(f"{V}/vo.json", "w"), indent=1)
json.dump(cfg, open(f"{V}/video.json", "w"), indent=2)
open(f"{V}/scenes.tsx", "w").write("\n".join(exports) + "\n")
idx = open(f"{V}/index.tsx").read()
idx = re.sub(r"(  // parts\n).*?(  // end parts\n)", lambda m: m.group(1) + "".join(f"  {l}\n" for l in lines) + m.group(2), idx, flags=re.S)
open(f"{V}/index.tsx", "w").write(idx)
print("merged:", done, "scenes:", len(narr), "seconds:", round(sum(vo[n["id"]]["dur"] for n in narr if n["id"] in vo)))
print("then: npm run tts <main> (for its own scenes) → check → stills → render → finish")
