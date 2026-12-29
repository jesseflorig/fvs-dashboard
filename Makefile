.PHONY: sync deploy mirror-check feature-push pr merge

feature-push:
	@branch=$$(git symbolic-ref --short HEAD) && test "$$branch" != main && git push -u gitea "HEAD:refs/heads/$$branch"

pr: feature-push
	python3 scripts/gitea_pr.py create

merge:
	python3 scripts/gitea_pr.py merge
	$(MAKE) sync

sync:
	bash scripts/mirror-main.sh sync
	$(MAKE) deploy

deploy:
	bash scripts/deploy.sh publish

mirror-check:
	bash scripts/mirror-main.sh check
