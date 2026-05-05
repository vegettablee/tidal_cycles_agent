import subprocess
import threading
import queue
import time

BOOT_TIDAL_PATH = "/Users/prestonrank/.cabal/share/aarch64-osx-ghc-9.12.2-ea3d/tidal-1.9.5/BootTidal.hs"
SENTINEL = "__GHCI_DONE__"
TIMEOUT = 15


class GHCiValidator:
    def __init__(self):
        self.proc = None
        self.stdout_queue = queue.Queue()
        self.stderr_queue = queue.Queue()
        self._stdout_thread = None
        self._stderr_thread = None

    def start(self):
        self.proc = subprocess.Popen(
            ["ghci"],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )

        self._stdout_thread = threading.Thread(target=self._read_stdout, daemon=True)
        self._stderr_thread = threading.Thread(target=self._read_stderr, daemon=True)
        self._stdout_thread.start()
        self._stderr_thread.start()

        self._send(f":script {BOOT_TIDAL_PATH}")
        self._send(f'putStrLn "{SENTINEL}"')
        ok = self._wait_for_sentinel(timeout=TIMEOUT)
        if not ok:
            raise RuntimeError("GHCi failed to boot — sentinel never appeared")

    def _read_stdout(self):
        for line in self.proc.stdout:
            self.stdout_queue.put(line)

    def _read_stderr(self):
        for line in self.proc.stderr:
            self.stderr_queue.put(line)

    def _send(self, text):
        self.proc.stdin.write(text + "\n")
        self.proc.stdin.flush()

    def _wait_for_sentinel(self, timeout=TIMEOUT):
        deadline = time.time() + timeout
        while time.time() < deadline:
            try:
                line = self.stdout_queue.get(timeout=0.1)
                if SENTINEL in line:
                    return True
            except queue.Empty:
                continue
        return False

    def _drain_stderr(self):
        errors = []
        while True:
            try:
                errors.append(self.stderr_queue.get_nowait())
            except queue.Empty:
                break
        return "".join(errors).strip()

    def validate(self, expression: str) -> dict:
        self._drain_stderr()

        self._send(":{")
        for line in expression.splitlines():
            self._send(line)
        self._send(":}")
        self._send(f'putStrLn "{SENTINEL}"')

        ok = self._wait_for_sentinel()
        stderr_output = self._drain_stderr()

        if not ok:
            return {"valid": False, "error": "GHCi timed out waiting for prompt"}

        if stderr_output:
            return {"valid": False, "error": stderr_output}

        return {"valid": True, "error": None}

    def stop(self):
        if self.proc:
            self.proc.stdin.close()
            self.proc.terminate()
            self.proc.wait()


if __name__ == "__main__":
    validator = GHCiValidator()
    print("Booting GHCi...")
    validator.start()
    print("Ready.")

    test_cases = [
        'd1 $ sound "bd sd" # room 0.5',
        'd1 $ sound "bd sd" # notafunction 0.5',
        'd2 $ fast 2 $ sound "hh*4"',
        'd1 $ s "bd" # gain notanumber',
    ]

    for expr in test_cases:
        result = validator.validate(expr)
        status = "PASS" if result["valid"] else "FAIL"
        print(f"[{status}] {expr}")
        if result["error"]:
            print(f"       {result['error']}")

    validator.stop()
