# Cereal Space

A 3D companion to [Ranking American Breakfast Cereals](https://taliahonikman.substack.com/p/ranking-american-breakfast-cereals). Open `index.html` in a browser. Three.js r128 and fonts load from CDNs; the score table, tier filters, and name search work without WebGL or Three.js.

Drag to rotate, tap or point at a cereal to see its scores, use the tier buttons to filter, and search by name. Name search and tier filters narrow the chart and the table together; headings sort its numeric columns. The table opens automatically if the chart cannot load. The axes measure structural integrity, milk palatability, and dry merit; sphere size represents cartoon effect. Point positions are jittered to separate overlapping scores. The essay explains the ratings and methodology.

## Checking changes

Run `node --test test/chart.test.cjs` with Node.js (no npm install). It exercises the page script with DOM and renderer doubles, including missing WebGL, filtering, numeric sorting, and resized pointer coordinates.

For a browser smoke test, narrow and widen the window after loading, then hover or tap a point near the chart edge. Block the Three.js request and reload to check that the table opens and search/filtering still works.
