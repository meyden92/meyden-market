# Changelog

All notable changes to vinted-seller.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [semver](https://semver.org).

## [0.1.3] - 2026-12-17

### Changed

- `plugin.json` drops `$schema`, which claude.ai strips with an "unrecognized key" warning on every
  sync.

## [0.1.2] - 2026-12-08

### Changed

- `pricer` knows its 25-turn limit and returns what it has before reaching it.
- `listing` uses the pricer to keep page text out of the conversation and price several items in
  parallel; a single item may be priced directly. The price-half rule states its reason.
- `post` checks the filled form once at the end instead of a screenshot after every dropdown.

## [0.1.1] - 2026-12-08

### Changed

- `listing` sets `background: false`, so it stays in the conversation where Claude Code offers "Run in background" for a running skill (2.1.337).

## [0.1.0] - unreleased

### Added

- `listing` skill: German vinted.de listings from item photos; a folder of mixed photos is grouped into one listing per item after the user confirms the grouping.
- `post` skill (optional): fills the vinted.de upload form in the browser; the user publishes.
- `pricer` agent: price range from comparable vinted.de listings.
