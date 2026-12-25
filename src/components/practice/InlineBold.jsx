// src/components/practice/InlineBold.jsx
// Renders **bold** spans in explanation/answer text as <strong>, safely:
// the text is split and emitted as React text nodes only — no HTML parsing,
// no dangerouslySetInnerHTML — so markup in the source stays inert text.
// Unmatched or empty ** pairs are left literal rather than swallowed.
import { Fragment } from 'react';

const BOLD = /\*\*([^*\n][^*]*?)\*\*/g;

const InlineBold = ({ text }) => {
  const value = String(text ?? '');
  if (!value.includes('**')) return value;
  const parts = [];
  let last = 0;
  let match;
  BOLD.lastIndex = 0;
  while ((match = BOLD.exec(value)) !== null) {
    if (match.index > last) parts.push(value.slice(last, match.index));
    parts.push(<strong key={match.index}>{match[1]}</strong>);
    last = match.index + match[0].length;
  }
  if (!parts.length) return value;
  if (last < value.length) parts.push(value.slice(last));
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>{part}</Fragment>
      ))}
    </>
  );
};

export default InlineBold;
