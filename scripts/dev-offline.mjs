// Runs the site with keyword-matching stand-ins for the models. No API keys needed.
import { spawn } from "node:child_process";
spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", process.env.PORT || "3100"], { stdio: "inherit", env: { ...process.env, LLM_MODE: "mock" } })
  .on("exit", (code) => process.exit(code ?? 0));
