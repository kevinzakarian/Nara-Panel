import base64
import copy
import http.client
import json
import tempfile
import time
import unittest
from unittest.mock import patch

from nara import clients, plans, subscriptions, portable
from nara.config import validate, eligible, expiry
from nara.store import Store
from tests import test_api
from tests.helpers import example_state


class PlanTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.store = Store(temp.name)
        self.state = example_state()
        self.client = self.state["clients"][0]
        self.client.update(activation_days=30, reset_days=7, quota_bytes=1000)
        self.store.commit_configuration(self.state, save=True)

    def test_only_recorded_bytes_activate_and_reset_does_not_extend_expiry(self):
        now = int(time.time())
        self.store.add_traffic([], active=self.state)
        self.assertFalse(self.client.get("activated_at"))
        with patch("nara.store.time.time", return_value=now):
            self.store.add_traffic([("user1","upload",1000)], active=self.state)
        self.assertEqual(expiry(self.client["expires_at"]), now+30*86400)
        self.assertFalse(eligible(self.client, self.store.totals(), now))
        with patch("nara.store.time.time", return_value=now+15*86400):
            self.store.add_traffic([("user1","download",20)], active=self.state)
            self.store.add_traffic([], active=self.state)
        self.assertEqual(self.store.totals()["user1"], {"upload":0,"download":20})
        self.assertTrue(eligible(self.client, self.store.totals(), now+15*86400))
        self.assertFalse(eligible(self.client, self.store.totals(), now+30*86400))
        self.assertEqual(expiry(self.client["next_reset_at"]),now+21*86400)
        self.assertEqual(self.store.get("managed_lifetime"),1020)
        for model in (self.store.get("state"),self.store.get("active"),portable.document(self.store)["state"]):
            self.assertEqual(model["clients"][0],self.client)

    def test_invalid_sample_rolls_back_activation(self):
        with self.assertRaises(ValueError):
            self.store.add_traffic([("user1","invalid",1)],active=self.state)
        self.assertEqual(self.store.get("state"),self.state)
        self.assertNotIn("activated_at",self.client)

    def test_stale_save_keeps_first_traffic_and_anchored_reset(self):
        stale=copy.deepcopy(self.state)
        self.store.add_traffic([("user1","download",3)],active=self.state)
        plans.reconcile(stale,self.state)
        self.assertEqual(stale,self.state)
        changed={**self.client,"activation_days":45}
        plans.configure(changed,self.client,time.time()+100)
        self.assertAlmostEqual(expiry(changed["expires_at"])-expiry(changed["activated_at"]),45*86400,places=4)
        self.assertEqual(changed["next_reset_at"],self.client["next_reset_at"])

    def test_template_validation_and_bulk_creation(self):
        plan={"id":"trial","name":"Trial","reset_days":7,"activation_days":30,"inbound_ids":["in1"],"quota_bytes":200}
        self.state["client_plans"]=[plan]
        validate(self.state)
        rows=clients.plan_create(self.state,{"count":2,"defaults":{k:v for k,v in plan.items() if k not in ("id","name")}})
        self.assertNotEqual(rows[0]["token"],rows[1]["token"])
        for row in rows:
            self.assertEqual(row["activation_days"],30)
            self.assertFalse(row["expires_at"])
        for update in ({"activation_days":-1},{"reset_days":True},{"token":"forbidden"},{"inbound_ids":["bad"]}):
            self.state["client_plans"]=[{**plan,**update}]
            with self.assertRaises(ValueError):
                validate(self.state)


class ServiceAPITests(unittest.TestCase):
    setUp=test_api.APITests.setUp
    tearDown=test_api.APITests.tearDown
    request=test_api.APITests.request
    login=test_api.APITests.login
    web_path=""

    def subscription(self,token,fmt="",agent="test"):
        conn=http.client.HTTPConnection(*self.subserver.server_address,timeout=5)
        conn.request("GET","/Downloads/"+token+("?format="+fmt if fmt else ""),headers={"User-Agent":agent})
        response=conn.getresponse()
        result=response.status,response.read(),dict(response.getheaders())
        conn.close()
        return result

    def test_all_formats_explicit_auto_and_revoked(self):
        state=example_state("vmess")
        state["clients"][0].update(activation_days=10,reset_days=5)
        self.store.set("state",state)
        self.runtime.active=copy.deepcopy(state)
        token=state["clients"][0]["token"]
        for kind,agent in (("clash","Clash/1"),("mihomo","Clash.Meta/v1"),("happ","Happ/1"),("json","unknown")):
            status,body,headers=self.subscription(token,kind)
            self.assertEqual(status,200)
            self.assertIn("expire=0",headers["Subscription-Userinfo"])
            self.assertEqual(self.subscription(token,"auto",agent)[1],body)
            if kind=="happ":
                self.assertTrue(base64.b64decode(body).startswith(b"vmess://"))
            elif kind=="json":
                self.assertEqual(self.subscription(token,"","Happ")[1],body)
                self.assertIn("outbounds",json.loads(body))
            else:
                self.assertIn(b"proxy-groups:",body)
                self.assertIn(b'"type": "vmess"',body)
        self.assertEqual(self.subscription(token,"other")[0],406)
        self.assertEqual(self.subscription(token,"json&format=auto")[0],400)
        self.assertFalse(self.store.get("state")["clients"][0].get("activated_at"))
        state["clients"][0]["enabled"]=False
        self.store.set("state",state)
        for kind in subscriptions.FORMATS:
            self.assertEqual(self.subscription(token,kind)[0],404)

    def test_managed_snell_credentials_are_server_owned(self):
        self.login()
        row={"tag":"snell","type":"snell","port":12345,"server_options":{"version":"5"}}
        result=self.request("/api/save",{"revision":0,"collection":"inbounds","record":row})
        self.assertEqual(result[0],200,result[1])
        saved=self.store.get("state")["inbounds"][0]
        public=self.request("/api/state")[1]["inbounds"][0]
        self.assertNotIn("snell_psk",public)
        public.update(snell_psk="replace",port=23456)
        self.assertEqual(self.request("/api/save",{"revision":1,"collection":"inbounds","record":public})[0],200)
        self.assertEqual(self.store.get("state")["inbounds"][0]["snell_psk"],saved["snell_psk"])

    def test_plan_and_account_schedule(self):
        self.login()
        self.store.set("state",example_state())
        plan={"name":"Weekly","reset_days":7,"inbound_ids":["in1"]}
        for revision,collection in enumerate(("client_plans","clients")):
            result=self.request("/api/save",{"revision":revision,"collection":collection,"record":plan})
            self.assertEqual(result[0],200,result[1])
        row=self.store.get("state")["clients"][-1]
        self.assertAlmostEqual(expiry(row["next_reset_at"])-time.time(),7*86400,delta=5)
        self.assertNotIn("next_reset_at",self.store.get("state")["client_plans"][0])
