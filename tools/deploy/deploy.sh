#!/usr/bin/env bash
# Deploys the site on the server. Run every 15 minutes by
# tessellate-deploy.timer (see README.md in this folder); run it by hand to
# deploy at once.
#
# If main on GitHub has a commit that is not deployed yet, it does what was
# done by hand before: pull, build the image, `docker compose up -d` in
# ~/docker (whose compose file runs the image). Otherwise it does nothing:
# one `git ls-remote`, under a second.
#
# The old container keeps serving while the new image builds. If the build
# fails, the old one stays up, nothing is recorded as deployed, and the next
# run tries again.
#
#   tools/deploy/deploy.sh          deploy if main has moved
#   tools/deploy/deploy.sh --force  rebuild and restart anyway

set -euo pipefail

# --- Settings: change these to match the server ---
# Where the repository is checked out (the folder this script is in, two up).
REPO_DIR="${REPO_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
BRANCH=main
# The image the compose file runs.
IMAGE=tessellate/frontend:latest
# The folder with the compose file.
COMPOSE_DIR="$HOME/docker"

# Everything is in a function that runs at the end: `git pull` may change
# this very file, and bash reads a script as it goes, so without it the rest
# of the run could read the new version from the middle.
main() {
	cd "$REPO_DIR"

	# The last commit this script deployed. Kept inside .git, so git ignores it.
	local deployed_file=.git/deployed-commit
	local deployed=""
	if [ -f "$deployed_file" ]; then
		deployed=$(cat "$deployed_file")
	fi

	local latest
	latest=$(git ls-remote origin "refs/heads/$BRANCH" | cut -f1)
	if [ -z "$latest" ]; then
		echo "Could not read $BRANCH from GitHub." >&2
		exit 1
	fi

	if [ "$latest" = "$deployed" ] && [ "${1:-}" != "--force" ]; then
		exit 0
	fi

	echo "Deploying $latest (was ${deployed:-nothing})."

	# --ff-only: if someone changed files here by hand, stop rather than merge.
	git pull --ff-only origin "$BRANCH"

	docker build -t "$IMAGE" .

	# Compose sees the image has changed and recreates the site's container
	# from it; services whose image didn't change are left alone.
	(cd "$COMPOSE_DIR" && docker compose up -d)

	# Each build leaves the previous image behind, untagged and unused;
	# remove those so the disk doesn't fill up.
	docker image prune -f >/dev/null

	git rev-parse HEAD >"$deployed_file"
	echo "Deployed $(git log -1 --format='%h %s')."
}

main "$@"
