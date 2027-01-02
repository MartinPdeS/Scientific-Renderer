.DEFAULT_GOAL := check
PYTHON ?= python3
RELEASE_KIND := $(filter major minor patch,$(MAKECMDGOALS))

.PHONY: help coverage clean readme-check editable frontend frontend-check test check quality docs build readme release-check tag release major minor patch

help:
	@echo "Development: editable quality test coverage check docs build clean"
	@echo "Maintenance: readme readme-check release-check tag release"
	@echo "Browser: frontend frontend-check browser benchmark lab"

coverage:
	$(PYTHON) -m pytest --cov=scientific_renderer --cov-report=term-missing --cov-report=xml:coverage.xml

clean:
	$(RM) -r build dist htmlcov .pytest_cache .ruff_cache .coverage coverage.xml

editable:
	$(PYTHON) -m pip install --group dev -e ".[testing,documentation]"
	npm ci --prefix frontend

frontend:
	npm --prefix frontend test
	npm --prefix frontend run build

frontend-check:
	@set -eu; output=$$(mktemp -d); trap 'rm -rf "$$output"' EXIT; \
	STUDIO_OUT="$$output" $(MAKE) frontend; \
	for asset in "$$output"/*; do cmp "$$asset" "scientific_renderer/assets/$${asset##*/}" || { echo "Run make frontend to refresh the bundle"; exit 1; }; done

test:
	$(PYTHON) -m pytest

check: frontend-check quality test release-check
	$(PYTHON) tools/check_bundle.py

quality: readme-check
	$(PYTHON) -m ruff check scientific_renderer tests tools

readme-check:
	$(PYTHON) -m martinpdes_maintenance.cli readme --check

docs:
	$(PYTHON) -m sphinx -W --keep-going -b html docs/source build/docs

build: frontend
	$(PYTHON) -m build
	$(PYTHON) -m twine check --strict dist/*

readme:
	$(PYTHON) -m martinpdes_maintenance.cli readme

release-check:
	$(PYTHON) -m martinpdes_maintenance.cli check $(if $(VERSION),--version $(VERSION),)

tag:
	$(PYTHON) -m martinpdes_maintenance.cli tag "$(VERSION)"

release:
	@test "$(words $(RELEASE_KIND))" -eq 1 || { echo "usage: make release [patch|minor|major]" >&2; exit 2; }
	@set -eu; release_tag="$$($(PYTHON) -m martinpdes_maintenance.cli next $(RELEASE_KIND))"; \
	$(PYTHON) -m martinpdes_maintenance.cli tag "$$release_tag"; \
	git push origin HEAD "refs/tags/$$release_tag"

major minor patch:
	@:

.PHONY: benchmark browser lab
benchmark:
	cd frontend && node benchmark.mjs && node benchmark.mjs 708

browser:
	$(PYTHON) tools/check_volume.py
	$(PYTHON) tools/check_lab.py

lab:
	$(PYTHON) tools/export_lab.py
