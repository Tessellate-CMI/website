# Deploying to the server

The site runs on our own server. The checkout is in `~/tessellate/tessellate-frontend`;
its `Dockerfile` builds the image `tessellate/frontend:latest` (nginx serving the static
build), and the compose file in `~/docker` runs it. Nothing on GitHub deploys it: the
server checks GitHub itself.

Every 15 minutes a systemd timer runs `deploy.sh`. If `main` has a commit that isn't
deployed yet, the script does what used to be done by hand after `ssh`:

```bash
cd ~/tessellate/tessellate-frontend
git pull
docker build -t tessellate/frontend:latest .
cd ~/docker
docker compose up -d
```

Otherwise it does nothing (one `git ls-remote`, under a second). So **a push to `main`
is live within 15 minutes**, plus the few minutes the build takes.

| File                        | What it is                                                     |
| --------------------------- | -------------------------------------------------------------- |
| `deploy.sh`                 | Pull, build, restart, if `main` has moved. Settings at the top |
| `tessellate-deploy.service` | systemd: runs `deploy.sh` once                                 |
| `tessellate-deploy.timer`   | systemd: starts the service every 15 minutes                   |

## How a deploy goes

1. `git ls-remote` asks GitHub for `main`'s latest commit, and compares it with the last
   one deployed (kept in `.git/deployed-commit`).
2. If they differ: `git pull --ff-only`, then `docker build`. The running container
   keeps serving the site while the image builds.
3. `docker compose up -d` in `~/docker`: compose sees the image has changed and
   recreates the site's container from it. Other services in the compose file are left
   alone unless their own image changed. The site is down only for the second or so
   this takes.
4. Old untagged images are removed (`docker image prune`), and the commit is recorded
   as deployed.

**If the build fails**, the old container stays up and nothing is recorded, so the next
run (15 minutes later) tries again. Fix `main` and it goes through. Check `pnpm build`
passes (CI runs it) before pushing to `main`.

**If someone edited files in the server's checkout by hand**, `git pull --ff-only`
refuses and the deploy stops there. Look with `git status` in the checkout, and undo or
commit the change.

## Setting it up on the server (once)

Do this as the user you `ssh` in as (it owns the checkout and can run `docker`).

1. **Pull once by hand**, so the checkout has these files:

   ```bash
   cd ~/tessellate/tessellate-frontend
   git pull
   git remote get-url origin   # should be Tessellate-CMI/website
   git branch --show-current   # should be main
   ```

   The script asks `origin` for `main`. If `origin` is an SSH address, the key must work
   without a passphrase prompt, as `git pull` already does by hand.

2. **The settings.** The top of `tools/deploy/deploy.sh` has the image name and the
   compose folder, set to the commands above. If either changes on the server, change
   them there and commit, or the next `git pull` refuses.

3. **The systemd units.** Copy them in, then replace `YOURUSER` in the service's
   `User`, `WorkingDirectory` and `ExecStart` with your user name:

   ```bash
   sudo cp tools/deploy/tessellate-deploy.service tools/deploy/tessellate-deploy.timer /etc/systemd/system/
   sudo systemctl edit --full tessellate-deploy.service
   sudo systemctl daemon-reload
   ```

4. **A first deploy by hand**, to see that it works:

   ```bash
   sudo systemctl start tessellate-deploy.service
   journalctl -u tessellate-deploy.service -n 50
   ```

5. **Turn the timer on:**

   ```bash
   sudo systemctl enable --now tessellate-deploy.timer
   systemctl list-timers tessellate-deploy.timer
   ```

## Day to day

| To…                               | Run (on the server)                                |
| --------------------------------- | -------------------------------------------------- |
| See what the last deploys did     | `journalctl -u tessellate-deploy.service -n 100`   |
| See when the next check is        | `systemctl list-timers tessellate-deploy.timer`    |
| Deploy now, without waiting       | `sudo systemctl start tessellate-deploy.service`   |
| Rebuild even though nothing moved | `tools/deploy/deploy.sh --force` (in the checkout) |
| Stop deploying for a while        | `sudo systemctl stop tessellate-deploy.timer`      |
| Change how often it checks        | `OnCalendar=` in the timer, then `daemon-reload`   |

**Rolling back:** revert the bad commit on `main` and push (`git revert
<commit>`). The server deploys the revert like any other commit. Don't reset
the server's checkout by hand: the next run would pull `main` again anyway.
