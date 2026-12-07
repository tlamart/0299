#!/usr/bin/env bash
set +x
set -euo pipefail

notes="${2:-}"
[[ -n "$notes" && -s "$notes" && "$#" == 2 ]] || { echo 'Usage · npm run android:release -- VERSION FICHIER_NOTES' >&2; exit 1; }
notes="$(realpath -- "$notes")"
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
repo=tlamart/0299
version_info="$(node scripts/version.mjs)"
read -r version code <<< "$version_info"
[[ "$1" == "$version" ]] || { echo 'La version demandée doit correspondre à app.json.' >&2; exit 1; }
tag="v$version"
head="$(git rev-parse HEAD)"
[[ -z "$(git status --porcelain)" ]] || { echo 'Commiter les changements avant la release.' >&2; exit 1; }
case "$(git remote get-url origin)" in
  "https://github.com/$repo.git"|"https://github.com/$repo"|"git@github.com:$repo.git") ;;
  *) echo 'Le remote origin ne correspond pas au dépôt PAO.' >&2; exit 1 ;;
esac
branch="$(git symbolic-ref --short HEAD)"
remote_head="$(git ls-remote origin "refs/heads/$branch" | cut -f1)"
[[ "$remote_head" == "$head" ]] || { echo 'Synchroniser ce commit sur GitHub avant la release.' >&2; exit 1; }

releases="$(gh api --paginate "repos/$repo/releases" --jq '.[] | [.tag_name,.draft] | @tsv')"
last_tag=''
last_code=0
while IFS=$'\t' read -r existing draft; do
  [[ -n "$existing" ]] || continue
  [[ "$existing" != "$tag" ]] || { echo 'La release existe déjà. Voir la reprise dans docs/RELEASE.md.' >&2; exit 1; }
  if [[ "$draft" == false && "$existing" =~ ^v([0-9]+)\.([0-9]+)\.([0-9]+)$ ]]; then
    existing_code="$(( 10#${BASH_REMATCH[1]} * 1000000 + 10#${BASH_REMATCH[2]} * 1000 + 10#${BASH_REMATCH[3]} ))"
    (( code > existing_code )) ||
      { echo 'Le versionCode doit dépasser toutes les versions déjà distribuées.' >&2; exit 1; }
    if (( existing_code > last_code )); then
      last_code="$existing_code"
      last_tag="$existing"
    fi
  fi
done <<< "$releases"

if [[ -n "$last_tag" ]]; then
  previous_pin="$(gh api "repos/$repo/contents/scripts/release-cert.sha256?ref=$last_tag" --jq .content | base64 --decode)"
  [[ -r scripts/release-cert.sha256 && "$(<scripts/release-cert.sha256)" == "$previous_pin" ]] ||
    { echo 'Le certificat diffère de la dernière version distribuée.' >&2; exit 1; }
fi

bash scripts/setup-codex.sh
npm run android:apk
[[ -z "$(git status --porcelain)" && "$(git rev-parse HEAD)" == "$head" ]] ||
  { echo 'Le build a modifié les sources ou le commit.' >&2; exit 1; }

if ! git show-ref --verify --quiet "refs/tags/$tag"; then
  git tag "$tag" "$head"
fi
[[ "$(git rev-parse "refs/tags/$tag^{commit}")" == "$head" ]] ||
  { echo 'Le tag local désigne un autre commit.' >&2; exit 1; }
git push origin "refs/tags/$tag"

apk="pao-$tag.apk"
release_notes="$(mktemp)"
trap 'rm -f -- "$release_notes"' EXIT
cat "$notes" > "$release_notes"
printf '\n\nCommit `%s` · versionCode `%s`.\n\nSHA-256\n\n```text\n' "$head" "$code" >> "$release_notes"
cat "dist/$apk.sha256" >> "$release_notes"
printf '```\n' >> "$release_notes"

# Publish only after both assets have uploaded to the draft.
gh release create "$tag" "dist/$apk" "dist/$apk.sha256" --repo "$repo" --verify-tag --draft --title "PAO $tag" --notes-file "$release_notes"
gh release edit "$tag" --repo "$repo" --draft=false
gh release view "$tag" --repo "$repo" --json isDraft,url,assets --jq '{isDraft,url,assets:[.assets[].name]}'
