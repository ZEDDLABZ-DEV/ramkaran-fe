/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useContext, useEffect, useState } from 'react';
import { Tooltip } from 'antd';
import rkLogo from '../../assets/rklogo.jpeg';
import { BiChevronDown, BiChevronLeft, BiChevronRight, BiChevronUp } from 'react-icons/bi';
import { GrSettingsOption, GrUserWorker } from 'react-icons/gr';
import { GoProjectRoadmap, GoTasklist } from 'react-icons/go';
import { GiRobotLeg, GiTeamIdea } from 'react-icons/gi';
import { HiOutlineDocumentText } from 'react-icons/hi';
import { MdOutlineRequestPage } from 'react-icons/md';
import { HiOutlineFolderOpen } from 'react-icons/hi';
import { LuClipboardList } from 'react-icons/lu';
import { CgLogOut, CgUser } from 'react-icons/cg';
import { TbDashboard } from 'react-icons/tb';
import { TbWallet, TbBook, TbCalendarTime, TbCalendarCheck, TbReportAnalytics, TbCoinRupee, TbRulerMeasure, TbBox } from 'react-icons/tb';
// import { FaInstagram } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { getRoleName } from '../../utils/roles';
import './index.css';

interface MenuChild {
  name: string
  icon: React.ReactElement
  path: string
}

const Sidebar = () => {
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const { activeMenuKey, setActiveMenuKey, logout, permissions = [], user } = useContext(AuthContext) as any;
  const navigate = useNavigate();
  const [allowedMenuItems, setAllowedMenuItems] = useState<any[]>([]);
  const [openGroups, setOpenGroups] = useState<string[]>([]);

  const menuItems: Array<{
    name: string
    icon: React.ReactElement
    path: string
    permission?: string | string[]
    /** If set, nav visibility is restricted to these role names (lowercase), on top of any `permission` check. */
    roles?: string[]
    onClick?: () => void
    children?: MenuChild[]
  }> = [
    { name: 'Dashboard', icon: <TbDashboard size={20} />, path: '/' },
    { name: 'Projects', icon: <GoProjectRoadmap size={20} />, path: '/projects', permission: 'view_projects' },
    { name: 'Team', icon: <GiTeamIdea size={20} />, path: '/teams', permission: 'view_teams' },
    { name: 'Tasks', icon: <GoTasklist size={20} />, path: '/tasks', permission: 'view_tasks' },
    { name: 'Users', icon: <CgUser size={20} />, path: '/users', permission: 'view_users' },
    { name: 'Labour', icon: <GrUserWorker size={20} />, path: '/labour', permission: 'view_users' },
    { name: 'Vendors', icon: <GrUserWorker size={20} />, path: '/vendors', permission: 'view_users' },
    // { name: 'BOQ Upload', icon: <HiOutlineDocumentText size={20} />, path: '/boq', permission: 'view_projects' },
    { name: 'Material Requests', icon: <MdOutlineRequestPage size={20} />, path: '/material-requests', permission: 'view_projects' },
    { name: 'File Manager', icon: <HiOutlineFolderOpen size={20} />, path: '/file-manager', permission: 'view_projects' },
    { name: 'Budget Tracker', icon: <TbWallet size={20} />, path: '/budget-tracker' },
    { name: 'Books', icon: <TbBook size={20} />, path: '/books' },
    {
      name: 'Attendance',
      icon: <TbCalendarTime size={20} />,
      path: '/admin/attendance',
      permission: 'view_users',
      children: [
        { name: 'View Attendance', icon: <TbCalendarCheck size={20} />, path: '/admin/attendance' },
        { name: 'Attendance Report', icon: <TbReportAnalytics size={20} />, path: '/admin/attendance/report' },
        { name: 'Salary Calculation', icon: <TbCoinRupee size={20} />, path: '/admin/attendance/salary' },
      ],
    },
    { name: 'Purchase Orders', icon: <LuClipboardList size={20} />, path: '/purchase-orders', permission: 'view_projects' },
    // Nav visibility intentionally stays permission-based (read access can be broader than
    // edit access) — every mutating GRN action (create/edit/delete/status-change) is gated
    // behind canManageGRN(user) (Admin/Accountant only) inside src/pages/grn/index.tsx itself.
    { name: "GRN", icon: <HiOutlineDocumentText size={20} />, path: '/grn', permission: ['view_projects', 'view_purchase_orders'] },
    // Inventory has no permission of its own — nav visibility (and the in-page
    // "Access denied" fallback) is purely role-based per the mobile spec: view
    // access for admin/super_admin/supervisor/accountant, hidden for everyone else.
    // The narrower "Issue Material" mutation (excludes accountant) is gated
    // separately inside src/pages/inventory/index.tsx via canIssueInventory(user).
    { name: 'Inventory', icon: <TbBox size={20} />, path: '/inventory', roles: ['admin', 'super_admin', 'supervisor', 'accountant'] },
    { name: 'Roles & Permissions', icon: <GiRobotLeg size={20} />, path: '/roles-permissions', permission: 'manage_roles' },
    {
      name: 'Settings',
      icon: <GrSettingsOption size={20} />,
      path: '/settings',
      children: [
        // Read access stays open to everyone (used as reference elsewhere); mutating
        // actions (create/edit/status/delete) are gated behind isAdmin(user) inside
        // src/pages/units/index.tsx itself.
        { name: 'Units of Measurement', icon: <TbRulerMeasure size={20} />, path: '/settings/units' },
      ],
    },
    { name: 'Logout', icon: <CgLogOut size={20} />, onClick: logout, path: '/logout' },
  ];

  useEffect(() => {
    const allowedMenuItemsData = menuItems.filter(({ permission, roles }) => {
      if (roles) {
        const roleName = getRoleName(user)
        if (!roleName || !roles.includes(roleName)) return false
      }
      if (!permission) return true
      const required = Array.isArray(permission) ? permission : [permission]
      return required.some((perm) => permissions.find((p: any) => p.name === perm))
    });
    setAllowedMenuItems(allowedMenuItemsData);
  }, [permissions, user])

  const handleClick = (path: string, name: string) => {
    navigate(path);
    setActiveMenuKey(name);
  }

  const toggleGroup = (name: string) => {
    setOpenGroups((groups) =>
      groups.includes(name) ? groups.filter((g) => g !== name) : [...groups, name]
    );
  }

  return (
    <aside
      className={`${sidebarOpen ? 'w-64' : 'w-16'
        } fixed md:static top-0 left-0 h-[95vh] bg-white border-r rounded-xl border-[#E5E7EB] shadow-[0px_0px_10px_0px_#E5E7EB] transform translate-x-0 transition-all! duration-600 z-30 flex flex-col`}
      style={{ WebkitTransition: 'width 1s ease-in-out' } as React.CSSProperties}
    >
      <div
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className={`w-[22px] cursor-pointer border-r border-[#E5E7EB] flex shadow-[1px_0px_0px_0px_#E5E7EB] items-center justify-center h-20 bg-white absolute -right-5 bottom-1/2 rounded-tr-[70px] rounded-br-[80px] accessiblity`}
      >
        {sidebarOpen ? (
          <BiChevronLeft color="#1F2937" size={40} />
        ) : (
          <BiChevronRight color="#1F2937" size={40} />
        )}
      </div>
      <div className="border-b border-[#E5E7EB] flex items-center justify-between px-4">
        <div className="py-4 flex items-center gap-2">
          <img src={rkLogo} alt="R.K Associates" className={`${sidebarOpen ? 'w-10 h-10' : 'w-8 h-8'} rounded-full object-cover`} />
          {sidebarOpen && (
            <h1 className="text-md font-bold tracking-wide bg-linear-to-r text-[#1F2937] uppercase m-0">
              R.K Associates
            </h1>
          )}
        </div>

      </div>
      <nav className={`flex-1 mt-4 space-y-2 overflow-y-auto ${sidebarOpen ? 'px-6' : 'px-2 flex flex-col items-center'}`}>
        {allowedMenuItems.map(({ name, icon, path, onClick, children }) => {
          // Section with sub-items (e.g. Attendance): collapsible when the
          // sidebar is open, flattened to icon buttons when collapsed.
          if (children?.length) {
            if (!sidebarOpen) {
              return (children as MenuChild[]).map((child) => (
                <Tooltip key={child.name} title={child.name} placement="right">
                  <div className="w-full">
                    <button
                      onClick={() => handleClick(child.path, child.name)}
                      className={`flex items-center text-sm! w-full py-3 rounded-lg transition-all duration-200 font-medium text-left hover:bg-[#F3F4F6] justify-center px-0 ${activeMenuKey === child.name
                        ? 'bg-[#F3F4F6] text-black scale-[1.02]'
                        : 'text-[#1F2937]'
                        }`}
                    >
                      {child.icon}
                    </button>
                  </div>
                </Tooltip>
              ));
            }

            const isGroupOpen = openGroups.includes(name);
            const isChildActive = (children as MenuChild[]).some((c) => c.name === activeMenuKey);
            return (
              <div key={name}>
                <button
                  onClick={() => toggleGroup(name)}
                  className={`flex items-center text-sm! w-full py-3 rounded-lg transition-all duration-200 font-medium text-left hover:bg-[#F3F4F6] gap-2 px-2 justify-start ${isChildActive && !isGroupOpen
                    ? 'bg-[#F3F4F6] text-black'
                    : 'text-[#1F2937]'
                    }`}
                >
                  {icon}
                  <span className="flex-1">{name}</span>
                  {isGroupOpen ? <BiChevronUp size={18} /> : <BiChevronDown size={18} />}
                </button>
                {isGroupOpen && (
                  <div className="mt-1 space-y-1 pl-4">
                    {(children as MenuChild[]).map((child) => (
                      <button
                        key={child.name}
                        onClick={() => handleClick(child.path, child.name)}
                        className={`flex items-center text-sm! w-full py-2.5 rounded-lg transition-all duration-200 font-medium text-left hover:bg-[#F3F4F6] gap-2 px-2 justify-start ${activeMenuKey === child.name
                          ? 'bg-[#F3F4F6] text-black scale-[1.02]'
                          : 'text-[#1F2937]'
                          }`}
                      >
                        {child.icon}
                        <span>{child.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          const button = (
            <button
              key={name}
              onClick={name === 'Logout' ? onClick : () => handleClick(path, name)}
              className={`flex items-center text-sm! w-full py-3 rounded-lg transition-all duration-200 font-medium text-left hover:bg-[#F3F4F6] hover:text-[#F3F4F6]shadow-sm ${activeMenuKey === name
                ? 'bg-[#F3F4F6] text-black  scale-[1.02]'
                : 'text-[#1F2937]'
                } ${sidebarOpen ? 'gap-2 px-2 justify-start' : 'justify-center px-0'}`}
            >
              {icon}
              {sidebarOpen && <span>{name}</span>}
            </button>
          );

          return sidebarOpen ? (
            button
          ) : (
            <Tooltip key={name} title={name} placement="right">
              <div className="w-full">{button}</div>
            </Tooltip>
          );
        })}
      </nav>

      {sidebarOpen && (
        <div className="flex p-4 border-t border-gray-200 text-sm text-[#1F2937]">
          © 2025 R.K Associates
        </div>
      )}
    </aside>
  );
};

export { Sidebar };
