.PHONY: check sync deploy mirror-check feature-push pr merge

# Tests must describe the commit being pushed, so uncommitted changes stop here.
check:
	@test -z "$$(git status --porcelain)" || { echo "Commit or set aside your changes first" >&2; exit 1; }
	npm test
	npm run build
	python3 -m unittest tests.test_git_workflow tests.test_deploy

feature-push: check
	@branch=$$(git symbolic-ref --short HEAD) && test "$$branch" != main && git push -u gitea "HEAD:refs/heads/$$branch"

pr: feature-push
	python3 scripts/gitea_pr.py create

merge: check
	python3 scripts/gitea_pr.py merge
	$(MAKE) sync

sync:
	bash scripts/mirror-main.sh sync
	$(MAKE) deploy

deploy:
	bash scripts/deploy.sh publish

mirror-check:
	bash scripts/mirror-main.sh check
