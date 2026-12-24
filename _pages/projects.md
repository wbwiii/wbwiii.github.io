---
layout: page
title: projects
permalink: /projects/
description: Things I've built or am still building.
nav: true
nav_order: 3
---

<canvas id="quantum-bench" class="page-background" aria-hidden="true"></canvas>

{% include work_list.liquid %}

<div class="background-note">
  <p>Around this page: single photons crossing a quantum optics bench. Each one takes both paths at once, then lands in just one detector. <span class="hover-only">Hover over a project to turn the phase plate and change where they land.</span></p>
  <button type="button" id="bench-pause" class="background-pause">Pause background</button>
</div>

<script defer src="{{ '/assets/js/background-scene.js' | relative_url | bust_file_cache }}"></script>
<script defer src="{{ '/assets/js/quantum-bench.js' | relative_url | bust_file_cache }}"></script>
