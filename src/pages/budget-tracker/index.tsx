/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useContext, useEffect, useState } from 'react';
import { ParentLayout } from '../../layout/ParentLayout';
import {
  Button,
  Table,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Tag,
  Empty,
  Popconfirm,
  Tooltip,
  Progress,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  WalletOutlined,
  DollarOutlined,
  FundOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Request } from '../../utils/Request';
import { toast } from 'react-hot-toast';
import { AuthContext } from '../../context/AuthContext';

const { RangePicker } = DatePicker;

const BudgetTracker = () => {
  const { permissions = [], user } = useContext(AuthContext) as any;
  const isAdmin = permissions.find((p: any) => p.name === 'manage_budget');

  const [budgets, setBudgets] = useState<any[]>([]);
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isAssignModalVisible, setIsAssignModalVisible] = useState(false);
  const [isExpenseModalVisible, setIsExpenseModalVisible] = useState(false);
  const [selectedBudget, setSelectedBudget] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [assignForm] = Form.useForm();
  const [expenseForm] = Form.useForm();
  const [filterSupervisor, setFilterSupervisor] = useState<string | undefined>(undefined);
  const [filterDates, setFilterDates] = useState<any>(null);

  const fetchBudgets = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterSupervisor) params.supervisorId = filterSupervisor;
      if (filterDates && filterDates[0]) params.startDate = filterDates[0].startOf('day').toISOString();
      if (filterDates && filterDates[1]) params.endDate = filterDates[1].endOf('day').toISOString();
      const endpoint = isAdmin ? '/v1/api/budget/all' : '/v1/api/budget/my';
      const response = await Request.get(endpoint, { params });
      setBudgets(response.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch budgets');
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    if (!isAdmin) return;
    try {
      const params: any = {};
      if (filterSupervisor) params.supervisorId = filterSupervisor;
      if (filterDates && filterDates[0]) params.startDate = filterDates[0].startOf('day').toISOString();
      if (filterDates && filterDates[1]) params.endDate = filterDates[1].endOf('day').toISOString();
      const response = await Request.get('/v1/api/budget/summary', { params });
      setSummary(response.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSupervisors = async () => {
    try {
      const response = await Request.get('/v1/api/users');
      setSupervisors(response.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBudgets();
    if (isAdmin) {
      fetchSummary();
      fetchSupervisors();
    }
  }, [filterSupervisor, filterDates, isAdmin]);

  const handleAssignBudget = async (values: any) => {
    try {
      await Request.post('/v1/api/budget/assign', {
        supervisorId: values.supervisorId,
        date: values.date.format('YYYY-MM-DD'),
        amount: values.amount,
        description: values.description,
      });
      toast.success('Budget assigned successfully');
      setIsAssignModalVisible(false);
      assignForm.resetFields();
      fetchBudgets();
      fetchSummary();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.message || 'Failed to assign budget');
    }
  };

  const handleAddExpense = async (values: any) => {
    try {
      await Request.post('/v1/api/budget/expense', {
        dailyBudgetId: selectedBudget.id,
        amount: values.amount,
        description: values.description,
        category: values.category,
      });
      toast.success('Expense added successfully');
      setIsExpenseModalVisible(false);
      expenseForm.resetFields();
      setSelectedBudget(null);
      fetchBudgets();
      if (isAdmin) fetchSummary();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.message || 'Failed to add expense');
    }
  };

  const handleDeleteBudget = async (id: string) => {
    try {
      await Request.delete(`/v1/api/budget/${id}`);
      toast.success('Budget deleted');
      fetchBudgets();
      fetchSummary();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete budget');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await Request.delete(`/v1/api/budget/expense/${id}`);
      toast.success('Expense deleted');
      fetchBudgets();
      if (isAdmin) fetchSummary();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete expense');
    }
  };

  const spentPercent = (record: any) => {
    if (!record.amount) return 0;
    return Math.min(Math.round((record.totalSpent / record.amount) * 100), 100);
  };

  const budgetColumns: any[] = [
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      width: 130,
      render: (date: string) => (
        <span className="font-medium text-gray-700">{dayjs(date).format('DD MMM YYYY')}</span>
      ),
      sorter: (a: any, b: any) => dayjs(a.date).unix() - dayjs(b.date).unix(),
    },
    ...(isAdmin
      ? [
          {
            title: 'Supervisor',
            key: 'supervisor',
            width: 160,
            render: (record: any) => (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-gray-800 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {record.supervisor?.name?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <span className="font-medium text-gray-800 truncate">{record.supervisor?.name || '—'}</span>
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'Budget',
      dataIndex: 'amount',
      key: 'amount',
      width: 120,
      render: (amount: number) => (
        <span className="font-semibold text-gray-800">₹{amount?.toLocaleString('en-IN')}</span>
      ),
    },
    {
      title: 'Utilization',
      key: 'utilization',
      width: 200,
      render: (record: any) => {
        const pct = spentPercent(record);
        const color = pct >= 90 ? '#EF4444' : pct >= 60 ? '#F59E0B' : '#10B981';
        return (
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-xs text-gray-500">
              <span>Spent: <span className="font-semibold text-gray-700">₹{record.totalSpent?.toLocaleString('en-IN')}</span></span>
              <span>{pct}%</span>
            </div>
            <Progress percent={pct} showInfo={false} strokeColor={color} size="small" />
          </div>
        );
      },
    },
    {
      title: 'Remaining',
      dataIndex: 'remaining',
      key: 'remaining',
      width: 120,
      render: (remaining: number) => {
        const color = remaining > 0 ? 'green' : remaining === 0 ? 'orange' : 'red';
        return (
          <Tag color={color} className="text-sm! font-semibold px-3! py-0.5! rounded-lg!">
            ₹{remaining?.toLocaleString('en-IN')}
          </Tag>
        );
      },
    },
    {
      title: 'Note',
      dataIndex: 'description',
      key: 'description',
      width: 150,
      ellipsis: { showTitle: false },
      render: (desc: string) =>
        desc ? (
          <Tooltip title={desc}>
            <span className="text-gray-500">{desc}</span>
          </Tooltip>
        ) : (
          <span className="text-gray-300">—</span>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 160,
      render: (record: any) => (
        <div className="flex items-center gap-1">
          <Button
            type="default"
            size="small"
            className="text-xs! border-gray-300! text-gray-700! hover:border-gray-800! hover:text-gray-900!"
            onClick={() => {
              setSelectedBudget(record);
              setIsExpenseModalVisible(true);
            }}
          >
            <PlusOutlined /> Add Expense
          </Button>
          {isAdmin && (
            <Popconfirm
              title="Delete this budget?"
              description="All expenses under this budget will also be deleted."
              onConfirm={() => handleDeleteBudget(record.id)}
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Delete budget">
                <Button type="text" danger size="small" className="text-xs!">
                  <DeleteOutlined />
                </Button>
              </Tooltip>
            </Popconfirm>
          )}
        </div>
      ),
    },
  ];

  const expandedRowRender = (record: any) => {
    if (!record.expenses || record.expenses.length === 0) {
      return (
        <div className="py-6">
          <Empty description="No expenses recorded yet" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        </div>
      );
    }

    const expenseColumns: any[] = [
      {
        title: 'Description',
        dataIndex: 'description',
        key: 'description',
        render: (desc: string) => <span className="text-gray-700">{desc}</span>,
      },
      {
        title: 'Category',
        dataIndex: 'category',
        key: 'category',
        width: 120,
        render: (cat: string) =>
          cat ? (
            <Tag className="rounded-lg! text-xs!" color="default">{cat}</Tag>
          ) : (
            <span className="text-gray-300">—</span>
          ),
      },
      {
        title: 'Amount',
        dataIndex: 'amount',
        key: 'amount',
        width: 120,
        render: (amount: number) => (
          <span className="font-semibold text-red-500">– ₹{amount?.toLocaleString('en-IN')}</span>
        ),
      },
      {
        title: 'Spent By',
        key: 'spentBy',
        width: 140,
        render: (rec: any) => (
          <span className="text-gray-600">{rec.spentBy?.name || '—'}</span>
        ),
      },
      {
        title: 'Time',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 170,
        render: (date: string) => (
          <span className="text-gray-400 text-xs">{dayjs(date).format('DD MMM YYYY, hh:mm A')}</span>
        ),
      },
      {
        title: '',
        key: 'actions',
        width: 50,
        render: (rec: any) =>
          rec.spentById === user?.id ? (
            <Popconfirm title="Delete this expense?" onConfirm={() => handleDeleteExpense(rec.id)}>
              <Button type="text" danger size="small">
                <DeleteOutlined />
              </Button>
            </Popconfirm>
          ) : null,
      },
    ];

    return (
      <div className="px-2 py-2">
        <Table
          columns={expenseColumns}
          dataSource={record.expenses}
          rowKey="id"
          pagination={false}
          size="small"
        />
      </div>
    );
  };

  return (
    <ParentLayout title="Budget Tracker">
      {/* Summary Cards */}
      {isAdmin && summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-gray-100 flex items-center justify-center">
              <WalletOutlined className="text-lg text-gray-700" />
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5 font-medium uppercase tracking-wide">Total Budget</p>
              <p className="text-xl font-bold text-gray-800 m-0">₹{summary.totalBudget?.toLocaleString('en-IN')}</p>
            </div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center">
              <DollarOutlined className="text-lg text-red-500" />
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5 font-medium uppercase tracking-wide">Total Spent</p>
              <p className="text-xl font-bold text-red-500 m-0">₹{summary.totalSpent?.toLocaleString('en-IN')}</p>
            </div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center">
              <FundOutlined className="text-lg text-green-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5 font-medium uppercase tracking-wide">Remaining</p>
              <p className="text-xl font-bold text-green-600 m-0">₹{summary.totalRemaining?.toLocaleString('en-IN')}</p>
            </div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center">
              <CalendarOutlined className="text-lg text-indigo-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5 font-medium uppercase tracking-wide">Entries</p>
              <p className="text-xl font-bold text-indigo-600 m-0">{summary.totalEntries}</p>
            </div>
          </div>
        </div>
      )}

      {/* Supervisor Breakdown */}
      {isAdmin && summary?.supervisorBreakdown?.length > 0 && (
        <div className="mb-6 rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700 m-0">Supervisor Breakdown</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {summary.supervisorBreakdown.map((s: any) => {
              const pct = s.budget > 0 ? Math.round((s.spent / s.budget) * 100) : 0;
              const barColor = pct >= 90 ? '#EF4444' : pct >= 60 ? '#F59E0B' : '#10B981';
              return (
                <div key={s.supervisorId} className="rounded-lg border border-gray-100 p-4 hover:shadow-sm transition-shadow">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-full bg-gray-800 text-white flex items-center justify-center text-xs font-bold">
                      {s.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <span className="font-semibold text-gray-800 text-sm">{s.name}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>₹{s.spent?.toLocaleString('en-IN')} / ₹{s.budget?.toLocaleString('en-IN')}</span>
                    <span className="font-semibold" style={{ color: barColor }}>{pct}%</span>
                  </div>
                  <Progress percent={pct} showInfo={false} strokeColor={barColor} size="small" />
                  <p className="text-xs text-gray-400 mt-1 mb-0">
                    Remaining: <span className={`font-semibold ${s.remaining >= 0 ? 'text-green-600' : 'text-red-500'}`}>₹{s.remaining?.toLocaleString('en-IN')}</span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <Select
              placeholder="Filter by supervisor"
              size="middle"
              className="min-w-[200px]"
              value={filterSupervisor}
              onChange={(val) => setFilterSupervisor(val)}
              allowClear
              onClear={() => setFilterSupervisor(undefined)}
              showSearch
              optionFilterProp="label"
              options={supervisors.map((u: any) => ({
                label: u.name,
                value: u.id,
              }))}
            />
          )}
          <RangePicker
            size="middle"
            value={filterDates}
            onChange={(dates) => setFilterDates(dates)}
            format="DD MMM YYYY"
          />
        </div>

        {isAdmin && (
          <Button
            type="primary"
            size="large"
            className="bg-[#1F2937]! hover:bg-[#374151]! border-none! rounded-lg! font-semibold! shadow-md!"
            onClick={() => {
              assignForm.resetFields();
              setIsAssignModalVisible(true);
            }}
          >
            <PlusOutlined /> Assign Budget
          </Button>
        )}
      </div>

      {/* Budget Table */}
      <Table
        loading={loading}
        dataSource={budgets}
        columns={budgetColumns}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        expandable={{
          expandedRowRender,
          rowExpandable: () => true,
        }}
        className="budget-table"
        scroll={{ x: 900 }}
      />

      {/* Assign Budget Modal */}
      <Modal
        title={null}
        open={isAssignModalVisible}
        onCancel={() => {
          setIsAssignModalVisible(false);
          assignForm.resetFields();
        }}
        footer={null}
        width={480}
        styles={{ body: { padding: 0 } }}
      >
        <div className="px-6 pt-5 pb-1 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 m-0">Assign Daily Budget</h2>
          <p className="text-sm text-gray-400 mt-1 mb-3">Set a daily spending limit for a supervisor</p>
        </div>
        <Form form={assignForm} layout="vertical" onFinish={handleAssignBudget} className="px-6 py-4">
          <Form.Item
            label="Supervisor"
            name="supervisorId"
            rules={[{ required: true, message: 'Please select a supervisor' }]}
          >
            <Select
              placeholder="Select supervisor"
              size="large"
              showSearch
              optionFilterProp="label"
              options={supervisors.map((u: any) => ({
                label: `${u.name} (${u.role?.name?.replace(/_/g, ' ')?.toUpperCase() || 'No Role'})`,
                value: u.id,
              }))}
            />
          </Form.Item>
          <Form.Item
            label="Date"
            name="date"
            rules={[{ required: true, message: 'Please select a date' }]}
          >
            <DatePicker size="large" className="w-full" format="DD MMM YYYY" />
          </Form.Item>
          <Form.Item
            label="Budget Amount (₹)"
            name="amount"
            rules={[
              { required: true, message: 'Please enter amount' },
              { type: 'number', min: 1, message: 'Amount must be greater than 0' },
            ]}
          >
            <InputNumber size="large" className="w-full!" placeholder="Enter budget amount" prefix="₹" />
          </Form.Item>
          <Form.Item label="Description (optional)" name="description">
            <Input.TextArea rows={2} placeholder="E.g. Daily site expenses" />
          </Form.Item>
          <Form.Item className="mb-0 mt-2">
            <div className="flex justify-end gap-3">
              <Button onClick={() => { setIsAssignModalVisible(false); assignForm.resetFields(); }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" className="bg-[#1F2937]! hover:bg-[#374151]! border-none!">
                Assign Budget
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Expense Modal */}
      <Modal
        title={null}
        open={isExpenseModalVisible}
        onCancel={() => {
          setIsExpenseModalVisible(false);
          expenseForm.resetFields();
          setSelectedBudget(null);
        }}
        footer={null}
        width={480}
        styles={{ body: { padding: 0 } }}
      >
        <div className="px-6 pt-5 pb-1 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-800 m-0">Add Expense</h2>
              <p className="text-sm text-gray-400 mt-1 mb-3">
                {selectedBudget ? dayjs(selectedBudget.date).format('DD MMM YYYY') : ''}
              </p>
            </div>
            {selectedBudget && (
              <Tag color="green" className="text-sm! font-semibold! px-3! py-1! rounded-lg! m-0!">
                ₹{selectedBudget.remaining?.toLocaleString('en-IN')} left
              </Tag>
            )}
          </div>
        </div>
        <Form form={expenseForm} layout="vertical" onFinish={handleAddExpense} className="px-6 py-4">
          <Form.Item
            label="Amount (₹)"
            name="amount"
            rules={[
              { required: true, message: 'Please enter expense amount' },
              { type: 'number', min: 1, message: 'Amount must be greater than 0' },
            ]}
          >
            <InputNumber size="large" className="w-full!" placeholder="Enter expense amount" prefix="₹" />
          </Form.Item>
          <Form.Item
            label="Description"
            name="description"
            rules={[{ required: true, message: 'Please enter description' }]}
          >
            <Input.TextArea rows={2} placeholder="What was this expense for?" />
          </Form.Item>
          <Form.Item label="Category (optional)" name="category">
            <Select
              size="large"
              placeholder="Select category"
              allowClear
              options={[
                { label: '🧱 Material', value: 'Material' },
                { label: '👷 Labour', value: 'Labour' },
                { label: '🚛 Transport', value: 'Transport' },
                { label: '🍱 Food', value: 'Food' },
                { label: '⚙️ Equipment', value: 'Equipment' },
                { label: '📦 Miscellaneous', value: 'Miscellaneous' },
              ]}
            />
          </Form.Item>
          <Form.Item className="mb-0 mt-2">
            <div className="flex justify-end gap-3">
              <Button onClick={() => { setIsExpenseModalVisible(false); expenseForm.resetFields(); setSelectedBudget(null); }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" className="bg-[#1F2937]! hover:bg-[#374151]! border-none!">
                Add Expense
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </ParentLayout>
  );
};

export { BudgetTracker };
