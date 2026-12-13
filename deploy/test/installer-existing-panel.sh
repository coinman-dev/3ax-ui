#!/usr/bin/env bash
# install.sh over an installed panel must offer update.sh instead of a fresh install.
set -euo pipefail

repo_root=$(cd "$(dirname "$0")/../.." && pwd)
installer=${INSTALLER_UNDER_TEST:-"$repo_root/install.sh"}
test_dir=$(mktemp -d)
trap 'rm -rf -- "$test_dir"' EXIT

load_function() {
    local definition
    definition=$(awk -v name="$1" '
        $0 == name "() {" {copy = 1}
        copy {print}
        copy && /^}$/ {exit}
    ' "$installer")
    [[ -n "$definition" ]] || { echo "Missing installer function: $1" >&2; return 1; }
    eval "$definition"
}

load_function choose_install_mode
load_function confirm_update_of_installed_panel
load_function run_update_script

# These commands are invoked by the extracted installer functions in a subshell.
# shellcheck disable=SC2317,SC2329
bash() {
    printf 'update %s tag=%s\n' "$1" "${XUI_UPDATE_TAG:-}" >> "$CASE_DIR/events"
    return 7
}
# shellcheck disable=SC2317,SC2329
curl() { printf 'curl %s\n' "$*" >> "$CASE_DIR/events"; }
# Prompts print only on a terminal, so the asked question is logged instead.
# shellcheck disable=SC2317,SC2329
read() {
    printf 'asked %s\n' "$2" >> "$CASE_DIR/events"
    builtin read -r "$@"
}
# shellcheck disable=SC2317,SC2329
is_local_source_install() { [[ "${LOCAL_SOURCE:-0}" == 1 ]]; }

new_case() {
    CASE_DIR=$(mktemp -d "$test_dir/case.XXXXXXXX")
    export CASE_DIR
    : > "$CASE_DIR/events"
    xui_folder="$CASE_DIR/x-ui"
    script_dir="$CASE_DIR/checkout"
    export red='' green='' yellow='' plain=''
    unset XUI_DEBUG_MODE XUI_UPDATE_TAG LOCAL_SOURCE
    NONINTERACTIVE=0
}

install_panel() {
    mkdir -p "$xui_folder"
    printf '#!/usr/bin/env sh\necho 2.0.0\n' > "$xui_folder/x-ui"
    chmod +x "$xui_folder/x-ui"
}

# A bare `! grep` does not trip errexit mid-function, so absence goes through here.
absent() { ! grep -q "$@"; }

# Runs the installer's first decision; prints the debug choice if it returns.
run_choice() {
    status=0
    printf '%s' "$1" > "$CASE_DIR/input"
    shift
    (choose_install_mode "$@" && echo "debug=$XUI_DEBUG_INSTALL") \
        < "$CASE_DIR/input" > "$CASE_DIR/output" 2>&1 || status=$?
}

expect_update() {
    [[ "$status" == 7 ]] || { echo "status $status, expected update.sh's 7"; cat "$CASE_DIR/output"; return 1; }
    grep -Fxq "$1" "$CASE_DIR/events" || { cat "$CASE_DIR/events"; return 1; }
    absent '^debug=' "$CASE_DIR/output"
    absent '^asked .*debug / diagnostic' "$CASE_DIR/events"
}

update_by_default() {
    new_case
    install_panel
    run_choice $'\n'
    grep -q '2.0.0 is already installed' "$CASE_DIR/output"
    [[ "$status" == 7 ]] || { cat "$CASE_DIR/output"; return 1; }
    grep -Eq '^update /dev/fd/[0-9]+ tag=$' "$CASE_DIR/events"
    absent '^asked .*debug / diagnostic' "$CASE_DIR/events"
    grep -Fxq 'curl -Ls https://raw.githubusercontent.com/coinman-dev/3ax-ui/main/update.sh' "$CASE_DIR/events"
}
update_on_yes() {
    new_case
    install_panel
    run_choice "$1"$'\n'
    [[ "$status" == 7 ]]
}
update_keeps_requested_tag() {
    new_case
    install_panel
    run_choice $'y\n' "$1"
    [[ "$status" == 7 ]]
    grep -Eq "^update .* tag=$2\$" "$CASE_DIR/events"
}
update_from_local_checkout() {
    new_case
    install_panel
    LOCAL_SOURCE=1
    run_choice $'y\n'
    expect_update "update $script_dir/update.sh tag="
    absent '^curl ' "$CASE_DIR/events"
}
reinstall_on_no() {
    new_case
    install_panel
    run_choice $'n\n'
    [[ "$status" == 0 ]] || { cat "$CASE_DIR/output"; return 1; }
    grep -Fxq 'debug=0' "$CASE_DIR/output"
    absent '^update ' "$CASE_DIR/events"
    absent '^asked .*debug / diagnostic' "$CASE_DIR/events"
}
no_answer_changes_nothing() {
    new_case
    install_panel
    run_choice ''
    [[ "$status" == 1 ]]
    absent '^update \|^debug=' "$CASE_DIR/events" "$CASE_DIR/output"
}
fresh_install_asks_debug() {
    new_case
    run_choice "$1"$'\n'
    [[ "$status" == 0 ]]
    grep -q '^asked .*debug / diagnostic' "$CASE_DIR/events"
    grep -Fxq "debug=$2" "$CASE_DIR/output"
    absent 'already installed\|^asked Update' "$CASE_DIR/output" "$CASE_DIR/events"
}
noninteractive_reinstalls() {
    new_case
    install_panel
    export NONINTERACTIVE=1
    run_choice ''
    [[ "$status" == 0 ]]
    grep -Fxq 'debug=0' "$CASE_DIR/output"
    absent 'already installed\|^asked Update' "$CASE_DIR/output" "$CASE_DIR/events"
}
explicit_debug_mode_wins() {
    new_case
    install_panel
    export XUI_DEBUG_MODE=1
    run_choice ''
    [[ "$status" == 0 ]]
    grep -Fxq 'debug=1' "$CASE_DIR/output"
    absent 'already installed\|^asked Update' "$CASE_DIR/output" "$CASE_DIR/events"
}

passed=0
failed=0
check() {
    local name=$1
    shift
    set +e
    (set -e; "$@")
    local result=$?
    set -e
    if [[ "$result" == 0 ]]; then
        printf 'PASS %s\n' "$name"
        passed=$((passed + 1))
    else
        printf 'FAIL %s\n' "$name" >&2
        failed=$((failed + 1))
    fi
}

check 'installed panel updates by default' update_by_default
for answer in y Y yes ' YES '; do check "installed panel updates on [$answer]" update_on_yes "$answer"; done
check 'beta argument picks the beta channel' update_keeps_requested_tag --beta beta
check 'tag argument picks that release' update_keeps_requested_tag v2.1.0 v2.1.0
check 'local checkout runs its own update.sh' update_from_local_checkout
check 'declining reinstalls without the debug question' reinstall_on_no
check 'no answer changes nothing' no_answer_changes_nothing
check 'fresh install asks the debug question (no)' fresh_install_asks_debug n 0
check 'fresh install asks the debug question (yes)' fresh_install_asks_debug y 1
check 'noninteractive run over a panel reinstalls' noninteractive_reinstalls
check 'XUI_DEBUG_MODE=1 skips the update offer' explicit_debug_mode_wins

printf '%s passed, %s failed\n' "$passed" "$failed"
[[ "$failed" == 0 ]]
