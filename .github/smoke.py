import subprocess, pathlib, pexpect, secrets, sys
import http.cookiejar, urllib.request, urllib.parse, json, re
password = secrets.token_urlsafe(24)
command = next(l for l in pathlib.Path("README.md").read_text().splitlines() if l.startswith("bash -c "))
p = pexpect.spawn("/bin/bash", ["-c", command], encoding="utf-8", codec_errors="replace", timeout=2100, dimensions=(40,160))
p.logfile_read = sys.stdout
p.expect("Enter", timeout=180)
domain = "support.example.org" if "--tls" in sys.argv else ""
url = "https://" + domain if domain else "http://127.0.0.1:8080"
p.sendline(domain)
for question, value in [("Provider","Test"),("Organization","TestOrg"),("Owner name","Owner"),("Owner email","owner@example.invalid"),("Owner password",password),("Have you verified","yes")]:
    p.expect(question,timeout=2100 if question=="Provider" else 60)
    if domain and question == "Provider":
        subprocess.run(["sudo","bash","acme.sh"],check=True)
    if value == password: p.logfile_read = None
    p.sendline(value)
    if value == "yes": p.logfile_read = sys.stdout
p.expect_exact("Ready: "+url,timeout=330)
p.expect(pexpect.EOF)
p.close()
assert p.exitstatus == 0

cookies = http.cookiejar.CookieJar()
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cookies))
def page(response):
    body = response.read().decode()
    return json.loads(re.search(r'<script [^>]*data-page="app"[^>]*>(.*?)</script>',body,re.S)[1])
assert page(client.open(url))["component"] == "Login"
if domain: assert all(c.secure for c in cookies)
csrf = urllib.parse.unquote(next(c.value for c in cookies if c.name == "XSRF-TOKEN"))
req = urllib.request.Request(url+"/login", json.dumps(dict(email="owner@example.invalid", password=password)).encode(), {"Content-Type":"application/json","X-XSRF-TOKEN":csrf,"Origin":url,"Referer":url+"/"})
workspace = page(client.open(req))
assert workspace["component"] == "Workspace"
assert json.loads(workspace["props"]["live"])["organizations"][0]["name"] == "TestOrg"
print("Owner login and organization verified.")

