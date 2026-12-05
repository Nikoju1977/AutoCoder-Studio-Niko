#!/usr/bin/env bash
set -euo pipefail
if [[ ! -x "$(command -v pkg || true)" || "$(uname -m)" != aarch64 ]]; then
  echo "Termux Android ARM64 requis." >&2; exit 1
fi
model="${1:-qwen2.5-coder:1.5b}"
case "$model" in qwen2.5-coder:0.5b|qwen2.5-coder:1.5b) ;; *) echo "Modele non autorise"; exit 1;; esac
pkg update
pkg install -y ollama nodejs-lts curl git
export OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NO_CLOUD=1 OLLAMA_NUM_PARALLEL=1 OLLAMA_MAX_LOADED_MODELS=1
mkdir -p "$HOME/.niko"
if ! curl -fsS --max-time 2 http://127.0.0.1:11434/api/version >/dev/null; then
  nohup ollama serve > "$HOME/.niko/ollama.log" 2>&1 </dev/null &
  for ((i=0;i<60;i++)); do
    if curl -fsS --max-time 2 http://127.0.0.1:11434/api/version >/dev/null; then break; fi
    sleep 1
  done
fi
curl -fsS --max-time 5 http://127.0.0.1:11434/api/version
ollama pull "$model"
export NIKO_OLLAMA_MODEL="$model"
ollama run "$model" "Reponds en une phrase : propose une amelioration de design automobile."
echo "Ollama repond. Pour utiliser Code Mode Pro, depuis son depot :"
echo "NIKO_OLLAMA_MODEL=$model node scripts/agentic-pro.mjs --run task.json"
echo "Pour relancer le serveur : OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NO_CLOUD=1 ollama serve"
