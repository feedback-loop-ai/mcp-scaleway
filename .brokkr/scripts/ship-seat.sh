#!/usr/bin/env bash
set -u
prompt_file="${1:-}"
brokkr="${2:-brokkr}"
[ -f "$prompt_file" ] || { echo "ship-seat: prompt file missing" >&2; exit 2; }
result_path=""; run_id=""; rule_id=""; journal=""; in_context=false
while IFS= read -r line; do
  trimmed="${line#"${line%%[![:space:]]*}"}"; trimmed="${trimmed%"${trimmed##*[![:space:]]}"}"
  if [ "$line" = '```json' ]; then in_context=true; continue
  elif [ "$in_context" = true ] && [ "$line" = '```' ]; then in_context=false; continue; fi
  case "$trimmed" in /*.json) result_path="$trimmed" ;; esac
  if [ "$in_context" = true ]; then
    case "$line" in
      '  "journal": '*) journal="$(printf '%s' "$line" | sed -n 's/^  "journal": "\([^"]*\)".*/\1/p')" ;;
      '  "run_id": '*) run_id="$(printf '%s' "$line" | sed -n 's/^  "run_id": "\([^"]*\)".*/\1/p')" ;;
      '    "rule_id": '*) rule_id="$(printf '%s' "$line" | sed -n 's/^    "rule_id": "\([^"]*\)".*/\1/p')" ;;
    esac
  fi
done < "$prompt_file"
[ -n "$result_path" ] && [ -n "$run_id" ] || { echo "ship-seat: prompt lacks result path or run id" >&2; exit 2; }
mkdir -p "$(dirname "$result_path")"
notes="$(dirname "$result_path")/ship-notes.$$"; trap 'rm -f "$notes"' EXIT
write_result() { awk -v result="$1" '
  function json(text,out,i,byte,c){for(i=1;i<=length(text);i++){c=substr(text,i,1);if(c=="\\")out=out "\\\\";else if(c=="\"")out=out "\\\"";else{for(byte=1;byte<32&&c!=sprintf("%c",byte);byte++){}out=out (byte<32?sprintf("\\u%04x",byte):c)}}return out}
  BEGIN{printf "{\"result\": \"%s\", \"notes\": \"",result}{if(NR>1)printf "\\n";printf "%s",json($0)}END{print "\"}"}' "$notes" > "$result_path"; }
ledger=".brokkr/state/ledger/$run_id.md"
case "$rule_id" in SHIP-READY|?*__SHIP-READY) confirmed=true ;; *) confirmed=false ;; esac
if [ "$confirmed" != true ]; then
  [ -n "$journal" ] || { echo "ship-seat: prompt lacks journal path" >&2; exit 2; }
  output="$("$brokkr" stats ledger --run "$run_id" --db "$journal" --repo . 2>&1)"; status=$?
  [ "$status" -eq 0 ] || { printf 'ship-seat: ledger generation failed: %s\n' "$output" >&2; exit "$status"; }
fi
dirty="$(git status --porcelain)" || exit 2
head="$(git rev-parse --verify HEAD)" || exit 2
[ -z "$dirty" ] || { echo "ship-seat: worktree is dirty" >&2; exit 2; }
[ -f "$ledger" ] || { echo "ship-seat: missing ledger $ledger" >&2; exit 2; }
recorded="$(sed -n 's/^Repository head: `\([^`]*\)`$/\1/p' "$ledger")" || exit 2
[ "$recorded" = "$head" ] || { echo "ship-seat: ledger does not match HEAD $head" >&2; exit 2; }
if [ "$confirmed" = true ]; then
  printf 'Confirmed a clean worktree and ledger %s at %s. Push and merge remain manual.' "$ledger" "$head" > "$notes"
  write_result shipped
else
  printf 'Recorded delivery at %s in %s.' "$head" "$ledger" > "$notes"
  write_result ready
fi
