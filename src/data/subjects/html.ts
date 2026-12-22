import type { SubjectDefinition } from './types';

export const htmlSubject: SubjectDefinition = {
  id: 'html',
  name: 'HTML',
  shortName: 'HTML',
  tagline: 'Semantics, forms, accessibility & live DOM',
  color: '#fb923c',
  gradient: 'from-orange-500/20 via-amber-500/10 to-transparent',
  iconName: 'code-2',
  runnerType: 'web-lab',
  enabled: true,
  order: 2,
  topics: [
    { id: 'semantics', name: 'Semantic HTML', description: 'Landmarks, headings & document outline' },
    { id: 'forms', name: 'Forms & Inputs', description: 'Validation, labels, types & submission' },
    { id: 'a11y', name: 'Accessibility', description: 'ARIA, alt text, keyboard & screen readers' },
    { id: 'media-tables', name: 'Links, Tables & Meta', description: 'Hyperlinks, structured tables & SEO meta' },
  ],
  questions: [
    {
      id: 'html-1',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'easy',
      type: 'mcq',
      language: 'html',
      title: 'Primary Page Content Landmark',
      prompt: 'Which semantic tag represents the dominant unique content of a document?',
      options: ['<section>', '<main>', '<div id="main">', '<article>'],
      correctIndex: 1,
      explanation: '<main> identifies the primary content of the <body> and helps screen readers jump directly to it.',
    },
    {
      id: 'html-2',
      subjectId: 'html',
      topic: 'a11y',
      difficulty: 'easy',
      type: 'mcq',
      language: 'html',
      title: 'Image Accessibility Attribute',
      prompt: 'Which attribute provides alternative text when an image fails to load or for screen readers?',
      options: ['title', 'caption', 'alt', 'label'],
      correctIndex: 2,
      explanation: 'The `alt` attribute gives meaningful text fallback for visually impaired users and broken image states.',
    },
    {
      id: 'html-3',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'easy',
      type: 'fill-code',
      language: 'html',
      title: 'Link Label to Input',
      prompt: 'Connect the <label> explicitly to the input with id="email".',
      codeTemplate: `<label {{0}}="email">Email</label>
<input id="email" type="email" required />`,
      blanks: [{ id: 'b0', placeholder: 'attr', accepted: ['for'] }],
      solutionCode: `<label for="email">Email</label>\n<input id="email" type="email" required />`,
      explanation: 'The label `for` attribute must match the target input’s `id` for click focus and accessibility.',
    },
    {
      id: 'html-4',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'easy',
      type: 'bug-hunt',
      language: 'html',
      title: 'Misplaced Closing Tag',
      prompt: 'Click the line with improper tag nesting.',
      code: `<article>
  <h2>Campus Fest</h2>
  <p><strong>PW IOI Pune</p></strong>
</article>`,
      buggyLine: 3,
      hint: 'Tags must close in reverse order of opening (LIFO).',
      fixSnippet: '  <p><strong>PW IOI Pune</strong></p>',
      explanation: '<strong> opened inside <p>, so </strong> must close before </p>.',
    },
    {
      id: 'html-5',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'easy',
      type: 'mcq',
      language: 'html',
      title: 'Ordered List Tag',
      prompt: 'Which HTML element creates a numbered list?',
      options: ['<ul>', '<ol>', '<dl>', '<list>'],
      correctIndex: 1,
      explanation: '<ol> renders an ordered (numbered) list, whereas <ul> renders a bulleted list.',
    },
    {
      id: 'html-6',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'easy',
      type: 'mcq',
      language: 'html',
      title: 'Masked Password Field',
      prompt: 'Which input type hides characters typed by the user?',
      options: ['text', 'hidden', 'password', 'secret'],
      correctIndex: 2,
      explanation: 'type="password" masks typed characters in the UI while keeping the field editable.',
    },
    {
      id: 'html-7',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'easy',
      type: 'fill-code',
      language: 'html',
      title: 'Open Link in New Tab Safely',
      prompt: 'Fill in the attribute to open the link in a new browser tab.',
      codeTemplate: `<a href="https://pwioi.com" {{0}}="_blank" rel="noopener noreferrer">PW IOI</a>`,
      blanks: [{ id: 'b0', placeholder: 'attr', accepted: ['target'] }],
      solutionCode: `<a href="https://pwioi.com" target="_blank" rel="noopener noreferrer">PW IOI</a>`,
      explanation: 'target="_blank" opens the URL in a new tab; pairing with rel="noopener noreferrer" prevents reverse tabnabbing.',
    },
    {
      id: 'html-8',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'easy',
      type: 'output-trace',
      language: 'html',
      title: 'Default Button Type Inside Form',
      prompt: 'What happens when a user clicks this button inside a <form>?',
      code: `<form action="/login">
  <input name="user" />
  <button>Cancel</button>
</form>`,
      options: [
        'Nothing happens',
        'It resets the form fields',
        'It submits the form',
        'It clears localStorage',
      ],
      correctIndex: 2,
      explanation: 'Inside a <form>, a <button> defaults to type="submit" unless you explicitly set type="button".',
    },
    {
      id: 'html-9',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'medium',
      type: 'mcq',
      language: 'html',
      title: 'Self-Contained Content Element',
      prompt: 'Which element best wraps a standalone blog post or news card that makes sense on its own?',
      options: ['<aside>', '<article>', '<span>', '<footer>'],
      correctIndex: 1,
      explanation: '<article> represents independent, self-contained content suitable for syndication or reuse.',
    },
    {
      id: 'html-10',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'medium',
      type: 'bug-hunt',
      language: 'html',
      title: 'Duplicate Radio Name Bug',
      prompt: 'Click the line that breaks mutually exclusive radio selection.',
      code: `<form>
  <input type="radio" name="track" value="ai" /> AI
  <input type="radio" name="tracks" value="web" /> Web
  <button type="submit">Save</button>
</form>`,
      buggyLine: 3,
      hint: 'Compare the `name` attribute of both radio buttons.',
      fixSnippet: '  <input type="radio" name="track" value="web" /> Web',
      explanation: 'Radio buttons belong to the same group only when they share the exact same `name` attribute ("track").',
    },
    {
      id: 'html-11',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'medium',
      type: 'mcq',
      language: 'html',
      title: 'Responsive Viewport Meta Tag',
      prompt: 'Why is `<meta name="viewport" content="width=device-width, initial-scale=1.0">` essential?',
      options: [
        'It enables JavaScript ES modules',
        'It makes mobile browsers match CSS pixels to device width instead of zooming out',
        'It automatically compresses images',
        'It disables dark mode',
      ],
      correctIndex: 1,
      explanation: 'Without the viewport meta tag, mobile browsers render pages at ~980px virtual width and shrink everything down.',
    },
    {
      id: 'html-12',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'medium',
      type: 'fill-code',
      language: 'html',
      title: 'Table Header Cell',
      prompt: 'Use the proper semantic tag for a table column header cell.',
      codeTemplate: `<table>
  <thead>
    <tr>
      <{{0}} scope="col">Student</{{0}}>
    </tr>
  </thead>
</table>`,
      blanks: [{ id: 'b0', placeholder: 'tag', accepted: ['th'] }],
      solutionCode: `<table>\n  <thead>\n    <tr>\n      <th scope="col">Student</th>\n    </tr>\n  </thead>\n</table>`,
      explanation: '<th> denotes a header cell, and scope="col" clarifies it heads the entire column for assistive tech.',
    },
    {
      id: 'html-13',
      subjectId: 'html',
      topic: 'a11y',
      difficulty: 'medium',
      type: 'mcq',
      language: 'html',
      title: 'Icon-Only Button Accessibility',
      prompt: 'How should you label a button that contains only a search icon SVG and no visible text?',
      options: [
        'Add placeholder="Search"',
        'Add aria-label="Search"',
        'Add alt="Search" on the button',
        'Leave it blank',
      ],
      correctIndex: 1,
      explanation: '`aria-label` supplies an accessible name for icon-only buttons; `alt` is not valid on <button>.',
    },
    {
      id: 'html-14',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'medium',
      type: 'output-trace',
      language: 'html',
      title: 'Heading Hierarchy Check',
      prompt: 'What is the main accessibility issue with this snippet?',
      code: `<h1>CodeComp</h1>
<h4>Leaderboard</h4>
<p>Top coders this week</p>`,
      options: [
        'There is no <footer>',
        'It skips heading levels h2 and h3',
        '<p> cannot follow <h4>',
        '<h1> must be inside <nav>',
      ],
      correctIndex: 1,
      explanation: 'Skipping from <h1> straight to <h4> breaks logical document outline navigation for screen reader users.',
    },
    {
      id: 'html-15',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'medium',
      type: 'bug-hunt',
      language: 'html',
      title: 'Missing Name Attribute on Submit',
      prompt: 'Click the input that will NOT be sent in the form submission payload.',
      code: `<form method="POST" action="/apply">
  <input type="text" name="fullName" value="Riya" />
  <input type="email" id="studentEmail" value="riya@pwioi.edu" />
  <button type="submit">Apply</button>
</form>`,
      buggyLine: 3,
      hint: 'Form data keys come from which attribute?',
      fixSnippet: '  <input type="email" id="studentEmail" name="email" value="riya@pwioi.edu" />',
      explanation: 'Only inputs with a `name` attribute are included in submitted form data; `id` alone is not sent.',
    },
    {
      id: 'html-16',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'medium',
      type: 'mcq',
      language: 'html',
      title: 'Script Defer vs Async',
      prompt: 'How does `<script defer src="app.js"></script>` behave?',
      options: [
        'Blocks HTML parsing until downloaded and run',
        'Downloads in parallel and executes after HTML parsing finishes, preserving order',
        'Executes immediately as soon as download finishes, unordered',
        'Only runs on click events',
      ],
      correctIndex: 1,
      explanation: '`defer` downloads scripts in parallel and runs them in document order right before DOMContentLoaded.',
    },
    {
      id: 'html-17',
      subjectId: 'html',
      topic: 'a11y',
      difficulty: 'hard',
      type: 'mcq',
      language: 'html',
      title: 'Decorative Image Alt Value',
      prompt: 'What should the `alt` attribute be for a purely decorative divider graphic?',
      options: ['alt="image"', 'alt="" (empty string)', 'Omit the alt attribute completely', 'alt="decorative divider graphic"'],
      correctIndex: 1,
      explanation: 'An empty `alt=""` tells screen readers to skip the decorative image. Omitting `alt` causes them to read the filename.',
    },
    {
      id: 'html-18',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'hard',
      type: 'fill-code',
      language: 'html',
      title: 'Native Pattern Validation',
      prompt: 'Add the HTML attribute to enforce a 6-digit pincode regex on an input.',
      codeTemplate: `<input type="text" {{0}}="[0-9]{6}" required />`,
      blanks: [{ id: 'b0', placeholder: 'attr', accepted: ['pattern'] }],
      solutionCode: `<input type="text" pattern="[0-9]{6}" required />`,
      explanation: 'The `pattern` attribute validates the input value against a regular expression before form submission.',
    },
    {
      id: 'html-19',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'hard',
      type: 'mcq',
      language: 'html',
      title: 'Native Accordion Element',
      prompt: 'Which pair of HTML elements creates a native collapsible disclosure widget with zero JavaScript?',
      options: ['<accordion> + <title>', '<details> + <summary>', '<section> + <header>', '<dialog> + <caption>'],
      correctIndex: 1,
      explanation: '<details> with a <summary> child provides built-in keyboard-accessible expand/collapse behavior.',
    },
    {
      id: 'html-20',
      subjectId: 'html',
      topic: 'media-tables',
      difficulty: 'hard',
      type: 'bug-hunt',
      language: 'html',
      title: 'Missing Table Span Attribute',
      prompt: 'Click the line that should use colspan="2" to span both columns.',
      code: `<table>
  <tr><th>Name</th><th>Score</th></tr>
  <tr><td>Aarav</td><td>94</td></tr>
  <tr><td>Average: 94</td></tr>
</table>`,
      buggyLine: 4,
      hint: 'Look at the final row which has only one cell under a 2-column header.',
      fixSnippet: '  <tr><td colspan="2">Average: 94</td></tr>',
      explanation: 'Line 4 has only one <td> in a 2-column table; it needs colspan="2" to align properly across both columns.',
    },
    {
      id: 'html-21',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'hard',
      type: 'mcq',
      language: 'html',
      title: 'Autocomplete Suggestions Input',
      prompt: 'Which element provides native dropdown suggestions for a text `<input>` while still allowing custom typing?',
      options: ['<select>', '<datalist>', '<optgroup>', '<menu>'],
      correctIndex: 1,
      explanation: '<datalist> linked via the input’s `list` attribute offers autocomplete suggestions without restricting free text.',
    },
    {
      id: 'html-22',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'medium',
      type: 'live-code',
      language: 'html',
      webLabMode: 'html',
      title: 'Build a Semantic Card',
      prompt: 'Create a semantic `<article>` card containing an `<h2>` heading with "PW IOI Pune", a short `<p>`, and an `<a>` link with href="https://pwioi.com".',
      starterCode: `<!-- Build your semantic card here -->
<div>
  <h3>Change me</h3>
</div>`,
      starterCss: `.card, article { border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; background: #f8fafc; }
h2 { margin: 0 0 6px; color: #0f172a; }
p { margin: 0 0 10px; color: #475569; }
a { color: #2563eb; font-weight: 600; text-decoration: none; }`,
      targetHtml: `<article>
  <h2>PW IOI Pune</h2>
  <p>Competitive campus coding arena.</p>
  <a href="https://pwioi.com">Visit Campus</a>
</article>`,
      targetCss: `article { border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; background: #f8fafc; }
h2 { margin: 0 0 6px; color: #0f172a; }
p { margin: 0 0 10px; color: #475569; }
a { color: #2563eb; font-weight: 600; text-decoration: none; }`,
      solutionCode: `<article>
  <h2>PW IOI Pune</h2>
  <p>Competitive campus coding arena.</p>
  <a href="https://pwioi.com">Visit Campus</a>
</article>`,
      webAssertions: [
        { description: 'Uses an <article> element', kind: 'selector-exists', selector: 'article' },
        { description: 'Has an <h2> inside <article>', kind: 'selector-exists', selector: 'article h2' },
        { description: 'Heading includes "PW IOI Pune"', kind: 'text-includes', selector: 'article h2', value: 'PW IOI Pune' },
        { description: 'Includes a <p> description', kind: 'selector-exists', selector: 'article p' },
        { description: 'Includes a link with href', kind: 'attr-exists', selector: 'article a', attr: 'href' },
      ],
      explanation: 'Using <article>, <h2>, <p>, and <a> gives clear semantic meaning to both browsers and assistive technologies.',
    },
    {
      id: 'html-23',
      subjectId: 'html',
      topic: 'forms',
      difficulty: 'medium',
      type: 'live-code',
      language: 'html',
      webLabMode: 'html',
      title: 'Accessible Login Form',
      prompt: 'Build a `<form>` containing a `<label>` linked to a required email `<input type="email" id="email">` and a `<button type="submit">`.',
      starterCode: `<form>
  <!-- Add label, email input, and submit button -->
</form>`,
      starterCss: `form { display: flex; flex-direction: column; gap: 8px; max-width: 260px; }
label { font-size: 13px; font-weight: 600; color: #334155; }
input { padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { padding: 8px 12px; border: none; border-radius: 8px; background: #0ea5e9; color: white; font-weight: 600; }`,
      targetHtml: `<form>
  <label for="email">Campus Email</label>
  <input id="email" type="email" required />
  <button type="submit">Sign In</button>
</form>`,
      targetCss: `form { display: flex; flex-direction: column; gap: 8px; max-width: 260px; }
label { font-size: 13px; font-weight: 600; color: #334155; }
input { padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { padding: 8px 12px; border: none; border-radius: 8px; background: #0ea5e9; color: white; font-weight: 600; }`,
      solutionCode: `<form>
  <label for="email">Campus Email</label>
  <input id="email" type="email" required />
  <button type="submit">Sign In</button>
</form>`,
      webAssertions: [
        { description: 'Contains a <form> element', kind: 'selector-exists', selector: 'form' },
        { description: 'Label has for="email"', kind: 'attr-equals', selector: 'label', attr: 'for', value: 'email' },
        { description: 'Input has type="email"', kind: 'attr-equals', selector: 'input#email', attr: 'type', value: 'email' },
        { description: 'Input has required attribute', kind: 'attr-exists', selector: 'input#email', attr: 'required' },
        { description: 'Has a submit button', kind: 'attr-equals', selector: 'button', attr: 'type', value: 'submit' },
      ],
      explanation: 'Pairing `<label for="email">` with `<input id="email" type="email" required>` provides both click-focus and native validation.',
    },
    {
      id: 'html-24',
      subjectId: 'html',
      topic: 'a11y',
      difficulty: 'hard',
      type: 'output-trace',
      language: 'html',
      title: 'Tabindex Anti-Pattern',
      prompt: 'Why should you generally avoid `tabindex="5"` on buttons?',
      code: `<button tabindex="5">Save</button>
<button>Cancel</button>`,
      options: [
        'It makes the button unclickable',
        'Positive tabindex disrupts natural DOM keyboard focus order',
        'It disables CSS hover styles',
        'It submits the form 5 times',
      ],
      correctIndex: 1,
      explanation: 'Positive tabindex values jump ahead of tabindex="0" elements and create confusing keyboard navigation. Use 0 or -1 instead.',
    },
    {
      id: 'html-25',
      subjectId: 'html',
      topic: 'semantics',
      difficulty: 'easy',
      type: 'mcq',
      language: 'html',
      title: 'Document Type Declaration',
      prompt: 'What is the purpose of `<!DOCTYPE html>` at the top of an HTML file?',
      options: [
        'Imports CSS styles',
        'Triggers standards mode instead of quirks mode in browsers',
        'Declares the page language as English',
        'Starts the JavaScript engine',
      ],
      correctIndex: 1,
      explanation: '<!DOCTYPE html> tells the browser to render the document using modern HTML5 standards mode.',
    },
  ],
};
