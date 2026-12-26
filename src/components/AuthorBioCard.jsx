// src/components/AuthorBioCard.jsx
// Clean author card (strip removed owner 23 Dec 2026) at the
// bottom of every article. Renders the shared authorCardModel with the
// .author-card* classes in src/index.css — the SSG static block renders
// identical markup, so React and no-JS surfaces measure the same.

import { Link } from 'react-router-dom';
import { authorCardModel, OWNER_PROFILE_PATH } from '@/lib/contributorIdentity';
import { isFirstPartyFollowHref } from '@/utils/guestLinkPolicy';

const AuthorBioCard = ({ author }) => {
  const model = authorCardModel(author);
  if (!model) return null;
  const { isOwner, displayName, initials, avatarUrl, roleLine, bio, links } = model;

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
                  <a href={link.href} target="_blank" rel={isFirstPartyFollowHref(link.href) ? 'noopener noreferrer' : 'nofollow noopener noreferrer'}>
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
    </section>
  );
};

export default AuthorBioCard;
