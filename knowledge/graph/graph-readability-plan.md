# Plan — Knowledge Graph Readability and Separability Optimization

This plan details the design and implementation steps to transform the massive 1,659-node knowledge graph into a highly separable, navigable, and beautiful visualization. 

---

## Top-Level Overview
With 1,659 nodes and 18,259 links, the graph can become a crowded "hairball" when all nodes are rendered simultaneously. To make it highly readable and pleasant to explore, we will implement three core interactive features:
1. **Application Filtering**: Allow toggling entire applications (e.g., hiding the reference app `help-desk` completely so the user can focus entirely on the `loan` application).
2. **Category/Type Filtering**: Turn the legend items into interactive checkboxes, letting users toggle off entire node classes (such as hiding `code` and `unit-test` nodes to instantly reveal the clean functional/business requirement structure).
3. **Dedicated Zoom Buttons & Wider Spacing**: Add Zoom In (`+`) and Zoom Out (`-`) buttons in the control panel for trackpad/mouse accessibility, and expand edge/spring lengths by 1.5× to 2× while reducing central gravity to let clusters spread out naturally.

---

## Sub-Tasks

### Sub-Task 1: Sidebar Control Panel Expansion
- **Intent**: Expand the sidebar UI to support new control categories (Application list, zoom controls) and make it scrollable so it never overflows the viewport.
- **Expected Outcomes**:
  - The control panel `#controls` has a scrollbar and is slightly wider (`220px`), fitting any screen size without clipping.
  - New headings and containers exist in `tools/graph_template.html` for **Applications**, **Zoom Controls**, and improved Legend checklists.
- **Todo List**:
  - [ ] Modify CSS styling for `#controls` to add `max-height: calc(100% - 24px); overflow-y: auto; width: 220px;`.
  - [ ] Add HTML container `<h4>Applications</h4> <div id="appToggles"></div>` under Search.
  - [ ] Add HTML buttons `<button id="zoomIn">Zoom +</button>` and `<button id="zoomOut">Zoom -</button>` at the bottom of `#controls`.
- **Relevant Context**: `tools/graph_template.html` (HTML body & CSS styles).
- **Status**: `[ ] pending`

### Sub-Task 2: Dynamic Legend & Application Filter Logic
- **Intent**: Extract applications dynamically from the dataset and set up active visible node/link selectors.
- **Expected Outcomes**:
  - Active checklists for both Applications and Legend category types.
  - Help functions `visibleNodes()` and `visibleEdges()` that compute current visible subgraphs in $O(1)$ lookup time.
- **Todo List**:
  - [ ] Initialize `nodeEnabled` map with all category keys set to `true`.
  - [ ] Extract unique application names from `DATA.nodes`, and populate `appEnabled` map with keys set to `true`.
  - [ ] Implement `isNodeAppVisible(n)` helper checking node kinds and app filters.
  - [ ] Implement `visibleNodes()` and `visibleEdges()` filter functions.
- **Relevant Context**: `tools/graph_template.html` (Javascript model section).
- **Status**: `[ ] pending`

### Sub-Task 3: Spacing and Physics Expansion
- **Intent**: Spatially separate nodes so they have much more room to breathe.
- **Expected Outcomes**:
  - Doubled/expanded spring lengths in `EDGE_LENGTH`.
  - Weaker gravity so clusters drift beautifully outward and stay separable.
  - Physics tick functions only simulate active, visible nodes (`vn` and `ve`), improving frame rates.
- **Todo List**:
  - [ ] Increase `EDGE_LENGTH` coordinates (`defines: 75`, `traces_to: 85`, `derives_from: 140`, `belongs_to: 180`, `references: 160`).
  - [ ] Update `tick()` to fetch active `visibleNodes()` and `visibleEdges()`.
  - [ ] Reduce gravity factor in `tick()` from `0.012` to `0.0035`.
  - [ ] Increase pre-settling ticks from `40` to `60` to accommodate the expanded layout space.
- **Relevant Context**: `tools/graph_template.html` (physics & tick functions).
- **Status**: `[ ] pending`

### Sub-Task 4: Zoom Controls & Filter Event Bindings
- **Intent**: Hook up UI check-boxes and zoom buttons to their model actions.
- **Expected Outcomes**:
  - Checking/unchecking a checkbox instantly fades and removes nodes/links and their physics forces.
  - Zooming in and out alters `view.k` centered around the screen midpoint.
  - The statistic counter dynamically reports visible node/link counts in real-time.
- **Todo List**:
  - [ ] Bind change events to `appToggles` to update `appEnabled` and trigger graph reheating.
  - [ ] Update Legend rendering to output checkbox-rows, binding their change events to `nodeEnabled`.
  - [ ] Bind click events on `#zoomIn` and `#zoomOut` to scale `view.k` centered around `(W/2, H/2)`.
  - [ ] Implement periodic `updateStats()` displaying active visible node and link count.
- **Relevant Context**: `tools/graph_template.html` (UI initialization & event binding).
- **Status**: `[ ] pending`

### Sub-Task 5: Refinement of Canvas Rendering Loops
- **Intent**: Adapt the Canvas drawing loop to iterate over the filtered visible elements, ensuring hidden entities completely vanish and zoom-dependent details scale perfectly.
- **Expected Outcomes**:
  - Only visible nodes and links are drawn on the canvas.
  - Hitting "Fit View" or "Re-shuffle" only affects the currently active visible nodes.
- **Todo List**:
  - [ ] Adapt `draw()` to fetch local `vn` and `ve` and use them for drawing nodes, lines, and text.
  - [ ] Adapt `fit()` to calculate viewport bounding boxes using only `vn`.
  - [ ] Compile the updated templates using `python3 tools/build_graph.py` and open the result.
- **Relevant Context**: `tools/graph_template.html` (render loops), `tools/build_graph.py`.
- **Status**: `[ ] pending`
