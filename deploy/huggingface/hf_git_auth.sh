# shellcheck shell=bash
# Kredensial git untuk push ke huggingface.co, di-source oleh push_to_hf.sh.
#
# hf_git_auth_args mencetak argumen `git -c ...` (satu per baris) bila git belum punya
# kredensial huggingface.co tetapi CLI `hf` sudah login. Helper membaca token dari
# `hf auth token` hanya saat git memintanya: token tidak pernah dicetak ke terminal,
# tidak masuk argv proses, dan tidak disimpan di konfigurasi git.
# Tidak mencetak apa pun bila git sudah punya kredensial atau `hf` belum login;
# git lalu memakai perilaku biasanya (meminta token di prompt).

hf_git_has_credential() {
  printf 'protocol=https\nhost=huggingface.co\n\n' \
    | GIT_TERMINAL_PROMPT=0 GIT_ASKPASS= SSH_ASKPASS= git credential fill >/dev/null 2>&1
}

hf_cli_logged_in() {
  command -v hf >/dev/null 2>&1 && hf auth token >/dev/null 2>&1
}

hf_git_auth_args() {
  hf_git_has_credential && return 0
  hf_cli_logged_in || return 0
  printf '%s\n' \
    '-c' 'credential.helper=' \
    '-c' 'credential.helper=!f() { [ "$1" = get ] || exit 0; echo username=hf; echo "password=$(hf auth token 2>/dev/null)"; }; f'
}
