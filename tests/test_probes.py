import socket
import unittest
from unittest.mock import patch

from nara import probes
from nara.config import initial_state


class ProbeTests(unittest.TestCase):
    def test_loopback_only_and_restricted_route_per_tag(self):
        config = dict(inbounds=[], outbounds=[{"tag":"direct"}], endpoints=[{"tag":"vpn"}],
                      route={"rules":[{"action":"reject"}]})
        probes.configure(config, 43210, "fixture")
        listener = config["inbounds"][0]
        self.assertEqual(listener["listen"], "127.0.0.1")
        for user, rule, tag in zip(listener["users"], config["route"]["rules"], ["direct","vpn"]):
            self.assertEqual(user["username"], probes.username(tag))
            self.assertEqual(user["password"], "fixture")
            self.assertEqual(rule, dict(inbound=listener["tag"], auth_user=user["username"], domain=["ipinfo.io","speed.cloudflare.com","cloudflare-dns.com","www.gstatic.com"],
                                        port=443, network="tcp", action="route", outbound=tag))
        self.assertEqual(config["route"]["rules"][-2], {"inbound": listener["tag"], "action":"reject"})
        with self.assertRaises(ValueError):
            probes.configure(config, 43210, "fixture")

    @patch("nara.probes.http.client.HTTPSConnection")
    def test_only_validated_metadata_is_returned(self, connection):
        proxy = connection.return_value
        response = proxy.getresponse.return_value
        response.status = 200
        response.read.return_value = b'{"ip":"2001:db8::1","country":"GB","org":"AS42 Example","city":"hidden"}'
        result = probes.measure(43210, "fixture", "wg", 5)
        self.assertEqual([result[k] for k in ("ip","country","asn")], ["2001:db8::1","GB","AS42"])
        self.assertEqual(result["provider"],"Example")
        self.assertNotIn("hidden", str(result))
        self.assertIn("latency_ms", result)
        response.read.return_value = b'{"ip":"invalid"}'
        self.assertIn("error", probes.measure(43210, "fixture", "wg", 5))
        response.status = 429
        self.assertIn("429", probes.measure(43210, "fixture", "wg", 5)["error"])
        proxy.request.side_effect = socket.timeout("sensitive")
        self.assertEqual(probes.measure(43210, "fixture", "wg", 5)["error"], "Connection timed out")
        self.assertEqual(proxy.close.call_count, 4)

    def test_static_preview_respects_priority_and_uncertainty(self):
        state = initial_state()
        state["inbounds"] = [{"tag":"test"}]
        state["route_rules"] = [{"config":{"inbound":"other","action":"reject"}},
                                {"config":{"domain_suffix":["example.org"],"port":443,"outbound":"vpn"}},
                                {"enabled":False,"config":{"action":"reject"}}]
        def preview(host):
            return probes.preview(state, dict(revision=0, inbound="test",network="tcp",port=443,host=host))["result"]
        self.assertEqual(preview("a.example.org"), "Rule 2 → vpn")
        self.assertEqual(preview("badexample.org"), "Default → direct")
        self.assertIn("reject", preview("192.168.1.3"))
        state["route_rules"].insert(0, {"config":{"rule_set":"geo","action":"reject"}})
        self.assertIn("Needs live", preview("a.example.org"))
