import { useMemo, useState, useEffect } from 'react';
import { changePasswordApi } from '../../services/authApi';
import Sidebar from '../components/ui/layout/Sidebar';
import TopBar from '../components/ui/layout/TopBar';
import { useAuth } from '../../hooks/UseAuth';
import {
  HiOutlinePencilSquare,
  HiOutlineEllipsisVertical,
  HiOutlineChartBar,
  HiOutlineCog6Tooth,
  HiOutlineArrowPath,
  HiOutlineCheck,
  HiOutlineXMark,
} from 'react-icons/hi2';
import { HiOutlineMail, HiOutlinePhone, HiOutlineUserCircle } from 'react-icons/hi';
import { HiOutlineLockClosed } from 'react-icons/hi2';

const ProfileCard = ({ children, className = '' }) => (
  <div className={`rounded-2xl border border-[#e8e1dc] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
    {children}
  </div>
);

const Field = ({
  label,
  value,
  editable = false,
  locked = false,
  name,
  onChange,
  type = 'text',
  icon = null,
}) => {
  return (
    <div>
      {/* Label */}
      <label className="mb-2 flex items-center gap-1 text-[11px] font-medium text-[#7d7069]">
        {label}

        {locked && (
          <HiOutlineLockClosed className="text-[12px] text-[#b9ada6]" />
        )}
      </label>

      {/* Input / Readonly */}
      <div
        className={`flex h-[42px] items-center gap-2 rounded-md px-3 text-[13px] ${
          locked
            ? 'border border-[#ece7e3] bg-[#faf8f7] text-[#6D6059] cursor-not-allowed'
            : editable
            ? 'border border-[#ece7e3] bg-white'
            : 'border border-[#ece7e3] bg-[#faf8f7]'
        }`}
      >
        {icon}

        {editable && !locked ? (
          <input
            type={type}
            name={name}
            value={value}
            onChange={onChange}
            className="w-full bg-transparent outline-none text-[#2E2622]"
          />
        ) : (
          <span className="truncate">{value}</span>
        )}
      </div>
    </div>
  );
};

const Toggle = ({ label, sublabel, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4">
    <div>
      <p className="text-[13px] font-medium text-[#2E2622]">{label}</p>
      <p className="text-[11px] text-[#8f8179]">{sublabel}</p>
    </div>

    <button
      type="button"
      onClick={onChange}
      className={`relative h-5 w-10 rounded-full transition ${
        checked ? 'bg-[#7a5c4b]' : 'bg-[#d8d0ca]'
      }`}
    >
      <span
        className={`absolute top-[2px] h-4 w-4 rounded-full bg-white transition ${
          checked ? 'left-[22px]' : 'left-[2px]'
        }`}
      />
    </button>
  </div>
);

const ActivityItem = ({ dotColor, title, subtitle, date, extra }) => (
  <div className="flex gap-3">
    <div className={`mt-1.5 h-3 w-3 rounded-full ${dotColor}`} />
    <div className="min-w-0">
      <p className="text-[13px] text-[#2E2622]">{title}</p>
      <p className="text-[12px] text-[#6D6059]">{subtitle}</p>
      {extra && <p className="text-[12px] text-[#2563eb]">{extra}</p>}
      <p className="mt-1 text-[11px] text-[#9b8f88]">{date}</p>
    </div>
  </div>
);

const PasswordModal = ({
  open,
  onClose,
  passwordForm,
  setPasswordForm,
  onSubmit,
  passwordErrors,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#e8e1dc] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#efe8e3] px-5 py-4">
          <h3 className="text-[18px] font-semibold text-[#2E2622]">Change Password</h3>
          <button onClick={onClose} className="text-[#8f8179] hover:text-[#2E2622]">
            <HiOutlineXMark className="text-[20px]" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {[
            { label: 'Current Password', name: 'currentPassword' },
            { label: 'New Password', name: 'newPassword' },
            { label: 'Confirm Password', name: 'confirmPassword' },
          ].map((field) => (
            <div key={field.name}>
              <label className="mb-2 block text-[12px] font-medium text-[#7d7069]">
                {field.label}
              </label>
              <input
                type="password"
                value={passwordForm[field.name]}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    [field.name]: e.target.value,
                  }))
                }
                className={`h-[42px] w-full rounded-md border px-3 text-[13px] text-[#2E2622] outline-none ${
                  passwordErrors[field.name]
                    ? 'border-red-500 bg-red-50'
                    : 'border-[#ece7e3] bg-white'
                }`}
              />
              {passwordErrors[field.name] && (
                <p className="mt-1 text-[11px] text-red-500">{passwordErrors[field.name]}</p>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#efe8e3] px-5 py-4">
          <button
            onClick={onClose}
            className="rounded-md border border-[#e3dbd5] bg-white px-4 py-2 text-[12px] font-medium text-[#6D6059] hover:bg-[#faf7f5]"
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            className="rounded-md bg-[#7a5c4b] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#66483a]"
          >
            Update Password
          </button>
        </div>
      </div>
    </div>
  );
};

const Profile = () => {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('profile');
  const [searchValue, setSearchValue] = useState('');

  const handleSearchChange = (e) => {
    setSearchValue(e.target.value);
  };

  const [isEditing, setIsEditing] = useState(false);
  const [toast, setToast] = useState('');
  const [showPerfMenu, setShowPerfMenu] = useState(false);
  const [performanceRange, setPerformanceRange] = useState('This Month');
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [preferences, setPreferences] = useState({
    emailNotifications: true,
    followupReminders: true,
    leadAssignment: true,
  });

  const buildProfileFromUser = (u) => {
    const parts = (u?.name || '').trim().split(/\s+/);
    return {
      firstName: parts[0] || 'User',
      lastName: parts.slice(1).join(' ') || '',
      email: u?.email || '',
      phone: u?.phone || '+91 00000 00000',
      designation: u?.designation || 'Sales Executive',
      department: u?.department || 'Sales',
      reportingTo: u?.reportingTo || 'Sales Manager',
      dateOfJoining: u?.dateOfJoining || '',
      employeeId: u?.employeeId || '',
      status: 'Active',
      timezone: 'Asia/Kolkata',
      language: 'English',
    };
  };

  const [profileData, setProfileData] = useState(() => buildProfileFromUser(null));
  const [draftProfile, setDraftProfile] = useState(profileData);

  useEffect(() => {
    if (!user) return;
    const p = buildProfileFromUser(user);
    setProfileData(p);
    setDraftProfile(p);
  }, [user?.name, user?.email]);
  const [errors, setErrors] = useState({});

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [passwordErrors, setPasswordErrors] = useState({});

  const [activity, setActivity] = useState([]);

  const emptyPerf = {
    totalTCV: '₹ 0',
    totalLeads: 0,
    inquiriesHandled: 0,
    won: 0,
    lost: 0,
    dropped: 0,
    pendingApproval: 0,
    overdueFollowups: 0,
  };

  const performanceMap = {
    'This Week':    emptyPerf,
    'This Month':   emptyPerf,
    'This Quarter': emptyPerf,
  };

  const performance = useMemo(
    () => performanceMap[performanceRange],
    [performanceRange]
  );

  const pushActivity = (item) => {
    setActivity((prev) => [item, ...prev].slice(0, 8));
  };

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(''), 2200);
  };

  const handleEditToggle = () => {
    if (!isEditing) {
      setDraftProfile(profileData);
      setErrors({});
      setIsEditing(true);
      return;
    }

    setDraftProfile(profileData);
    setErrors({});
    setIsEditing(false);
  };

  const handleDraftChange = (e) => {
    const { name, value } = e.target;

    let updatedValue = value;
    if (name === 'phone') {
      updatedValue = value.replace(/[^0-9+\-()\s]/g, '');
    }

    setDraftProfile((prev) => ({
      ...prev,
      [name]: updatedValue,
    }));

    setErrors((prev) => ({
      ...prev,
      [name]: '',
    }));
  };

  const validateProfile = () => {
    const newErrors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

    if (!draftProfile.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!draftProfile.lastName.trim()) newErrors.lastName = 'Last name is required';

    if (!draftProfile.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(draftProfile.email.trim())) {
      newErrors.email = 'Enter a valid email';
    }

    if (!draftProfile.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!phoneRegex.test(draftProfile.phone.trim())) {
      newErrors.phone = 'Enter a valid phone number';
    }

    if (!draftProfile.designation.trim()) newErrors.designation = 'Designation is required';
    if (!draftProfile.department.trim()) newErrors.department = 'Department is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveChanges = () => {
    if (!isEditing) {
      showToast('Nothing to save. Click Edit Profile first.');
      return;
    }

    if (!validateProfile()) return;

    setProfileData(draftProfile);
    setIsEditing(false);
    pushActivity({
      dotColor: 'bg-[#d1fae5]',
      title: 'Updated profile details',
      subtitle: `${draftProfile.firstName} ${draftProfile.lastName}`,
      date: 'Just now',
    });
    showToast('Profile updated successfully');
  };

  const handlePreferenceToggle = (key, label) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));

    pushActivity({
      dotColor: 'bg-[#e9d5ff]',
      title: 'Updated preference',
      subtitle: `${label} ${preferences[key] ? 'disabled' : 'enabled'}`,
      date: 'Just now',
    });
  };

  const handleRegionalChange = (field, value) => {
    setProfileData((prev) => ({
      ...prev,
      [field]: value,
    }));

    pushActivity({
      dotColor: 'bg-[#bfdbfe]',
      title: 'Updated regional setting',
      subtitle: `${field === 'timezone' ? 'Timezone' : 'Language'} changed to ${value}`,
      date: 'Just now',
    });

    showToast(`${field === 'timezone' ? 'Timezone' : 'Language'} updated`);
  };

  const handlePasswordSubmit = async () => {
    const newErrors = {};
    if (!passwordForm.currentPassword.trim()) newErrors.currentPassword = 'Current password is required';
    if (!passwordForm.newPassword.trim()) newErrors.newPassword = 'New password is required';
    else if (passwordForm.newPassword.length < 6) newErrors.newPassword = 'Minimum 6 characters required';
    if (!passwordForm.confirmPassword.trim()) newErrors.confirmPassword = 'Please confirm password';
    else if (passwordForm.newPassword !== passwordForm.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';

    setPasswordErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    try {
      await changePasswordApi(passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordModalOpen(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      pushActivity({ dotColor: 'bg-[#fed7aa]', title: 'Changed password', subtitle: 'Account security updated', date: 'Just now' });
      showToast('Password changed successfully');
    } catch (err) {
      setPasswordErrors({ currentPassword: err.message || 'Failed to change password' });
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f7f4f2] text-[#2E2622]">
      <PasswordModal
        open={passwordModalOpen}
        onClose={() => {
          setPasswordModalOpen(false);
          setPasswordErrors({});
          setPasswordForm({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
        }}
        passwordForm={passwordForm}
        setPasswordForm={setPasswordForm}
        onSubmit={handlePasswordSubmit}
        passwordErrors={passwordErrors}
      />

      {toast && (
        <div className="fixed right-4 top-4 z-[60] rounded-lg bg-[#2E2622] px-4 py-3 text-[13px] text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="sticky top-0 hidden h-screen lg:block">
        <Sidebar
          isOpen={sidebarOpen}
          toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          showBreadcrumb={true}
          breadcrumbItems={[
            { label: 'CRM' },
            { label: 'My Profile', active: true },
          ]}
          showSearch={true}
          searchPosition="right"
          searchPlaceholder="Search..."
          searchWidth="w-full sm:w-[220px]"
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          showNotification={true}
          showProfile={true}
          showProfileArrow={true}
          searchVariant="light"
          showLeadActions={true}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
        />

        <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="mb-6">
              <h1 className="text-[34px] font-semibold text-[#2E2622]">My Profile</h1>
              <p className="mt-1 text-[13px] text-[#7d7069]">
                Manage your personal details, account settings, and view performance.
              </p>
            </div>

            <button
              onClick={handleSaveChanges}
              className="inline-flex h-[38px] items-center gap-2 rounded-md bg-[#7a5c4b] px-4 text-[12px] font-medium text-white hover:bg-[#66483a]"
            >
              <HiOutlineCheck className="text-[14px]" />
              Save Changes
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-4">
              <ProfileCard>
                <div className="border-b border-[#efe8e3] p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="h-14 w-14 rounded-full bg-[url('https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=200&auto=format&fit=crop')] bg-cover bg-center" />
                      <div>
                        <h2 className="text-[24px] font-semibold text-[#2E2622]">
                          {profileData.firstName} {profileData.lastName}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[#6D6059]">
                          <span>{profileData.designation}</span>
                          <span className="inline-flex rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-medium text-[#15803d]">
                            {profileData.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleEditToggle}
                      className="inline-flex h-[36px] items-center gap-2 rounded-md border border-[#e3dbd5] bg-white px-4 text-[12px] font-medium text-[#6D6059] hover:bg-[#faf7f5]"
                    >
                      <HiOutlinePencilSquare className="text-[14px]" />
                      {isEditing ? 'Cancel Edit' : 'Edit Profile'}
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field
                      label="First Name"
                      value={isEditing ? draftProfile.firstName : profileData.firstName}
                      editable={isEditing}
                      name="firstName"
                      onChange={handleDraftChange}
                      error={errors.firstName}
                    />
                    <Field
                      label="Last Name"
                      value={isEditing ? draftProfile.lastName : profileData.lastName}
                      editable={isEditing}
                      name="lastName"
                      onChange={handleDraftChange}
                      error={errors.lastName}
                    />
                    <Field
                      label="Email Address"
                      value={isEditing ? draftProfile.email : profileData.email}
                      icon={<HiOutlineMail className="text-[#9b8f88]" />}
                      editable={isEditing}
                      name="email"
                      onChange={handleDraftChange}
                      error={errors.email}
                    />
                    <Field
                      label="Phone Number"
                      value={isEditing ? draftProfile.phone : profileData.phone}
                      icon={<HiOutlinePhone className="text-[#9b8f88]" />}
                      editable={isEditing}
                      name="phone"
                      onChange={handleDraftChange}
                      error={errors.phone}
                    />
                  </div>

                  <div className="mt-6 border-t border-[#f0e9e4] pt-5">
                    <h3 className="mb-4 text-[13px] font-semibold text-[#2E2622]">Organizational Details</h3>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field
                        label="Designation"
                        value={draftProfile.designation}
                        name="designation"
                        locked
                      />
                      <Field
                        label="Department"
                        value={draftProfile.department}
                        name="department"
                        locked
                      />
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.3fr)_1fr_1fr]">
                      <Field
                        label="Reporting To"
                        value={draftProfile.reportingTo}
                        icon={<HiOutlineUserCircle className="text-[#9b8f88]" />}
                        locked
                      />
                      <Field
                        label="Date of Joining"
                        value={profileData.dateOfJoining}
                        locked
                      />
                      <Field
                        label="Employee ID"
                        value={profileData.employeeId}
                        locked
                      />
                    </div>
                  </div>
                </div>
              </ProfileCard>

              <ProfileCard>
                <div className="border-b border-[#efe8e3] px-4 py-4 sm:px-5">
                  <div className="flex items-center gap-2">
                    <HiOutlineCog6Tooth className="text-[16px] text-[#7a5c4b]" />
                    <h3 className="text-[18px] font-semibold text-[#2E2622]">Account Settings</h3>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="rounded-xl border border-[#ece7e3] bg-[#faf8f7] p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-[13px] font-medium text-[#2E2622]">Password</p>
                        <p className="mt-1 text-[11px] text-[#8f8179]">Last changed 45 days ago</p>
                        <p className="mt-3 text-[18px] tracking-[0.25em] text-[#2E2622]">••••••••</p>
                      </div>

                      <button
                        onClick={() => setPasswordModalOpen(true)}
                        className="inline-flex h-[36px] items-center rounded-md border border-[#e3dbd5] bg-white px-4 text-[12px] font-medium text-[#6D6059] hover:bg-[#f7f4f2]"
                      >
                        Change Password
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div>
                      <h4 className="mb-4 text-[13px] font-semibold text-[#2E2622]">Notification Preferences</h4>
                      <div className="space-y-4">
                        <Toggle
                          label="Email Notifications"
                          sublabel="Daily summaries and alerts"
                          checked={preferences.emailNotifications}
                          onChange={() => handlePreferenceToggle('emailNotifications', 'Email Notifications')}
                        />
                        <Toggle
                          label="Follow-up Reminders"
                          sublabel="Push notifications for tasks"
                          checked={preferences.followupReminders}
                          onChange={() => handlePreferenceToggle('followupReminders', 'Follow-up Reminders')}
                        />
                        <Toggle
                          label="Lead Assignment"
                          sublabel="Instant alerts for new leads"
                          checked={preferences.leadAssignment}
                          onChange={() => handlePreferenceToggle('leadAssignment', 'Lead Assignment')}
                        />
                      </div>
                    </div>

                    <div>
                      <h4 className="mb-4 text-[13px] font-semibold text-[#2E2622]">Regional Settings</h4>
                      <div className="space-y-4">
                        <div>
                          <label className="mb-2 block text-[11px] font-medium text-[#7d7069]">Timezone</label>
                          <select
                            value={profileData.timezone}
                            onChange={(e) => handleRegionalChange('timezone', e.target.value)}
                            className="h-[42px] w-full rounded-md border border-[#ece7e3] bg-[#faf8f7] px-3 text-[13px] text-[#2E2622] outline-none"
                          >
                            <option>Asia/Kolkata</option>
                            <option>Asia/Dubai</option>
                            <option>Europe/London</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-2 block text-[11px] font-medium text-[#7d7069]">Language</label>
                          <select
                            value={profileData.language}
                            onChange={(e) => handleRegionalChange('language', e.target.value)}
                            className="h-[42px] w-full rounded-md border border-[#ece7e3] bg-[#faf8f7] px-3 text-[13px] text-[#2E2622] outline-none"
                          >
                            <option>English</option>
                            <option>Hindi</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </ProfileCard>
            </div>

            <div className="space-y-4">
              <ProfileCard>
                <div className="border-b border-[#efe8e3] px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <HiOutlineChartBar className="text-[16px] text-[#7a5c4b]" />
                        <h3 className="text-[18px] font-semibold text-[#2E2622]">My Performance</h3>
                      </div>
                      <p className="mt-1 text-[11px] text-[#8f8179]">{performanceRange}</p>
                    </div>

                    <div className="relative">
                      <button
                        onClick={() => setShowPerfMenu((prev) => !prev)}
                        className="text-[#8f8179] hover:text-[#2E2622]"
                      >
                        <HiOutlineEllipsisVertical className="text-[16px]" />
                      </button>

                      {showPerfMenu && (
                        <div className="absolute right-0 top-full z-20 mt-2 w-36 rounded-lg border border-[#ece7e3] bg-white shadow-lg">
                          {['This Week', 'This Month', 'This Quarter'].map((range) => (
                            <button
                              key={range}
                              onClick={() => {
                                setPerformanceRange(range);
                                setShowPerfMenu(false);
                                showToast(`Performance updated to ${range}`);
                              }}
                              className="block w-full px-4 py-3 text-left text-[12px] text-[#2E2622] hover:bg-[#faf7f5]"
                            >
                              {range}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4">
                  <div className="rounded-xl border border-[#d7ede4] bg-[#eaf8f3] p-4">
                    <p className="text-[11px] text-[#6D6059]">Total TCV (Won)</p>
                    <h4 className="mt-1 text-[33px] font-bold text-[#16a34a]">{performance.totalTCV}</h4>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#ece7e3] bg-[#faf8f7] p-4">
                      <p className="text-[11px] text-[#8f8179]">Total Leads</p>
                      <p className="mt-1 text-[28px] font-semibold text-[#2E2622]">{performance.totalLeads}</p>
                    </div>
                    <div className="rounded-xl border border-[#ece7e3] bg-[#faf8f7] p-4">
                      <p className="text-[11px] text-[#8f8179]">Inquiries Handled</p>
                      <p className="mt-1 text-[28px] font-semibold text-[#2E2622]">{performance.inquiriesHandled}</p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <h4 className="mb-3 text-[13px] font-semibold text-[#2E2622]">Pipeline Status</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-[13px]">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#10b981]" />
                          <span>Won</span>
                        </div>
                        <span className="font-semibold text-[#10b981]">{performance.won}</span>
                      </div>

                      <div className="flex items-center justify-between text-[13px]">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                          <span>Lost</span>
                        </div>
                        <span className="font-semibold text-[#ef4444]">{performance.lost}</span>
                      </div>

                      <div className="flex items-center justify-between text-[13px]">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#6b7280]" />
                          <span>Dropped</span>
                        </div>
                        <span className="font-semibold text-[#6b7280]">{performance.dropped}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#efe8e3] pt-4">
                    <div>
                      <p className="text-[11px] text-[#8f8179]">Pending Approval</p>
                      <p className="mt-1 text-[24px] font-semibold text-[#ea580c]">{performance.pendingApproval}</p>
                    </div>
                  </div>
                </div>
              </ProfileCard>

              <ProfileCard>
                <div className="border-b border-[#efe8e3] px-4 py-4">
                  <div className="flex items-center gap-2">
                    <HiOutlineArrowPath className="text-[16px] text-[#7a5c4b]" />
                    <h3 className="text-[18px] font-semibold text-[#2E2622]">Recent Activity</h3>
                  </div>
                </div>

                <div className="space-y-5 p-4">
                  {activity.map((item, index) => (
                    <ActivityItem key={index} {...item} />
                  ))}
                </div>
              </ProfileCard>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
