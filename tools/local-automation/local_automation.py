#!/usr/bin/env python3
"""Studio Niko local automation toolkit. Python 3.9+. No cloud deployment.
Usage: python local_automation.py list | fetch TOOL | start TOOL | stop TOOL | status | test TOOL | guide TOOL
Docker commands are local only; start one managed container at a time.
"""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request
import urllib.error
import webbrowser

CATALOG = {
    "activepieces": ("activepieces/activepieces", "https://www.activepieces.com/docs/install/options/docker"),
    "flowise": ("FlowiseAI/Flowise", "https://docs.flowiseai.com/getting-started"),
    "sim": ("simstudioai/sim", "https://github.com/simstudioai/sim#self-hosting"),
    "windmill": ("windmill-labs/windmill", "https://www.windmill.dev/docs/advanced/self_host"),
    "kestra": ("kestra-io/kestra", "https://kestra.io/docs/installation/docker"),
    "trigger": ("triggerdotdev/trigger.dev", "https://trigger.dev/blog/self-hosting-trigger-dev-v4-docker"),
    "inngest": ("inngest/inngest", "https://www.inngest.com/docs/local-development"),
    "temporal": ("temporalio/temporal", "https://github.com/temporalio/cli"),
    "airflow": ("apache/airflow", "https://airflow.apache.org/docs/apache-airflow/stable/start.html"),
    "autogpt": ("Significant-Gravitas/AutoGPT", "https://github.com/Significant-Gravitas/AutoGPT/blob/master/docs/platform/single-container.md"),
}
# No Docker socket, privileged mode, public ports, automatic cloud calls or restart policies.
# Kestra's Docker-based tasks need separate reviewed configuration.
DIRECT = {
    "activepieces": (8080, ["-p","127.0.0.1:8080:80","--stop-timeout","705","-v","niko-activepieces-data:/root/.activepieces","-e","AP_DB_TYPE=PGLITE","-e","AP_REDIS_TYPE=MEMORY","-e","AP_FRONTEND_URL=http://localhost:8080","activepieces/activepieces:latest"]),
    "flowise": (3000, ["-p","127.0.0.1:3000:3000","-v","niko-flowise-data:/home/node/.flowise","-e","DATABASE_PATH=/home/node/.flowise","-e","LOG_PATH=/home/node/.flowise/logs","-e","SECRETKEY_PATH=/home/node/.flowise","-e","BLOB_STORAGE_PATH=/home/node/.flowise/storage","flowiseai/flowise:latest"]),
    "kestra": (8081, ["-p","127.0.0.1:8081:8080","-v","niko-kestra-data:/app/storage","-v","niko-kestra-db:/app/data","kestra/kestra:latest-slim","server","local"]),
    "inngest": (8288, ["-p","127.0.0.1:8288:8288","-p","127.0.0.1:8289:8289","inngest/inngest:latest","inngest","dev","--no-discovery"]),
    "temporal": (8233, ["-p","127.0.0.1:8233:8233","-p","127.0.0.1:7233:7233","temporalio/temporal:latest","server","start-dev","--ip","0.0.0.0"]),
}
LABEL="studio-niko.local-automation=true"

def run(args, capture=False):
    if not shutil.which(args[0]):
        raise RuntimeError("Prerequisite missing: " + args[0])
    return subprocess.run(args, check=True, text=True, capture_output=capture).stdout or ""

def name(tool):
    return "niko-local-" + tool

def managed_running():
    return run(["docker","ps","--filter","label="+LABEL,"--format","{{.Names}}"], True).splitlines()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["list","fetch","start","stop","status","test","guide"])
    parser.add_argument("tool", nargs="?", choices=sorted(CATALOG))
    a=parser.parse_args()
    if a.action=="list":
        for tool, (repo, guide) in CATALOG.items():
            print(tool, "direct (not runtime-tested)" if tool in DIRECT else "manual setup", "https://github.com/"+repo)
        return
    if a.action=="status":
        run(["docker","ps","-a","--filter","label="+LABEL])
        return
    if not a.tool:
        parser.error("Select a tool")
    tool=a.tool
    repo, guide=CATALOG[tool]
    if a.action=="guide":
        print(guide)
        webbrowser.open(guide)
        return
    if a.action=="fetch":
        root=Path.home()/".studio-niko"/"automation-sources"
        root.mkdir(parents=True, exist_ok=True)
        dest=root/tool
        if dest.exists():
            raise RuntimeError("Destination exists; no files overwritten: "+str(dest))
        run(["git","clone","--depth","1","https://github.com/"+repo+".git",str(dest)])
        return
    if tool not in DIRECT:
        raise RuntimeError("Manual setup needed; use guide "+tool+" : "+guide)
    port, args=DIRECT[tool]
    url="http://127.0.0.1:"+str(port)
    if a.action=="test":
        try:
            with urllib.request.urlopen(url,timeout=10) as response:
                print("HTTP response",response.status,"; not a workflow execution test.")
        except urllib.error.HTTPError as error:
            if error.code not in (401,403):
                raise
            print("HTTP",error.code,"; service reachable, authentication required.")
        return
    existing=run(["docker","ps","-a","--filter","label="+LABEL,"--format","{{.Names}}"],True).splitlines()
    if a.action=="stop":
        if name(tool) not in existing:
            raise RuntimeError("No managed container found")
        run(["docker","stop",name(tool)])
        return
    if managed_running():
        raise RuntimeError("Stop the running managed service first (4 GB RAM profile).")
    if name(tool) in existing:
        run(["docker","start",name(tool)])
    else:
        run(["docker","run","-d","--name",name(tool),"--label",LABEL,"--log-opt","max-size=10m","--log-opt","max-file=2",*args])
    print("Container requested:",url,"; run test after startup.")
    print("Use only local providers and trusted workflows; outbound paid APIs are not automatically blocked.")

if __name__=="__main__":
    try:
        main()
    except (RuntimeError, subprocess.CalledProcessError, OSError) as exc:
        print("ERROR:",exc,file=sys.stderr)
        sys.exit(1)
