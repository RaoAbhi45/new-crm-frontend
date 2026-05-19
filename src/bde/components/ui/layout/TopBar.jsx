import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdNotifications } from 'react-icons/md';
import { useAuth } from '../../../../hooks/UseAuth';
import { getUnreadCount } from '../../../services/notificationApi';

const TopBar = ({
  title = '',
  breadcrumbItems = [],
  showBreadcrumb = true,
  searchPlaceholder = 'Search...',
  showSearch = true,
  searchWidth = 'w-full md:w-72',
  searchValue = '',
  onSearchChange,
  searchPosition = 'right',
  showNotification = true,
  showProfile = true,
  showProfileArrow = true,
  onLogout,
  containerClassName = '',
  showLeadActions = false,
  onMenuToggle,
  children,
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : 'BDE';
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const [leadActionsOpen, setLeadActionsOpen] = useState(false);
  const leadActionsRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (leadActionsRef.current && !leadActionsRef.current.contains(event.target)) {
        setLeadActionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!showNotification) return;
    getUnreadCount().then(setUnreadCount).catch(() => {});
  }, [showNotification]);

  const handleLogout = async () => {
    setProfileOpen(false);
    if (onLogout) { onLogout(); return; }
    await logout();
    navigate('/');
  };

  const searchBox = (
    <div
      className={`flex items-center rounded-lg px-3 py-2 bg-[#faf8f7] border border-[#ece7e3] ${searchWidth}`}
    >
      <svg width="18" height="18" fill="none" stroke="#2E2622" strokeWidth="2" viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        type="text"
        value={searchValue}
        onChange={onSearchChange}
        placeholder={searchPlaceholder}
        className="bg-transparent outline-none text-sm w-full ml-2 placeholder-[#bdbdbd]"
        style={{ color: '#2E2622' }}
      />
    </div>
  );

  return (
    <div className={`bg-white border-b border-[#ece7e3] px-4 py-3 ${containerClassName}`}>
      <div className="flex items-center justify-between gap-3">
          {/* Left */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {onMenuToggle && (
              <button
                onClick={onMenuToggle}
                className="lg:hidden flex-shrink-0 p-1.5 rounded-md text-[#6D6059] hover:bg-[#f7f4f2]"
                aria-label="Open menu"
              >
                <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            )}
            <div className="min-w-0">
              {showBreadcrumb && breadcrumbItems.length > 0 ? (
                <nav className="flex flex-wrap items-center gap-2 text-sm md:text-base font-medium text-[#6D6059]">
                  {breadcrumbItems.map((item, index) => (
                    <React.Fragment key={index}>
                      {index > 0 && (
                        <span style={{ fontSize: '1.2em', opacity: 0.5 }}>&gt;</span>
                      )}
                      {item.onClick ? (
                        <button
                          onClick={item.onClick}
                          className={`${item.active ? 'font-semibold text-[#2E2622]' : 'hover:text-[#2E2622]'} cursor-pointer`}
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className={item.active ? 'font-semibold text-[#2E2622]' : ''}>
                          {item.label}
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
              ) : (
                title && (
                  <span className="font-semibold text-[#2E2622] text-sm md:text-base">
                    {title}
                  </span>
                )
              )}
            </div>

            {children}
          </div>

          {/* Center search for pages like Inquiry Queue */}
          {showSearch && searchPosition === 'center' && (
            <div className="flex-1 flex justify-center">
              <div className={searchWidth}>{searchBox}</div>
            </div>
          )}

          {/* Right */}
          <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
            {/* Search */}
            {showSearch && searchPosition === 'right' && (
              <div className="min-w-0">{searchBox}</div>
            )}

            {/* New Lead Button */}
            {showLeadActions && (
              <div
                className="relative flex-shrink-0"
                ref={leadActionsRef}
              >
                <button
                  onClick={() => setLeadActionsOpen((prev) => !prev)}
                  className="inline-flex whitespace-nowrap h-[40px] items-center gap-2 rounded-lg bg-[var(--color-secondary)] px-4 text-[13px] font-medium text-white hover:bg-[#4a3a2e]"
                >
                  <svg
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  New Lead
                  <svg
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    className={`transition-transform duration-200 ${
                      leadActionsOpen ? 'rotate-180' : ''
                    }`}
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>

                {leadActionsOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-[190px] rounded-lg border border-[#e8e1dc] bg-white shadow-lg overflow-hidden">
                    <button
                      onClick={() => {
                        setLeadActionsOpen(false);
                        navigate('/bde/my-leads/add-new-lead');
                      }}
                      className="block w-full px-4 py-3 text-left text-[13px] text-[#2E2622] hover:bg-[#faf7f5]"
                    >
                      Add New Lead
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Notification */}
            {showNotification && (
              <button className="relative p-2 rounded-full hover:bg-[#f7f4f2] flex-shrink-0">
                <MdNotifications size={22} style={{ color: '#2E2622' }} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            )}

            {/* Profile */}
            {showProfile && (
              <div className="relative flex-shrink-0" ref={profileRef}>
                <button
                  onClick={() => {
                    if (showProfileArrow) setProfileOpen((prev) => !prev);
                  }}
                  className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-[#f7f4f2]"
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[#E8C4A0]/20 border border-[#E8C4A0]/40 text-[#5F473B] text-xs font-semibold flex-shrink-0">
                    {initials}
                  </div>
                  {showProfileArrow && (
                    <svg
                      width="20"
                      height="20"
                      fill="none"
                      stroke="#2E2622"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                      className={`transition-transform duration-200 ${
                        profileOpen ? 'rotate-180' : ''
                      }`}
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  )}
                </button>

                {showProfileArrow && profileOpen && (
                  <div className="absolute right-0 mt-2 w-44 rounded-xl border border-[#ece7e3] bg-white shadow-lg z-50 overflow-hidden">
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/bde/profile');
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-[#2E2622] hover:bg-[#f7f4f2] transition"
                    >
                      My Profile
                    </button>

                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-3 text-sm text-[#2E2622] hover:bg-[#f7f4f2] transition"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
    </div>
  );
};

export default TopBar;