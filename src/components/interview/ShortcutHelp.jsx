// src/components/interview/ShortcutHelp.jsx
import React from 'react';

const ROWS = [
  ['Space or Enter', 'Show the answer'],
  ['1 / 2 / 3', 'Knew it / Partly / Missed it'],
  ['J or →', 'Next question'],
  ['K or ←', 'Previous question'],
  ['?', 'Show or hide this help'],
];

const ShortcutHelp = () => (
  <div className="ac-shortcuts" role="note" aria-label="Keyboard shortcuts">
    <dl >
      {ROWS.map(([keys, action]) => (
        <React.Fragment key={keys}>
          <dt >{keys}</dt>
          <dd >{action}</dd>
        </React.Fragment>
      ))}
    </dl>
  </div>
);

export default ShortcutHelp;
