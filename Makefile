.PHONY: check deploy feature-push pr merge sync mirror-check

# Tests must describe the commit being pushed, so uncommitted changes stop here.
check:
	@test -z "$$(git status --porcelain)" || { echo "Commit or set aside your changes first" >&2; exit 1; }
	npm run lint
	npm test
	npm run build
	python3 -m unittest tests.test_git_workflow tests.test_deploy tests.test_seal_token

deploy:
	bash scripts/deploy.sh publish

feature-push merge: check

# Shared push, merge and sync commands.
MIRROR = public
AFTER_SYNC = deploy
REPO_TOOLS ?= ../repo-tools
ifeq ($(wildcard $(REPO_TOOLS)/workflow.mk),)
feature-push pr merge sync mirror-check:
	@echo "Clone gitadmin/repo-tools from Gitea beside this repository, or set REPO_TOOLS" >&2; exit 1
else
include $(REPO_TOOLS)/workflow.mk
endif
