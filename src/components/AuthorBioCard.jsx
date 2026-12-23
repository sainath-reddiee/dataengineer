// src/components/AuthorBioCard.jsx
// Option C "Hub signature" author card (owner pick, 23 Dec 2026) at the
// bottom of every article. Renders the shared authorCardModel with the
// .author-card* classes in src/index.css — the SSG static block renders
// identical markup, so React and no-JS surfaces measure the same.

import { Link } from 'react-router-dom';
import { authorCardModel, OWNER_PROFILE_PATH } from '@/lib/contributorIdentity';

const AuthorBioCard = ({ author }) => {
  const model = authorCardModel(author);
  if (!model) return null;
  const { isOwner, displayName, initials, avatarUrl, roleLine, bio, strip, links } = model;

  return (
    <section aria-label="About the author" className="author-card">
      <div className="author-card-main">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            width={56}
            height={56}
            loading="lazy"
            className="author-card-photo"
          />
        ) : (
          <span className="author-card-initials" aria-hidden="true">{initials}</span>
        )}
        <div className="author-card-body">
          <h2 className="author-card-name">
            {isOwner ? <Link to={OWNER_PROFILE_PATH}>{displayName}</Link> : displayName}
          </h2>
          <p className="author-card-role">{roleLine}</p>
          {bio && <p className="author-card-bio">{bio}</p>}
          <ul className="author-card-links">
            {links.map((link) => (
              <li key={link.label}>
                {link.external ? (
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                ) : (
                  <Link to={link.href}>{link.label}{link.arrow ? ' →' : ''}</Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <ul className="author-card-strip" aria-label={isOwner ? 'Medallion pipeline: Bronze, Silver, Gold, written up here' : 'Guest post, reviewed and re-run, published on the Hub'}>
        {strip.map((label, i) => (
          <li key={label}>
            {i > 0 && <span className="author-card-connector" aria-hidden="true" />}
            <span className={`author-card-pill${label === 'Gold' || (!isOwner && i === strip.length - 1) ? ' is-gold' : ''}`}>
              {label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AuthorBioCard;
