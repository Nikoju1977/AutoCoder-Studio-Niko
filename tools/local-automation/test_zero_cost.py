"""Offline unit tests: no Docker daemon, network requests or cloud compute."""
import json
import os
import unittest
from unittest.mock import patch
import local_automation as app


class ZeroCostTests(unittest.TestCase):
    def test_all_ten_tools_listed(self):
        self.assertEqual(len(app.CATALOG), 10)
        self.assertEqual(len(app.DIRECT), 5)

    def test_docker_overrides_refused(self):
        for key in ("DOCKER_HOST", "DOCKER_CONTEXT"):
            with self.subTest(key=key), patch.dict(os.environ, {key:"remote"}, clear=True), patch.object(app, "run") as run:
                with self.assertRaises(RuntimeError):
                    app.require_local_docker()
                run.assert_not_called()

    def test_remote_endpoint_refused(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(app, "run", return_value="ssh://example.invalid"):
            with self.assertRaises(RuntimeError):
                app.require_local_docker()

    def test_local_socket_accepted(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(app, "run", return_value="unix:///var/run/docker.sock"):
            app.require_local_docker()

    def test_existing_untrusted_network_refused(self):
        for net in (
            {"Internal":False,"Driver":"bridge","Labels":{"studio-niko.zero-cost":"v1"}},
            {"Internal":True,"Driver":"bridge","Labels":{}},
            {"Internal":True,"Driver":"bridge","Labels":{"studio-niko.zero-cost":"v1"},"Containers":{"other":{}}},
        ):
            with self.subTest(net=net), patch.object(app, "run", side_effect=[app.NETWORK,json.dumps([net])]):
                with self.assertRaises(RuntimeError):
                    app.ensure_network()

    def test_internal_network_created(self):
        net={"Internal":True,"Driver":"bridge","Labels":{"studio-niko.zero-cost":"v1"},"Containers":{}}
        with patch.object(app,"run",side_effect=["","id",json.dumps([net])]) as run:
            app.ensure_network()
            self.assertIn("--internal",run.call_args_list[1].args[0])

    def test_commands_use_strict_flags(self):
        for tool,(_,args) in app.DIRECT.items():
            with self.subTest(tool=tool):
                cmd=app.strict_command(tool,args)
                for flag in ("--pull=never","--rm","--network","no-new-privileges","HTTPS_PROXY="):
                    self.assertIn(flag,cmd)
                self.assertEqual(cmd[cmd.index("--network")+1],app.NETWORK)
                self.assertNotIn("--privileged",cmd)
                self.assertTrue(all(cmd[i+1].startswith("127.0.0.1:") for i,x in enumerate(cmd) if x=="-p"))

    def test_http_redirect_refused(self):
        with self.assertRaises(RuntimeError):
            app.NoRedirect().redirect_request(None,None,302,"",{},"https://example.invalid")

    def test_second_service_refused(self):
        with patch("sys.argv",["local_automation.py","start","flowise"]), patch.object(app,"require_local_docker"), patch.object(app,"run",return_value=""), patch.object(app,"managed_running",return_value=["niko-zero-activepieces"]), patch.object(app,"ensure_network") as network:
            with self.assertRaises(RuntimeError):
                app.main()
            network.assert_not_called()

if __name__=="__main__":
    unittest.main()
