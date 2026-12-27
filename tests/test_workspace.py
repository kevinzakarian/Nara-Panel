import json
import unittest

from tests import test_api


class WorkspaceTests(unittest.TestCase):
    web_path = ""
    setUp = test_api.APITests.setUp
    tearDown = test_api.APITests.tearDown
    request = test_api.APITests.request
    login = test_api.APITests.login

    def delegate(self, role):
        self.login()
        self.owner = self.cookie,self.csrf
        self.credentials = dict(username="assist",password="test-only-strong-pass")
        data = dict(self.credentials,action="create",role=role)
        self.assertEqual(self.request("/api/team",data)[0],400)
        self.assertEqual(self.request("/api/team",dict(data,current="test-password-123"))[0],200)
        raw = self.request("/api/team")[1]
        self.assertNotIn("password",json.dumps(raw))
        self.member = raw["members"][0]["id"]
        status,value,headers = self.request("/api/login", self.credentials)
        self.assertEqual(status,200)
        self.cookie,self.csrf = headers["Set-Cookie"].split(";")[0],value["csrf"]
        self.assertEqual(self.request("/api/session")[1]["role"],role)

    def test_viewer_has_only_summary_and_can_change_own_password(self):
        self.delegate("viewer")
        with self.store.connect() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM sessions").fetchone()[0],1)
            self.assertEqual(db.execute("SELECT count(*) FROM team_sessions").fetchone()[0],1)
        for path in ("team","admin","dashboard","config","state","changes","api-keys","operations","access"):
            self.assertEqual(self.request("/api/"+path)[0],403,path)
        for path in ("apply","check","stop","admin/credentials","batch","team","workspace/reset","backup/create"):
            self.assertEqual(self.request("/api/"+path,{})[0],403,path)
        self.assertEqual(set(self.request("/api/overview")[1]),{"version","revision","clients","inbounds","running","upload","download"})
        change = dict(current=self.credentials["password"],password="changed-long-password")
        self.assertEqual(self.request("/api/team/password",change)[0],200)
        self.assertEqual(self.request("/api/session")[0],401)
        self.assertEqual(self.request("/api/login",self.credentials)[0],401)
        self.assertEqual(self.request("/api/login",dict(self.credentials,password=change["password"]))[0],200)
        self.login()

    def test_operator_revocation_and_role_change(self):
        self.delegate("operator")
        self.assertEqual(self.request("/api/apply",{"revision":0})[0],200)
        self.assertEqual(self.request("/api/save",{})[0],403)
        self.assertEqual(self.request("/api/stop",{},{"X-CSRF-Token":"wrong"})[0],403)
        old = self.cookie,self.csrf
        self.cookie,self.csrf = self.owner
        update = dict(current="test-password-123",action="update",id=self.member,enabled=True,role="viewer")
        self.assertEqual(self.request("/api/team",dict(update,role="owner"))[0],400)
        self.assertEqual(self.request("/api/team",update)[0],200)
        self.cookie,self.csrf = old
        self.assertEqual(self.request("/api/stop",{})[0],401)
        self.cookie,self.csrf = self.owner
        self.assertEqual(self.request("/api/team",dict(update,enabled=False))[0],200)
        self.assertEqual(self.request("/api/login",self.credentials)[0],401)
        self.assertEqual(self.request("/api/team",dict(update,action="delete"))[0],200)
        self.assertFalse(self.request("/api/team")[1]["members"])

    def test_batch_replay_stable_ids_and_closed_action_list(self):
        self.login()
        first={"action":"save","data":{"collection":"client_groups","record":{"name":"Alpha"}}}
        body=dict(nonce="a"*32,changes=[first],revision=0,preview=True)
        def send(**values):
            return self.request("/api/batch",{**body,**values})[:2]
        for name in ("stop","apply","admin","reset-traffic","backup/run","batch"):
            self.assertEqual(send(changes=[dict(first,action=name)],preview=False)[0],400)
        self.assertEqual(send(changes=[first]*51)[0],400)
        status,response=send()
        self.assertEqual(status,200,response)
        ident=response["state"]["client_groups"][0]["id"]
        body["changes"].append({"action":"save","data":{"collection":"client_groups","record":{"name":"Beta","id":ident}}})
        self.assertEqual(send()[1]["state"]["client_groups"][0]["name"],"Beta")
        self.runtime.apply.assert_not_called()
        self.assertFalse(self.store.get("state")["client_groups"])
        self.assertEqual(send(preview=False)[0],200)
        self.runtime.apply.assert_called_once()
        self.assertEqual(self.store.get("state")["client_groups"][0]["id"],ident)
        self.assertEqual(send(preview=False)[0],400)
        self.runtime.apply.assert_called_once()
