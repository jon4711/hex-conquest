# Hex Conquest — web app (Milestone 3)

Plain static HTML/JS/CSS. No build step, no backend. Saves live in this browser's localStorage (key `hexconquest.save.v1`).

## Run locally
    cd /workspace/hex-conquest/web
    python3 -m http.server 8765
    # open http://localhost:8765 in Chrome, then Cast tab (or AirPlay-mirror) to the TV

Opening index.html directly from disk also works (no ES modules are used).

## Layout
- index.html, css/style.css
- js/data.js   terrain, board, hero, mission, shop prices, gear, colours and structure layout (tune numbers here)
- js/flagdata.js  generated: the home-town flag shade layer (tinted with the player colour at runtime)
- js/game.js   rules engine + localStorage save
- js/ui.js     screens, board rendering, 1920x1080 stage scaled to any screen
- assets/      web-optimized WebP art (tiles cut out from their square backgrounds; assets/buildings/ = the 12 building pieces)
- tools/prep_art.py  regenerates assets/ from /workspace/hex-conquest/art and the Kindred Codes tiles

## Tests
Headless playthrough (M1+M2 turn loop, M3 towns/camps/shop/colours; writes screenshots-m3/): /workspace/hex-conquest/m1-test/playthrough.js (Playwright + system Chrome; serve on :8765 first).
