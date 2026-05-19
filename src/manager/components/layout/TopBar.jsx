import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdNotifications } from 'react-icons/md';
import { useAuth } from '../../../hooks/UseAuth';
import { getUnreadCount } from '../../../bde/services/notificationApi';

const TopBar = ({
  title = '',
  breadcrumbItems = [],
  showBreadcrumb = true,
  searchPlaceholder = 'Search...',
  showSearch = true,
  searchWidth = 'w-full md:w-72',
  searchValue = '',
  onSearchChange,
  searchPosition = 'right', // right | center
  rightContent = null,
  showNotification = true,
  showProfile = true,
  showProfileArrow = true,
  onLogout,
  containerClassName = '',
  children,
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : 'MG';
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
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
          <div className="flex items-center gap-4 min-w-0 flex-1">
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
          <div className="flex items-center gap-3 flex-shrink-0">
            {showSearch && searchPosition === 'right' && searchBox}

            {rightContent}

            {showNotification && (
              <button className="relative p-2 rounded-full hover:bg-[#f7f4f2]">
                <MdNotifications size={22} style={{ color: '#2E2622' }} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            )}

            {showProfile && (
              <div className="relative" ref={profileRef}>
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
                      className={`transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  )}
                </button>

                {showProfileArrow && profileOpen && (
                  <div className="absolute right-0 mt-2 w-36 rounded-xl border border-[#ece7e3] bg-white shadow-lg z-50 overflow-hidden">
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-3 text-sm text-[#2E2622] hover:bg-[#f7f4f2]"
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