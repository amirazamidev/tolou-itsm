import subprocess, pathlib, pexpect, secrets, sys
import http.cookiejar, urllib.request, urllib.parse, json, re
password = secrets.token_urlsafe(24)
command = next(l for l in pathlib.Path("README.md").read_text().splitlines() if l.startswith("bash -c "))
upgrade = "--upgrade" in sys.argv
new_command = command
if upgrade:
    command = command.replace("v0.1.4", "v0.1.3")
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


if upgrade:
    subprocess.run(["bash","-c",new_command+" -- --upgrade"],check=True)
    workspace = page(client.open(url))
    assert json.loads(workspace["props"]["live"])["organizations"][0]["name"] == "TestOrg"
    print("Existing owner, session and organization preserved.")
if "directory" in json.loads(workspace["props"]["live"]):
    def save(kind, org, name, **kwargs):
        data = dict(kind=kind, organization=org, name=name, contact="", phone="", email="", password="", verified=False)
        data.update(kwargs)
        token = urllib.parse.unquote(next(c.value for c in cookies if c.name=="XSRF-TOKEN"))
        req = urllib.request.Request(url+"/directory",json.dumps(data).encode(),{"Content-Type":"application/json","X-XSRF-TOKEN":token,"Accept":"application/json","Origin":url,"Referer":url+"/"})
        assert json.load(client.open(req))["saved"]
    def live():
        return json.loads(page(client.open(url))["props"]["live"])
    base = live()["organizations"][0]["id"]
    save("customer",base,"Customer A",contact="Manager")
    org = next(o["id"] for o in live()["organizations"] if o["name"]=="Customer A")
    save("profile",org,"Customer A",phone="+12025550123")
    save("technician",org,"Test Technician",email="tech@example.invalid",password=secrets.token_urlsafe(24),verified=True)
    info = live()
    assert info["directory"][org]["phone"]=="+12025550123"
    assert any(m["role"]=="technician" for o in info["organizations"] if o["id"]==org for m in o["access"]["members"])
    assert any(a["org"] == org for a in info["agents"]) and info["visits"] == []
    print("Customer, phone and technician saved and reloaded.")
else:
    raise RuntimeError("Directory migration missing")

def write(path, data):
    token = urllib.parse.unquote(next(c.value for c in cookies if c.name=="XSRF-TOKEN"))
    req = urllib.request.Request(url+path,json.dumps(data).encode(),{"Content-Type":"application/json","X-XSRF-TOKEN":token,"Origin":url,"Referer":url+"/"})
    return client.open(req)
write("/records",dict(organization=org,kind="tickets",title="Test repair")).read()
ticket = next(t["id"] for t in live()["tickets"] if t["org"] == org)
def operation(kind, **fields):
    req = dict(organization=org,kind=kind,payload=json.dumps(dict(ticket=ticket,**fields)))
    assert json.load(write("/operations",req))["saved"]
operation("visit",tech=info["agents"][0]["id"],scheduled="2027-01-03T10:00:00Z",place="Customer office")
visit = live()["visits"][0]
assert visit["ticket"] == ticket
operation("finish",id=visit["id"],report="Repaired")
assert live()["visits"][0]["report"] == "Repaired"
operation("state",state="resolved",priority="normal")
assert live()["ops"]["clocks"][ticket]["state"]=="resolved"
print("Field assignment, completion and ticket resolution verified.")

def customer_session(address):
    passwd=secrets.token_urlsafe(24)
    save("requester",org,"Requester",email=address,password=passwd,verified=True)
    jar=http.cookiejar.CookieJar()
    person=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    def send(path,data):
        token=urllib.parse.unquote(next(c.value for c in jar if c.name=="XSRF-TOKEN"))
        req=urllib.request.Request(url+path,json.dumps(data).encode(),{"Content-Type":"application/json","X-XSRF-TOKEN":token,"Origin":url,"Referer":url+"/"})
        return person.open(req)
    person.open(url).read()
    view=json.loads(page(send("/login",dict(email=address,password=passwd)))["props"]["live"])
    assert view["personal"] and not view["tickets"] and not view["ops"]["clocks"]
    return person,send

person,send=customer_session("requester@example.invalid")
send("/records",dict(organization=org,kind="tickets",title="Customer request",description="Cannot print")).read()
view=json.loads(page(person.open(url))["props"]["live"])
assert len(view["tickets"])==1
ticket=view["tickets"][0]["id"]
assert live()["submitters"][ticket]=="Requester"
assert json.load(client.open(url+"/threads/"+ticket))["messages"][0]["body"]=="Cannot print"
operation("message",body="Support reply")
assert json.load(person.open(url+"/threads/"+ticket))["messages"][-1]["body"]=="Support reply"
peer,_=customer_session("peer@example.invalid")
try:
    peer.open(url+"/threads/"+ticket)
    raise AssertionError("Unexpected peer access")
except urllib.error.HTTPError as ex:
    assert ex.code==404
print("PASS requester login, private ticket creation, support reply and coworker isolation")
