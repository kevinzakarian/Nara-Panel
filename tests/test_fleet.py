import http.client
import json
import os
import socket
import ssl
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit

from nara import fleet, api_keys, diagnostics, config
from nara.server import self_signed
from tests import test_api
from tests.helpers import example_state
from tests.test_native import row


class FleetTests(unittest.TestCase):
    web_path = ""
    setUp = test_api.APITests.setUp
    tearDown = test_api.APITests.tearDown
    request = test_api.APITests.request
    login = test_api.APITests.login

    def register(self):
        # Two real API servers behind private, test-only TLS sockets.
        self.login()
        cert=self_signed(dict(server_name="127.0.0.1",days=1))
        root=Path(self.temp.name)
        (root/"cert").write_text(cert["certificate"])
        (root/"key").write_text(cert["private_key"])
        server=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        server.load_cert_chain(root/"cert",root/"key")
        client=ssl.create_default_context(cafile=str(root/"cert"))
        for stub in (patch("nara.fleet.ssl.create_default_context",return_value=client),
                     patch("nara.fleet.connect",side_effect=lambda host,port,timeout:socket.create_connection((host,port),timeout))):
            stub.start()
            self.addCleanup(stub.stop)
        peers=[]
        for name in ("West","East"):
            peer=test_api.APITests()
            peer.setUp()
            self.addCleanup(peer.tearDown)
            peer.server.get_request=lambda srv=peer.server:(server.wrap_socket((pair:=srv.socket.accept())[0],server_side=True),pair[1])
            state=example_state()
            state["clients"][0].update(name=name,quota_bytes=10000)
            peer.runtime.apply(state,save=True)
            token=api_keys.create(peer.store,dict(name="controller",scopes=["read","clients:write","secrets:read"]))["key"]
            url="https://127.0.0.1:"+str(peer.server.server_address[1])
            result=self.action("add",name=name,url=url,key=token)
            self.assertTrue(result["ok"])
            peers.append(peer)
        snapshot=self.request("/api/fleet")[1]
        self.assertNotIn("nara_",json.dumps(snapshot))
        self.ids=[n["id"] for n in snapshot["nodes"]]
        self.nodes=self.store.get("fleet")
        return peers

    def action(self,action,**kwargs):
        status,result,_=self.request("/api/fleet",dict(current="test-password-123",action=action,**kwargs))
        self.assertEqual(status,200,result)
        return result

    def test_remaining_allowance_moves_only_after_destination_staging(self):
        left,right=self.register()
        left.store.add_traffic([("user1","upload",2400)])
        a,b=self.ids
        self.assertEqual(self.action("catalog",id=a)["clients"][0]["name"],"West")
        self.action("move",source=a,destination=b,client="user1",inbound="in1")
        old=left.store.get("state")["clients"][0]
        new=right.store.get("state")["clients"][-1]
        self.assertFalse(old["enabled"])
        self.assertEqual(new["quota_bytes"],7600)
        self.assertTrue(new["enabled"])
        self.assertNotEqual(new["token"],old["token"])
        self.assertEqual(new["name"],"West")

    def test_combined_subscription_and_revocation(self):
        peers=self.register()
        model=self.store.get("state")
        model["settings"]["subscription_url"]="https://sub.example.com/Downloads"
        self.store.set("state",model)
        members=[dict(node=k,client="user1") for k in self.ids]
        value=self.action("link",mode="latency",members=members)
        path=urlsplit(value["url"]).path
        def get():
            conn=http.client.HTTPConnection(*self.subserver.server_address,timeout=15)
            conn.request("GET",path)
            resp=conn.getresponse()
            result=resp.status,json.loads(resp.read())
            conn.close()
            return result
        status,body=get()
        self.assertEqual(status,200,body)
        self.assertEqual(body["outbounds"][0]["type"],"urltest")
        self.assertEqual(body["outbounds"][0]["outbounds"],["node-1","node-2"])
        if os.getenv("SING_BOX_TEST_BINARY"):
            path_json=Path(self.temp.name)/"profile.json"
            path_json.write_text(json.dumps(body))
            subprocess.run([os.environ["SING_BOX_TEST_BINARY"],"check","-c",str(path_json)],check=True)
        peers[0].runtime.active["clients"][0]["enabled"]=False
        self.assertEqual(get()[1]["outbounds"][0]["outbounds"],["node-2"])
        link=self.request("/api/fleet")[1]["links"][0]
        self.assertNotIn("hash",link)
        self.action("revoke",id=link["id"])
        self.assertEqual(get()[0],404)

    def test_rollout_waits_for_running_version_without_resending(self):
        nodes={"a":{},"b":{}}
        job=dict(phase="queued",remaining=["a","b"],completed=[],version="1.14.11.6")
        def status(version,running):
            return {"data":{"panel_version":version,"core":{"running":running}}}
        with patch.object(fleet,"call",side_effect=[status("1.14.11.5",True),{},status(job["version"],False),
                                                   status(job["version"],True),ValueError("down")]) as calls:
            for _ in range(2):fleet.tick(self.store,nodes,job)
            self.assertEqual(job["remaining"],["a","b"])
            fleet.tick(self.store,nodes,job)
            self.assertEqual(job["completed"],["a"])
            fleet.tick(self.store,nodes,job)
            self.assertEqual(job["phase"],"halted")
            self.assertEqual(sum(c.args[1]=="panel/update" for c in calls.call_args_list),1)

    def test_unauthorized_and_private_destinations(self):
        self.assertEqual(self.request("/api/fleet")[0],401)
        self.login()
        self.assertEqual(self.request("/api/fleet",{"action":"add"})[0],400)
        for url in ("http://example.org","https://me@example.org","https://example.org?url=x"):
            with self.assertRaises(ValueError):fleet.address(url)
        for host in ("127.0.0.1","10.0.0.1","169.254.169.254"):
            with self.assertRaises(ValueError):fleet.connect(host,443,1)
            with self.assertRaises(ValueError):diagnostics.public_ip(host)
        with self.assertRaises(ValueError):diagnostics.hostname("-n")

    def test_wireguard_export_requires_owner_and_rejects_injected_lines(self):
        self.login()
        key="x"*43+"="
        wg=dict(tag="wg",type="wireguard",private_key=key,address=["10.0.0.1/32"],
                peers=[dict(public_key=key,allowed_ips=["::/0"],address="2001:db8::1",port=123)])
        state=config.initial_state()
        state["endpoints"]=[row(wg,"wg1")]
        self.store.set("state",state)
        path="/api/wireguard/export"
        data=dict(revision=0,id="wg1")
        self.assertEqual(self.request(path,data)[0],400)
        result=self.request(path,dict(data,current="test-password-123"))[1]
        self.assertIn("Endpoint = [2001:db8::1]:123",result["content"])
        self.assertIn("PrivateKey = "+key,result["content"])
        wg["peers"][0]["address"]="host\nPostUp = invalid"
        with self.assertRaises(ValueError):diagnostics.wireguard(wg)

    def test_diagnostics_rate_and_path_limits(self):
        self.login()
        with patch.object(diagnostics,"command",return_value=(True,"ok")):
            for _ in range(20):
                self.assertEqual(self.request("/api/network-test",dict(tool="ping",host="1.1.1.1",system=True))[0],200)
            self.assertEqual(self.request("/api/network-test",dict(tool="ping",host="1.1.1.1",system=True))[0],400)
        with self.assertRaises(ValueError):diagnostics.request(self.runtime,"direct","localhost","/")

    def test_load_selection_prefers_healthy_and_fresh_samples(self):
        members=[dict(node=k,client="user1") for k in ("a","b","c")]
        health={k:dict(cpu=cpu,at=fleet.time.time(),running=k!="c",clients=3) for k,cpu in zip("abc",[90,12,0])}
        response={"data":{"outbounds":[dict(server="example.com",type="vless",tag="one")]}}
        with patch.object(fleet,"call",return_value=response):
            profile=fleet.profile(dict(a={},b={},c={}),members,"load","fixture",health)
        self.assertEqual(profile["outbounds"][0]["default"],"node-2")
        self.assertEqual(profile["outbounds"][0]["outbounds"][-1],"node-3")

    def test_tagged_dns_and_throughput_are_bounded(self):
        self.runtime.active=config.initial_state()
        with patch.object(type(self.runtime),"running",True),patch.object(diagnostics,"request") as req:
            req.return_value=(200,b'{"Status":0,"Answer":[{"data":"192.0.2.1"}]}',.2)
            self.assertEqual(diagnostics.run(self.runtime,dict(tool="dns",host="example.org",revision=0))["answers"],["192.0.2.1"])
            req.side_effect=[(200,b"x"*1000000,1),(200,b"",.5)]
            self.assertEqual(diagnostics.run(self.runtime,dict(tool="speed",revision=0)),{"download_Mbps":8,"upload_Mbps":4})
            self.assertEqual(len(req.call_args.args[4]),250000)
            with self.assertRaises(ValueError):
                diagnostics.run(self.runtime,dict(tool="speed",revision=0,tag="missing"))

    def test_bulk_tunnels_reject_duplicate_identity_before_apply(self):
        from tests.test_warp import PRIVATE, PUBLIC
        self.login()
        def edit(tag):
            wg=dict(type="wireguard",tag=tag,system=False,private_key=PRIVATE,address=["10.0.0.2/32"],
                    peers=[dict(public_key=PUBLIC,allowed_ips=["0.0.0.0/0"],address="192.0.2.5",port=51820)])
            return dict(action="save",data=dict(collection="endpoints",record=dict(enabled=True,mode="native",config=wg)))
        body=dict(revision=0,wireguard_import=True,preview=False,changes=[edit("a"),edit("b")],nonce="c"*32)
        self.assertEqual(self.request("/api/batch",body)[0],400)
        self.runtime.apply.assert_not_called()
        status,result,_=self.request("/api/batch",dict(body,changes=[edit("a")]))
        self.assertEqual(status,200,result)
        live=self.store.get("state")
        generated=config.build_config(live,{},self.runtime.run_dir,self.runtime.stats_port)
        self.assertEqual(generated["experimental"]["v2ray_api"]["stats"]["outbounds"],["a"])
        self.runtime.baseline={"outbound>>>a>>>traffic>>>uplink":123}
        with patch.object(type(self.runtime),"running",True):
            report=self.request("/api/tunnels")[1]
        self.assertEqual(report["rows"]["a"]["upload"],123)
        self.assertNotIn(PRIVATE,json.dumps(report))

    def test_scheduled_refresh_uses_history_and_transition_notifications(self):
        nodes={"a":{"name":"West"}}
        with patch.object(fleet,"summary",side_effect=[
            dict(online=True,running=True,latency=12,at=1),
            dict(online=False,running=False,at=2),
            dict(online=True,running=True,latency=42,at=3)]),patch.object(fleet.notifications,"emit") as emit:
            fleet.refresh(self.store,nodes)
            self.assertEqual(fleet.refresh(self.store,nodes)["a"]["last_seen"],1)
            self.assertEqual(fleet.refresh(self.store,nodes)["a"]["history"],[12,None,42])
            self.assertEqual([c.args[1] for c in emit.call_args_list],["resource_alert","resource_recovery"])
