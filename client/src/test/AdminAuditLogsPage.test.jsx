import React from 'react';
import {beforeEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';
import {AdminAuditLogsPage} from '@/pages/admin/AdminAuditLogsPage';
import {adminApi} from '@/api/admin';
vi.mock('@/api/admin',()=>({adminApi:{listAuditLogs:vi.fn()}}));
const records=[
 {id:'qa-1',action:'USER_ACTIVE',admin:{fullName:'Nguyễn QA',email:'qa@example.com'},targetId:'target1',createdAt:'2026-12-23T03:00:00Z'},
 {id:'qa-2',action:'CHANGE_ROLE_TO_ADMIN',admin:{fullName:'Nguyễn QA',email:'qa@example.com'},targetId:'target2',createdAt:'2026-12-23T03:00:00Z'},
 {id:'qa-3',action:'DELETE_USER',admin:{fullName:'Nguyễn QA',email:'qa@example.com'},targetId:'target3',createdAt:'2026-12-23T03:00:00Z'}
];
beforeEach(()=>{
 vi.clearAllMocks();
 adminApi.listAuditLogs.mockImplementation(async filters=>{
  const logs=records.filter(row=>!filters.action||row.action===filters.action);
  return {data:{logs,meta:{total:logs.length,totalPages:1}}};
 });
});
it('[ADM-003] shows actual backend audit actions and applies server filters',async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 render(<MemoryRouter><QueryClientProvider client={client}><AdminAuditLogsPage /></QueryClientProvider></MemoryRouter>);
 expect(await screen.findByRole('cell',{name:'Mở khóa tài khoản'})).toBeVisible();
 expect(screen.getByRole('cell',{name:'Cấp quyền quản trị'})).toBeVisible();
 expect(screen.getByRole('cell',{name:'Xóa tài khoản'})).toBeVisible();
 fireEvent.change(screen.getByLabelText('Hành động'),{target:{value:'USER_ACTIVE'}});
 await waitFor(()=>expect(adminApi.listAuditLogs).toHaveBeenCalledWith(expect.objectContaining({action:'USER_ACTIVE',page:1})));
 await waitFor(()=>expect(screen.queryByRole('cell',{name:'Cấp quyền quản trị'})).toBeNull());
});
