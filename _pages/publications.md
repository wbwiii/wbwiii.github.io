---
layout: page
permalink: /publications/
title: publications
description: Papers and talks, newest first.
nav: true
nav_order: 2
---

<!-- _pages/publications.md -->

<!-- Starfield background -->

<canvas id="starfield" class="page-background" aria-hidden="true"></canvas>
<script defer src="{{ '/assets/js/starfield.js' | relative_url | bust_file_cache }}"></script>

<!-- Bibsearch Feature -->

<div class="publication-tools">
{% include bib_search.liquid %}
<button type="button" id="starfield-pause" class="background-pause">Pause background</button>
</div>

<div class="publications">

{% bibliography %}

</div>
