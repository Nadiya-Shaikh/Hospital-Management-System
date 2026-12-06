import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Brand from './Brand.jsx';
import { Avatar, FormModal, useFeedback } from './ui.jsx';
import { api } from '../api';
import { ROLE_LABEL } from '../lib/format';

// App layout for staff and patients.
// props: nav [{ key, label, icon, group? }], active, user, theme, onTheme(), onLogout(), children
export default function Shell({ nav, active, user, theme, onTheme, onLogout, children }) {
  const [menuOpen, setMenuOpen] = useState(false); // mobile sidebar
  const [userMenu, setUserMenu] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const menuRef = useRef(null);
  const { toast } = useFeedback();

  useEffect(() => setMenuOpen(false), [active]);
  useEffect(() => {
    if (!userMenu) return;
    const close = (e) => !menuRef.current?.contains(e.target) && setUserMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [userMenu]);

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  let lastGroup = null;

  return (
    <div className={`shell ${menuOpen ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <Brand sub={user.role === 'patient' ? 'Patient Portal' : 'Hospital Management'} href="#/" />
        <nav className="nav">
          {nav.map((item) => {
            const header = item.group && item.group !== lastGroup ? <div className="nav-group">{item.group}</div> : null;
            lastGroup = item.group || lastGroup;
            return (
              <div key={item.key}>
                {header}
                <a className={`nav-link ${active === item.key ? 'on' : ''}`} href={`#/${item.key}`} aria-current={active === item.key ? 'page' : undefined}>
                  <Icon name={item.icon} size={19} />
                  {item.label}
                </a>
              </div>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="help-card">
            <em>Emergency, 24 hours</em>
            <strong>1800-123-4567</strong>
            <span>Ambulance and casualty</span>
          </div>
          <button className="nav-link" onClick={onLogout}>
            <Icon name="logout" size={19} /> Sign out
          </button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setMenuOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Icon name="menu" />
          </button>
          <div className="topbar-date">
            <Icon name="calendar" size={16} /> {today}
          </div>
          <div className="topbar-right">
            <button className="icon-btn bordered" onClick={onTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Toggle theme">
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>
            <div className="menu-wrap" ref={menuRef}>
              <button className="user-chip" onClick={() => setUserMenu((v) => !v)} aria-expanded={userMenu} aria-haspopup="menu">
                <Avatar name={user.name} size="sm" />
                <span className="user-chip-text">
                  <strong>{user.name}</strong>
                  <span>{ROLE_LABEL[user.role]}</span>
                </span>
                <Icon name="chevronDown" size={16} />
              </button>
              {userMenu && (
                <div className="dropdown" role="menu">
                  <div className="dropdown-head">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                  </div>
                  {user.role === 'patient' && (
                    <button role="menuitem" onClick={() => { setUserMenu(false); window.location.hash = '#/profile'; }}>
                      <Icon name="user" size={16} /> My profile
                    </button>
                  )}
                  <button role="menuitem" onClick={() => { setUserMenu(false); setPwOpen(true); }}>
                    <Icon name="key" size={16} /> Change password
                  </button>
                  <button role="menuitem" onClick={onTheme}>
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} /> {theme === 'dark' ? 'Light' : 'Dark'} theme
                  </button>
                  <button role="menuitem" className="danger" onClick={onLogout}>
                    <Icon name="logout" size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content" id="main">
          {children}
        </main>
      </div>

      {pwOpen && (
        <FormModal
          title="Change password"
          size="sm"
          fields={[
            { name: 'currentPassword', label: 'Current password', type: 'password', required: true, span: 2 },
            { name: 'newPassword', label: 'New password', type: 'password', required: true, minLength: 6, span: 2, help: 'At least 6 characters' },
          ]}
          submitText="Update password"
          onClose={() => setPwOpen(false)}
          onSubmit={async (v) => {
            await api('/auth/password', { method: 'PUT', body: v });
            setPwOpen(false);
            toast('Password changed');
          }}
        />
      )}
    </div>
  );
}
