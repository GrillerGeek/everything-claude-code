# December 1 dependency follow-up

The declared Yarn 4.9.2 lock and the npm lock are both used: the CI matrix runs
Yarn installation and `npm ci`. Both graphs patch cross-spawn to 7.1.2 within
existing parent ranges. The declared Yarn CLI's SHA512 matches the checksum in
`packageManager`. Isolated benign Windows batch fixtures for that version test
literal argument forwarding, canary containment and newline rejection.

Ordinary compatible resolution also updates vulnerable transitive packages,
including fast-uri to 3.1.9, brace-expansion patches, linkify-it 5.0.2 and ESLint
9.39.5. Canonical npm registry metadata is used explicitly: the default Yarn
mirror retained older versions. No dependency override, forced audit fix,
manifest-range widening, or application installation is included.

Both production registry audits are zero after the supported updates. Full
audits retain development findings, including the markdownlint-cli 0.47
dependency pins, c8/test-exclude's glob/minimatch ranges and the current
micromark math extension's KaTeX 0.16 range. Current markdownlint-cli 0.50 and
c8 12 require newer Node versions than this repository's supported Node 18
matrix; these tool/runtime migrations are not folded into the lock repair.
Zero production matches do not establish runtime reachability or clearance of
the complete plugin, Rust, OpenCode or Python graphs.

Clean Yarn immutable installation and the npm graph checks pass with package
build scripts disabled. In isolated Windows profiles, the unchanged baseline
and both candidate graphs each report 1668 passing tests and four broken-symlink
fixture failures. The normal Windows PATHEXT environment is supplied; earlier
harness results without it are retained separately.
The baseline has nine existing module-parser errors. The candidate configures
.mjs files as their existing ES module format and removes unused bindings,
retaining the existing render exports, arities and outputs in synthetic
comparison fixtures. ESLint now reports zero errors and three warnings. The
next Markdown lint stage exposed 85 existing errors across 22 documentation
files. Routine formatting, TOC anchors, a table pipe escape and the missing
Portuguese eval-template fence are repaired without removing example content.
All other fenced examples retain their exact parsed content. Full ESLint and
Markdown lint now pass; no assertion, test or lint rule is suppressed. Exact
normal CI remains a merge gate.

Validation uses temporary HOME, USERPROFILE and data directories without
provider credentials or ambient agent configuration. Hook tests exercise
disposable fixtures; no live assistant installation, user hook activation,
provider action, production message or release was performed. Source changes
do not establish an updated installed plugin or deployed runtime.
