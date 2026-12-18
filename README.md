# Dispatch Duel: Transportation Problem (initial solution)

Three dispatchers plan the same shipping job:
- **The rookie**: Northwest Corner Method
- **The bargain hunter**: Least Cost Method
- **The strategist**: Vogel's Approximation Method

Watch each one build its plan step by step on a route map and the tableau, then compare the total costs.

## Run it
Double-click `DispatchDuel.html` (any modern browser, no install, works offline).

A link can open a given problem, method and step, for example `DispatchDuel.html#p=unbal&m=vogel&s=3` (add `&edit` to open the editor, `&theme=light` or `&theme=dark`).

Developed by Menna Amer.

## Files
- `DispatchDuel.html`: the whole app in one file (built from `src/`)
- `src/solver.js`: the three methods, balancing (dummy row/column) and degeneracy handling
- `src/samples.js`: built-in problems
- `src/app.js`, `src/style.css`, `src/index.html`: the interface
- `build.py`: rebuilds `DispatchDuel.html` after editing `src/` (`python3 build.py`)
- `tests/test.js`: checks every method on every sample (`node tests/test.js`)
- `report/Transportation_Project_Report.docx` and `.pdf`: the project report
- `report/Dispatch_Duel_Sketchbook.pdf`: the hand-drawn style project sketchbook (7 pages)

## Results on the story problem (Delta relief run)
| Method | Total cost |
|---|---|
| Northwest Corner | 3,430 |
| Least Cost | 2,740 |
| Vogel | 2,680 |
