#!/bin/sh
# Writes <slug>/index.html from a prose fragment on stdin: tools/page.sh <slug> "<title>" < prose.html
# The title is only the fallback before the script runs; the catalog decides what is shown.
slug="$1"; title="$2"
mkdir -p "$(dirname "$0")/../$slug"
{
cat <<HEAD
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$title · Optics animations</title>
<script src="../assets/boot.js"></script>
<link rel="stylesheet" href="../assets/site.css">
</head>
<body data-root="../">
<main>
<div id="stage"></div>

<div class="prose">
HEAD
cat
cat <<'TAIL'
</div>
</main>
<script type="module" src="./main.js"></script>
</body>
</html>
TAIL
} > "$(dirname "$0")/../$slug/index.html"
