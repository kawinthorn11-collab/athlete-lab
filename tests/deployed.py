"""Verify the public Pages build, with GET requests restricted to tracked web assets."""

from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from subprocess import check_output
from urllib.request import urlopen

domain = Path("docs/CNAME")
url = f"https://{domain.read_text().strip()}/" if domain.exists() else "https://kawinthorn11-collab.github.io/athlete-lab/"


def verify(path):
    file = path.relative_to("docs").as_posix()
    src = url + ("" if file == "index.html" else file)
    with urlopen(src, timeout=75) as response:
        assert response.status == 200 and response.url == src
        data = response.read()
        assert sha256(data).digest() == sha256(path.read_bytes()).digest(), file
        print("match", file, response.getheader("Content-Type"), len(data), flush=True)
        return len(data)


paths = [
    Path(name)
    for name in check_output(["git", "ls-files", "docs/"], text=True).splitlines()
    if name not in ("docs/.nojekyll", "docs/CNAME")
]
assert Path("docs/index.html") in paths and Path("docs/coach.json") in paths
with ThreadPoolExecutor(max_workers=4) as pool:
    total = sum(pool.map(verify, paths))
print("PASS", len(paths), "published files, bytes:", total)
