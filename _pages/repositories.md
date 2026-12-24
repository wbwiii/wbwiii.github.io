---
layout: page
permalink: /repositories/
title: repos
nav: true
nav_order: 4
description: >-
  You're stepping into my workshop — this is where ideas become code.
  Experiments, building blocks, and infrastructure live here.
  Some repositories are polished, others are exploratory,
  but all reflect how I build systems.

---

<canvas id="neural-net" class="page-background" aria-hidden="true"></canvas>

{% if site.data.repositories.github_users %}

## GitHub users

<div class="repositories d-flex flex-wrap flex-md-row flex-column justify-content-between align-items-center">
  {% for user in site.data.repositories.github_users %}
    {% include repository/repo_user.liquid username=user %}
  {% endfor %}
</div>

---

{% if site.repo_trophies.enabled %}
{% for user in site.data.repositories.github_users %}
{% if site.data.repositories.github_users.size > 1 %}

  <h4>{{ user }}</h4>
  {% endif %}
  <div class="repositories d-flex flex-wrap flex-md-row flex-column justify-content-between align-items-center">
  {% include repository/repo_trophies.liquid username=user %}
  </div>

---

{% endfor %}
{% endif %}
{% endif %}

{% if site.data.repositories.github_repos %}

## GitHub Repositories

<div class="repositories d-flex flex-wrap flex-md-row flex-column justify-content-between align-items-center">
  {% for repo in site.data.repositories.github_repos %}
    {% include repository/repo.liquid repository=repo %}
  {% endfor %}
</div>
{% endif %}

<div class="background-note">
  <p>Behind this page: a small neural network learning to tell two groups of points apart, training live in your browser.</p>
  <div class="background-buttons">
    <button type="button" id="net-again" class="background-pause">Train on new data</button>
    <button type="button" id="net-pause" class="background-pause">Pause background</button>
  </div>
</div>

<script defer src="{{ '/assets/js/background-scene.js' | relative_url | bust_file_cache }}"></script>
<script defer src="{{ '/assets/js/neural-net.js' | relative_url | bust_file_cache }}"></script>
