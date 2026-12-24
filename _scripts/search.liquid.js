---
permalink: /assets/js/search-data.js
---
// Fills the search box (ctrl k). Edit the list in _data/search.yml.
const ninja = document.querySelector("ninja-keys");

ninja.data = [
  {%- for item in site.data.search -%}
    {
      id: "nav-{{ item.title | slugify }}",
      title: {{ item.title | jsonify }},
      handler: () => {
        window.location.href = {{ item.url | relative_url | jsonify }};
      },
    },
  {%- endfor -%}
];
