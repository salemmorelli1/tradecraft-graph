# Midnight Masquerade · Tradecraft Graph

Eight masks are seated around a ballroom. Identify the four secret roles before your rival takes the third jewel. Choose a bot level from 1 to 10, take turns on one device or solve a timed mystery.

The [rules engine](src/tradecraft_graph/web/rules.js) maintains a distribution over 1,680 possible casts. Run `node scripts/balance.cjs 300` to reproduce the [paired case benchmark](docs/balance.csv).

![A masked guest examines a ruby in the ballroom](src/tradecraft_graph/web/ball.webp)
