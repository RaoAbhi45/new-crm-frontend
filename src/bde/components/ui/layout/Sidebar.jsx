import { MdDashboard, MdInbox, MdPerson, MdGroup, MdInventory2 } from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../hooks/UseAuth';

const Sidebar = ({ isOpen, toggleSidebar, activeMenu, setActiveMenu }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const displayName = user?.name || user?.email?.split('@')[0] || 'User';
  const initials = displayName.split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const designation = user?.designation || 'Sales Executive';

  const menuItems = [
    { id: 'dashboard',        label: 'Dashboard',        icon: MdDashboard },
    { id: 'my-inquiry',       label: 'My Inquiry',       icon: MdInbox, badge: '12' },
    { id: 'inquiry',          label: 'Inquiry',          icon: MdInbox },
    { id: 'my-leads',         label: 'My Leads',         icon: MdPerson },
    { id: 'my-opportunities', label: 'My Opportunities', icon: MdGroup },
  ];

  const routes = {
    dashboard:           '/bde/dashboard',
    'my-inquiry':        '/bde/my-inquiry',
    inquiry:             '/bde/inquiry',
    'my-leads':          '/bde/my-leads',
    'my-opportunities':  '/bde/my-opportunities',
  };

  const handleNav = (id) => {
    setActiveMenu(id);
    navigate(routes[id]);
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 md:hidden z-30"
          onClick={toggleSidebar}
        />
      )}

      <div
        className={`fixed md:static h-screen flex flex-col z-40 md:z-0 transform transition-transform duration-300
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
        style={{ width: 228, backgroundColor: '#5F473B' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/15 shrink-0">
            <MdInventory2 size={18} color="#fff" />
          </div>
          <div>
            <p className="text-white text-sm font-semibold tracking-tight leading-none">CraftEdge</p>
            <p className="text-white text-[9px] font-medium tracking-widest uppercase mt-1">CRM Dashboard</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2.5 py-3 overflow-y-auto">
          <p className="text-white text-[9px] font-semibold tracking-[2px] uppercase px-2 py-2">
            Main Menu
          </p>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;

            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl mb-0.5 relative transition-colors duration-150
                  ${isActive ? 'bg-white/15' : 'bg-transparent hover:bg-white/8'}`}
              >
                {/* Active indicator */}
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#E8C4A0]" />
                )}

                {/* Icon box */}
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                  ${isActive ? 'bg-[#E8C4A0]/20' : 'bg-white/6'}`}>
                  <Icon size={15} color={isActive ? '#E8C4A0' : 'rgba(255,255,255,0.42)'} />
                </div>

                {/* Label */}
                <span className={`text-[13px] font-medium flex-1 text-left
                  ${isActive ? 'text-white' : 'text-white'}`}>
                  {item.label}
                </span>

                {/* Badge */}
                {item.badge && (
                  <span className="text-[9.5px] font-semibold bg-[#E8C4A0] text-white px-1.5 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div
          onClick={() => { setActiveMenu('profile'); navigate('/bde/profile'); }}
          className="flex items-center gap-2.5 px-3.5 py-3 border-t border-white/10 cursor-pointer hover:bg-white/5 transition-colors"
        >
          <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-semibold border border-[#E8C4A0]/40 bg-[#E8C4A0]/15">
            {initials}
          </div>
          <div>
            <p className="text-white/85 text-[12.5px] font-semibold leading-none">{displayName}</p>
            <p className="text-white/35 text-[10.5px] mt-1">{designation}</p>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;