"""Runs TestFables test suites against versions of the code, for the bank builder.

Every claim in a puzzle ("this test still passes when the code is broken", "this bug slips through
the suite", "this test fails when run on its own") comes from running the tests here.

Input (JSON on stdin): [{"key", "impl", "setup", "tests": [{"name", "code"}], "mode", "calls"}]
  impl   the code under test (correct or with a planted bug)
  setup  module-level code the tests share (for example cart = []), may be empty
  mode   "alone": each test in a fresh module, so nothing is shared
         "suite": all tests in one module, in the order given, as a test runner would
         "call":  evaluate each expression in `calls` against impl; returns its value or the error
Output (JSON): {key: {test name: "pass" | "fail" | "error:<Name>"}} or {key: [values]} for "call".
"""
import json
import signal
import sys


def timeout(signum, frame):
    raise TimeoutError("ran too long")


def outcome(fn):
    signal.signal(signal.SIGALRM, timeout)
    signal.alarm(2)
    try:
        fn()
        return "pass"
    except AssertionError:
        return "fail"
    except Exception as exc:  # a crash inside a test counts as the test failing, and says why
        return "error:" + type(exc).__name__
    finally:
        signal.alarm(0)


def module(impl, setup, tests):
    env = {"__name__": "__suite__"}
    exec(compile(impl + "\n" + (setup or "") + "\n" + "\n\n".join(t["code"] for t in tests), "<suite>", "exec"), env)
    return env


def run(job):
    impl, setup, tests = job["impl"], job.get("setup", ""), job.get("tests", [])
    if job["mode"] == "call":
        env = module(impl, setup, [])
        out = []
        for expr in job["calls"]:
            try:
                out.append(repr(eval(expr, env)))
            except Exception as exc:
                out.append("error:" + type(exc).__name__)
        return out
    if job["mode"] == "alone":
        result = {}
        for t in tests:
            env = module(impl, setup, [t])
            result[t["name"]] = outcome(env[t["name"]])
        return result
    env = module(impl, setup, tests)
    return {t["name"]: outcome(env[t["name"]]) for t in tests}


def main():
    json.dump({job["key"]: run(job) for job in json.load(sys.stdin)}, sys.stdout)


if __name__ == "__main__":
    main()
