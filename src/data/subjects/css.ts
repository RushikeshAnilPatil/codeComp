import type { SubjectDefinition } from './types';

export const cssSubject: SubjectDefinition = {
  id: 'css',
  name: 'CSS',
  shortName: 'CSS',
  tagline: 'Specificity, Flexbox, Grid & live styling',
  color: '#38bdf8',
  gradient: 'from-sky-500/20 via-blue-500/10 to-transparent',
  iconName: 'palette',
  runnerType: 'web-lab',
  enabled: true,
  order: 3,
  topics: [
    { id: 'selectors', name: 'Selectors & Cascade', description: 'Specificity, combinators & inheritance' },
    { id: 'box-model', name: 'Box Model & Units', description: 'padding, border, margin, rem/em/vh' },
    { id: 'layout', name: 'Flexbox & Grid', description: 'Alignment, tracks, gaps & wrapping' },
    { id: 'responsive', name: 'Position & Responsive', description: 'position, z-index & media queries' },
  ],
  questions: [
    {
      id: 'css-1',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'easy',
      type: 'mcq',
      language: 'css',
      title: 'Highest Selector Specificity',
      prompt: 'Which CSS selector has the highest specificity?',
      options: ['div p', '.card .title', '#header', 'h1:hover'],
      correctIndex: 2,
      explanation: 'An ID selector (#header) has specificity (1,0,0), which outranks classes (0,2,0), pseudo-classes (0,1,1), and elements (0,0,2).',
    },
    {
      id: 'css-2',
      subjectId: 'css',
      topic: 'box-model',
      difficulty: 'easy',
      type: 'fill-code',
      language: 'css',
      title: 'Predictable Box Sizing',
      prompt: 'Fill in the value so width includes padding and border.',
      codeTemplate: `* {
  box-sizing: {{0}};
}`,
      blanks: [{ id: 'b0', placeholder: 'value', accepted: ['border-box'] }],
      solutionCode: `* {\n  box-sizing: border-box;\n}`,
      explanation: '`border-box` keeps declared width/height inclusive of padding and border, preventing layout overflow surprises.',
    },
    {
      id: 'css-3',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'easy',
      type: 'mcq',
      language: 'css',
      title: 'Flexbox Main-Axis Alignment',
      prompt: 'In a default row flex container, which property centers items horizontally?',
      options: ['align-items: center', 'justify-content: center', 'text-align: center', 'place-self: center'],
      correctIndex: 1,
      explanation: '`justify-content` controls alignment along the main axis (horizontal when flex-direction is row).',
    },
    {
      id: 'css-4',
      subjectId: 'css',
      topic: 'box-model',
      difficulty: 'easy',
      type: 'output-trace',
      language: 'css',
      title: 'Total Rendered Width',
      prompt: 'With default `content-box`, what is the total horizontal width of `.box`?',
      code: `.box {
  width: 200px;
  padding: 20px;
  border: 5px solid black;
}`,
      options: ['200px', '225px', '245px', '250px'],
      correctIndex: 2 + 1 as 3,
      explanation: 'Under content-box: 200 + (20 * 2 padding) + (5 * 2 border) = 250px.',
    },
    {
      id: 'css-5',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'easy',
      type: 'bug-hunt',
      language: 'css',
      title: 'Missing Unit on Width',
      prompt: 'Click the line with an invalid CSS length value.',
      code: `.card {
  width: 300;
  padding: 16px;
  color: #111827;
}`,
      buggyLine: 2,
      hint: 'Non-zero lengths require a unit like px, rem, or %.',
      fixSnippet: '  width: 300px;',
      explanation: 'Only zero (`0`) may omit a unit in CSS. `width: 300;` is ignored by the browser.',
    },
    {
      id: 'css-6',
      subjectId: 'css',
      topic: 'box-model',
      difficulty: 'easy',
      type: 'mcq',
      language: 'css',
      title: 'rem vs em Units',
      prompt: 'What is `1rem` relative to?',
      options: [
        'The parent element font-size',
        'The root <html> element font-size',
        'The viewport width',
        'The body line-height',
      ],
      correctIndex: 1,
      explanation: '`rem` stands for "root em" and always scales relative to the <html> element’s font-size (typically 16px).',
    },
    {
      id: 'css-7',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'easy',
      type: 'fill-code',
      language: 'css',
      title: 'Even Grid Columns',
      prompt: 'Create a 3-column grid where each column takes equal fractional space.',
      codeTemplate: `.grid {
  display: grid;
  grid-template-columns: repeat(3, {{0}});
}`,
      blanks: [{ id: 'b0', placeholder: 'unit', accepted: ['1fr'] }],
      solutionCode: `.grid {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n}`,
      explanation: 'The `fr` unit distributes available free space in the grid container proportionally.',
    },
    {
      id: 'css-8',
      subjectId: 'css',
      topic: 'responsive',
      difficulty: 'easy',
      type: 'mcq',
      language: 'css',
      title: 'Sticky Positioning Requirement',
      prompt: 'What must you specify alongside `position: sticky` for it to stick while scrolling?',
      options: ['display: flex', 'An offset like top: 0', 'float: left', 'overflow: hidden on the parent'],
      correctIndex: 1,
      explanation: '`position: sticky` requires at least one threshold offset (top, right, bottom, or left) to know when to stick.',
    },
    {
      id: 'css-9',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'medium',
      type: 'output-trace',
      language: 'css',
      title: 'Specificity Battle',
      prompt: 'What color will `<p class="note" id="lead">Hi</p>` render?',
      code: `#lead { color: skyblue; }
p.note { color: orange; }
.note { color: lime; }`,
      options: ['skyblue', 'orange', 'lime', 'black'],
      correctIndex: 0,
      explanation: '#lead has an ID selector (1,0,0), which beats p.note (0,1,1) and .note (0,1,0) regardless of source order.',
    },
    {
      id: 'css-10',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'medium',
      type: 'output-trace',
      language: 'css',
      title: 'Flex Column Axes Swap',
      prompt: 'In this flex container, which axis does `align-items: center` center along?',
      code: `.stack {
  display: flex;
  flex-direction: column;
  align-items: center;
}`,
      options: ['Vertical axis', 'Horizontal axis', 'Z-axis', 'Neither axis'],
      correctIndex: 1,
      explanation: 'Switching `flex-direction` to `column` makes the main axis vertical and the cross axis (`align-items`) horizontal.',
    },
    {
      id: 'css-11',
      subjectId: 'css',
      topic: 'responsive',
      difficulty: 'medium',
      type: 'mcq',
      language: 'css',
      title: 'Containing Block for Absolute',
      prompt: 'A child with `position: absolute; top: 0;` positions itself relative to which ancestor?',
      options: [
        'Always the <body>',
        'Its immediate parent element',
        'The nearest ancestor with position other than static (or viewport if none)',
        'The nearest flex container',
      ],
      correctIndex: 2,
      explanation: 'Absolutely positioned elements anchor to the nearest positioned ancestor (relative, absolute, fixed, or sticky).',
    },
    {
      id: 'css-12',
      subjectId: 'css',
      topic: 'box-model',
      difficulty: 'medium',
      type: 'output-trace',
      language: 'css',
      title: 'Vertical Margin Collapse',
      prompt: 'What is the vertical gap between these two stacked `<p>` elements?',
      code: `p.top { margin-bottom: 24px; }
p.bottom { margin-top: 16px; }`,
      options: ['40px', '24px', '16px', '8px'],
      correctIndex: 1,
      explanation: 'Adjacent vertical block margins collapse to the larger of the two values: max(24px, 16px) = 24px.',
    },
    {
      id: 'css-13',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'medium',
      type: 'bug-hunt',
      language: 'css',
      title: 'Pseudo-Element Double Colon Syntax',
      prompt: 'Click the line that tries to use `content` on the wrong pseudo-class selector.',
      code: `.badge {
  position: relative;
}
.badge:hover {
  background: #0ea5e9;
  content: "NEW";
}`,
      buggyLine: 6,
      hint: 'The `content` property only works on ::before and ::after pseudo-elements.',
      fixSnippet: '  /* Move content to .badge::after */',
      explanation: '`content` has no effect on normal elements or `:hover`; it requires a pseudo-element such as `::before` or `::after`.',
    },
    {
      id: 'css-14',
      subjectId: 'css',
      topic: 'responsive',
      difficulty: 'medium',
      type: 'fill-code',
      language: 'css',
      title: 'Mobile-First Media Query',
      prompt: 'Apply the rule on screens 768px wide and larger.',
      codeTemplate: `@media ({{0}}: 768px) {
  .grid { grid-template-columns: repeat(2, 1fr); }
}`,
      blanks: [{ id: 'b0', placeholder: 'feature', accepted: ['min-width'] }],
      solutionCode: `@media (min-width: 768px) {\n  .grid { grid-template-columns: repeat(2, 1fr); }\n}`,
      explanation: '`min-width: 768px` is the mobile-first breakpoint targeting tablets and larger screens.',
    },
    {
      id: 'css-15',
      subjectId: 'css',
      topic: 'responsive',
      difficulty: 'medium',
      type: 'mcq',
      language: 'css',
      title: 'Why z-index Sometimes Fails',
      prompt: 'When does `z-index: 999` have NO effect on an element?',
      options: [
        'When the element has position: static (default) and is not a flex/grid item',
        'When the element has a background color',
        'When the element is a <div>',
        'When z-index is larger than 100',
      ],
      correctIndex: 0,
      explanation: '`z-index` only applies to positioned elements (relative, absolute, fixed, sticky) or flex/grid children.',
    },
    {
      id: 'css-16',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'medium',
      type: 'mcq',
      language: 'css',
      title: 'Space Between Flex Items',
      prompt: 'What is the cleanest way to add 12px spacing ONLY between flex or grid items (no outer edge margin)?',
      options: ['margin: 12px', 'gap: 12px', 'padding: 12px', 'border-spacing: 12px'],
      correctIndex: 1,
      explanation: '`gap` adds consistent gutters strictly between sibling items without pushing against container edges.',
    },
    {
      id: 'css-17',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'hard',
      type: 'output-trace',
      language: 'css',
      title: 'Child vs Descendant Combinator',
      prompt: 'Which element turns red?',
      code: `.nav > a { color: red; }

<div class="nav">
  <a href="#">Home</a>
  <div><a href="#">Deep</a></div>
</div>`,
      options: ['Only Home', 'Only Deep', 'Both Home and Deep', 'Neither'],
      correctIndex: 0,
      explanation: 'The child combinator `>` matches only direct children of `.nav`, so only "Home" turns red.',
    },
    {
      id: 'css-18',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'hard',
      type: 'mcq',
      language: 'css',
      title: 'Flex Shorthand Meaning',
      prompt: 'What does `flex: 1` expand to?',
      options: ['flex: 1 0 auto', 'flex: 1 1 0%', 'flex: 1 1 auto', 'flex: 0 1 100%'],
      correctIndex: 1,
      explanation: '`flex: 1` sets `flex-grow: 1`, `flex-shrink: 1`, and `flex-basis: 0%` so items share remaining space equally.',
    },
    {
      id: 'css-19',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'hard',
      type: 'mcq',
      language: 'css',
      title: 'CSS Custom Property Fallback',
      prompt: 'How do you provide a fallback value `#38bdf8` if `--accent` is undefined?',
      options: ['var(--accent || #38bdf8)', 'var(--accent, #38bdf8)', 'var(--accent ?? #38bdf8)', '--accent || #38bdf8'],
      correctIndex: 1,
      explanation: 'The second comma-separated argument in `var(--name, fallback)` is used when the custom property is unset.',
    },
    {
      id: 'css-20',
      subjectId: 'css',
      topic: 'responsive',
      difficulty: 'hard',
      type: 'bug-hunt',
      language: 'css',
      title: 'Sticky Broken by Overflow',
      prompt: 'Click the line in the wrapper rule that prevents `.header` from sticking.',
      code: `.wrapper {
  height: 400px;
  overflow: hidden;
}
.header {
  position: sticky;
  top: 0;
}`,
      buggyLine: 3,
      hint: 'Check what `overflow` does to sticky ancestors.',
      fixSnippet: '  overflow: auto;',
      explanation: 'Setting `overflow: hidden` on an ancestor disables sticky positioning relative to the viewport scroll container.',
    },
    {
      id: 'css-21',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'hard',
      type: 'fill-code',
      language: 'css',
      title: 'Responsive Auto-Fit Grid',
      prompt: 'Complete the CSS function so columns wrap automatically with a minimum width of 200px.',
      codeTemplate: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, {{0}}(200px, 1fr));
}`,
      blanks: [{ id: 'b0', placeholder: 'function', accepted: ['minmax'] }],
      solutionCode: `.cards {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));\n}`,
      explanation: '`minmax(200px, 1fr)` ensures each card stays at least 200px wide while stretching evenly to fill extra space.',
    },
    {
      id: 'css-22',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'medium',
      type: 'live-code',
      language: 'css',
      webLabMode: 'css',
      title: 'Center a Pill Button with Flexbox',
      prompt: 'Update `.stage` CSS to use Flexbox and center `.btn` both horizontally and vertically with a height of `140px`.',
      starterCode: `.stage {
  height: 140px;
  background: #e2e8f0;
  border-radius: 10px;
}
.btn {
  padding: 10px 20px;
  border-radius: 999px;
  background: #0ea5e9;
  color: #fff;
  font-weight: 700;
  border: none;
}`,
      targetHtml: `<div class="stage"><button class="btn">Duel Now</button></div>`,
      targetCss: `.stage {
  height: 140px;
  background: #e2e8f0;
  border-radius: 10px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.btn {
  padding: 10px 20px;
  border-radius: 999px;
  background: #0ea5e9;
  color: #fff;
  font-weight: 700;
  border: none;
}`,
      solutionCode: `.stage {
  height: 140px;
  background: #e2e8f0;
  border-radius: 10px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.btn {
  padding: 10px 20px;
  border-radius: 999px;
  background: #0ea5e9;
  color: #fff;
  font-weight: 700;
  border: none;
}`,
      webAssertions: [
        { description: '.stage uses display: flex', kind: 'css-prop', selector: '.stage', cssProp: 'display', cssValueIncludes: 'flex' },
        { description: '.stage sets justify-content: center', kind: 'css-prop', selector: '.stage', cssProp: 'justify-content', cssValueIncludes: 'center' },
        { description: '.stage sets align-items: center', kind: 'css-prop', selector: '.stage', cssProp: 'align-items', cssValueIncludes: 'center' },
      ],
      explanation: 'Flexbox with `justify-content: center` and `align-items: center` cleanly centers children on both axes.',
    },
    {
      id: 'css-23',
      subjectId: 'css',
      topic: 'layout',
      difficulty: 'medium',
      type: 'live-code',
      language: 'css',
      webLabMode: 'css',
      title: 'Two-Column Dashboard Grid',
      prompt: 'Style `.board` with CSS Grid: `display: grid`, `grid-template-columns: repeat(2, 1fr)`, and `gap: 12px`.',
      starterCode: `.board {
  /* Convert to a 2-column grid with 12px gap */
}
.tile {
  background: #0f172a;
  color: #38bdf8;
  padding: 18px;
  border-radius: 10px;
  font-weight: 700;
  text-align: center;
}`,
      targetHtml: `<div class="board"><div class="tile">Rank #1</div><div class="tile">Streak x5</div><div class="tile">XP 1240</div><div class="tile">Wins 18</div></div>`,
      targetCss: `.board {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.tile {
  background: #0f172a;
  color: #38bdf8;
  padding: 18px;
  border-radius: 10px;
  font-weight: 700;
  text-align: center;
}`,
      solutionCode: `.board {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.tile {
  background: #0f172a;
  color: #38bdf8;
  padding: 18px;
  border-radius: 10px;
  font-weight: 700;
  text-align: center;
}`,
      webAssertions: [
        { description: '.board uses display: grid', kind: 'css-prop', selector: '.board', cssProp: 'display', cssValueIncludes: 'grid' },
        { description: '.board defines 2 equal columns', kind: 'css-prop', selector: '.board', cssProp: 'grid-template-columns', cssValueIncludes: '1fr' },
        { description: '.board sets gap: 12px', kind: 'css-prop', selector: '.board', cssProp: 'gap', cssValueIncludes: '12px' },
      ],
      explanation: 'CSS Grid makes equal multi-column dashboards trivial with `repeat(2, 1fr)` and `gap`.',
    },
    {
      id: 'css-24',
      subjectId: 'css',
      topic: 'selectors',
      difficulty: 'hard',
      type: 'output-trace',
      language: 'css',
      title: 'Where Pseudo-Class Zero Specificity',
      prompt: 'What is the specificity of `:where(#hero .title)`?',
      code: `:where(#hero .title) { color: gray; }
.title { color: green; }`,
      options: ['(1,1,0)', '(0,1,0)', '(0,0,0)', '(1,0,0)'],
      correctIndex: 2,
      explanation: '`:where()` always has specificity (0,0,0), making it ideal for easily overridable base styles.',
    },
    {
      id: 'css-25',
      subjectId: 'css',
      topic: 'box-model',
      difficulty: 'easy',
      type: 'mcq',
      language: 'css',
      title: 'Hiding While Keeping Space',
      prompt: 'Which CSS declaration hides an element visually while still reserving its layout space?',
      options: ['display: none', 'visibility: hidden', 'position: absolute', 'content: ""'],
      correctIndex: 1,
      explanation: '`visibility: hidden` keeps the element’s box in the layout flow, unlike `display: none` which removes it completely.',
    },
  ],
};
