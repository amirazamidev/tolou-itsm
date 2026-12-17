import pathlib, pexpect, secrets, sys
command = next(l for l in pathlib.Path("README.md").read_text().splitlines() if l.startswith("bash -c "))
p = pexpect.spawn("/bin/bash", ["-c", command], encoding="utf-8", codec_errors="replace", timeout=2100, dimensions=(40,160))
p.logfile_read = sys.stdout
p.expect("Enter")
p.sendline("")
for question, value in [("Provider","Test"),("Organization","TestOrg"),("Owner name","Owner"),("Owner email","owner@example.invalid"),("Owner password",secrets.token_urlsafe(24)),("Have you verified","yes")]:
    p.expect(question)
    p.sendline(value)
p.expect("Ready: http://127.0.0.1:8080",timeout=180)
p.expect(pexpect.EOF)
p.close()
assert p.exitstatus == 0
